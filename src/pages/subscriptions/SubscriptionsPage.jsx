import { useCallback, useEffect, useState } from 'react'
import { Check, LockKeyhole } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import Button from '../../components/ui/Button.jsx'
import { fetchMyLatestSubscription, fetchMySubscriptionRequests, fetchSubscriptionPlans, hasCurrentPremiumAccess, requestPremiumSubscription } from '../../services/subscriptionService.js'

function planPrice(plan) {
  if (plan.billing_interval === 'free') return 'Free'
  if (plan.price_amount === null || !plan.currency) return 'Price to be configured'
  return new Intl.NumberFormat(undefined, { style: 'currency', currency: plan.currency }).format(Number(plan.price_amount))
}

export default function SubscriptionsPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [plans, setPlans] = useState([])
  const [subscription, setSubscription] = useState(null)
  const [requests, setRequests] = useState([])
  const [loading, setLoading] = useState(true)
  const [busyPlanId, setBusyPlanId] = useState('')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const hasPremium = hasCurrentPremiumAccess(subscription)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const planData = await fetchSubscriptionPlans()
      setPlans(planData)
      if (user) {
        const [current, requestData] = await Promise.all([
          fetchMyLatestSubscription(user.id),
          fetchMySubscriptionRequests(user.id),
        ])
        setSubscription(current)
        setRequests(requestData)
      } else {
        setSubscription(null)
        setRequests([])
      }
    } catch (loadError) {
      setError(loadError.message || 'Could not load membership details.')
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => { void load() }, [load])

  async function requestPlan(plan) {
    if (!user) {
      navigate('/login', { state: { from: { pathname: '/subscriptions' } } })
      return
    }
    setBusyPlanId(plan.id)
    setNotice('')
    setError('')
    try {
      await requestPremiumSubscription(user.id, plan.id)
      setNotice('Your manual subscription request was sent for administrator review. This is not a payment or an active subscription.')
      await load()
    } catch (requestError) {
      if (requestError.code === '23505') setError('You already have a pending request for this plan.')
      else setError(requestError.message || 'Could not send your request.')
    } finally {
      setBusyPlanId('')
    }
  }

  const pendingPlanIds = new Set(requests.filter((request) => request.status === 'pending').map((request) => request.plan_id))

  return (
    <section className="page-shell py-14 sm:py-20">
      <header className="mx-auto max-w-3xl text-center">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-forest-soft">A little more of every story</p>
        <h1 className="mt-3 font-display text-4xl tracking-[-0.04em] text-forest sm:text-6xl">Membership that keeps memories close.</h1>
        <p className="mt-5 text-base leading-7 text-stone">Every visitor can find public memorials, photographs, and grave locations. Premium access adds video and voice memories to your account.</p>
      </header>
      {error && <p className="mx-auto mt-8 max-w-3xl rounded-xl bg-red-50 p-4 text-sm text-red-800" role="alert">{error}</p>}
      {notice && <p className="mx-auto mt-8 max-w-3xl rounded-xl bg-sage-light p-4 text-sm leading-6 text-forest" role="status">{notice}</p>}
      {hasPremium && <p className="mx-auto mt-6 max-w-3xl rounded-xl bg-sage-light p-4 text-center text-sm font-semibold text-forest">Your Premium access is active through {new Date(subscription.expires_at).toLocaleDateString()}.</p>}

      {loading ? <p className="py-16 text-center text-stone" role="status">Loading membership plans…</p> : (
        <div className="mx-auto mt-12 grid max-w-5xl gap-6 md:grid-cols-3">
          {plans.map((plan) => {
            const current = plan.is_premium && hasPremium && subscription?.subscription_plans?.slug === plan.slug
            const pending = pendingPlanIds.has(plan.id)
            return (
              <article key={plan.id} className={`flex flex-col rounded-3xl border p-6 sm:p-7 ${plan.is_premium ? 'border-forest bg-paper shadow-[0_20px_70px_-45px_rgba(16,44,37,0.45)]' : 'border-stone-light bg-paper'}`}>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-forest-soft">{plan.billing_interval === 'free' ? 'For everyone' : plan.billing_interval}</p>
                <h2 className="mt-3 font-display text-3xl text-forest">{plan.name}</h2>
                <p className="mt-3 min-h-12 text-sm leading-6 text-stone">{plan.description}</p>
                <p className="mt-6 font-display text-2xl text-forest">{planPrice(plan)}{plan.billing_interval === 'monthly' ? <span className="font-sans text-xs text-stone"> / month</span> : null}{plan.billing_interval === 'yearly' ? <span className="font-sans text-xs text-stone"> / year</span> : null}</p>
                <ul className="mt-6 flex-1 space-y-3 border-t border-stone-light pt-5">
                  {(plan.features ?? []).map((feature) => <li key={feature} className="flex gap-2 text-sm leading-5 text-stone"><Check size={17} className="mt-0.5 shrink-0 text-forest-soft" />{feature}</li>)}
                  {plan.is_premium && <li className="flex gap-2 text-sm leading-5 text-stone"><LockKeyhole size={17} className="mt-0.5 shrink-0 text-forest-soft" />Short-lived protected media access</li>}
                </ul>
                <div className="mt-7">
                  {plan.billing_interval === 'free' ? <Button href="#comparison" variant="outline" className="w-full">Included for everyone</Button>
                    : current ? <Button to="/my-subscription" variant="outline" className="w-full">Current plan</Button>
                      : pending ? <Button to="/my-subscription" variant="outline" className="w-full">Request pending</Button>
                        : <button type="button" disabled={Boolean(busyPlanId)} onClick={() => void requestPlan(plan)} className="flex min-h-12 w-full items-center justify-center rounded-full bg-forest px-5 py-3 text-sm font-semibold text-paper transition hover:bg-forest-soft disabled:opacity-60">{busyPlanId === plan.id ? 'Sending request…' : user ? 'Request Premium access' : 'Sign in to request'}</button>}
                </div>
              </article>
            )
          })}
          {plans.length === 0 && <p className="col-span-full rounded-2xl bg-paper p-6 text-center text-sm text-stone">No plans are configured yet. An administrator can configure plans in the database.</p>}
        </div>
      )}

      <section id="comparison" className="mx-auto mt-16 max-w-5xl rounded-3xl bg-sage-light/60 p-6 sm:p-9">
        <h2 className="font-display text-2xl text-forest">What each membership includes</h2>
        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[520px] border-collapse text-left text-sm">
            <thead><tr className="border-b border-forest/15 text-forest"><th className="py-3 pr-4 font-semibold">Feature</th><th className="px-3 py-3 font-semibold">Free</th><th className="px-3 py-3 font-semibold">Premium</th></tr></thead>
            <tbody className="text-stone">
              {[
                ['Published memorials and biographies', 'Included', 'Included'],
                ['Approved photographs and galleries', 'Included', 'Included'],
                ['Cemetery and basic grave location', 'Included', 'Included'],
                ['Memorial videos', 'Locked', 'Included'],
                ['Voice notes and audio memories', 'Locked', 'Included'],
              ].map(([feature, free, premium]) => <tr key={feature} className="border-b border-forest/10"><th scope="row" className="py-3 pr-4 font-medium">{feature}</th><td className="px-3 py-3">{free}</td><td className="px-3 py-3">{premium}</td></tr>)}
            </tbody>
          </table>
        </div>
        <p className="mt-4 text-xs leading-5 text-stone">Premium prices are not set yet. No payment gateway is connected. Requests are manually reviewed and administrator test activations are clearly marked.</p>
      </section>
      {user && <p className="mt-6 text-center text-sm text-stone">See your request and renewal dates on <Link className="font-semibold text-forest underline underline-offset-4" to="/my-subscription">My subscription</Link>.</p>}
    </section>
  )
}
