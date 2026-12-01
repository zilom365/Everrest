import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import { fetchMyLatestSubscription, fetchMySubscriptionRequests, hasCurrentPremiumAccess } from '../../services/subscriptionService.js'

function readableStatus(subscription) {
  if (!subscription) return 'Free'
  if (subscription.status === 'active' && new Date(subscription.expires_at).getTime() <= Date.now()) return 'Expired'
  if (subscription.status === 'active' && new Date(subscription.starts_at).getTime() > Date.now()) return 'Pending'
  return subscription.status.charAt(0).toUpperCase() + subscription.status.slice(1)
}

export default function MySubscriptionPage() {
  const { user } = useAuth()
  const [subscription, setSubscription] = useState(null)
  const [requests, setRequests] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const premiumAccess = hasCurrentPremiumAccess(subscription)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [current, requestList] = await Promise.all([
        fetchMyLatestSubscription(user.id),
        fetchMySubscriptionRequests(user.id),
      ])
      setSubscription(current)
      setRequests(requestList)
    } catch (loadError) {
      setError(loadError.message || 'Could not load subscription details.')
    } finally {
      setLoading(false)
    }
  }, [user.id])

  useEffect(() => { void load() }, [load])

  if (loading) return <section className="page-shell py-20 text-center text-stone" role="status">Loading your membership…</section>
  return (
    <section className="page-shell py-14 sm:py-20">
      <div className="mx-auto max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-forest-soft">Your account</p>
        <h1 className="mt-3 font-display text-4xl text-forest sm:text-5xl">My subscription</h1>
        {error && <p className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-800" role="alert">{error}</p>}
        <article className="mt-8 rounded-3xl bg-paper p-7 shadow-sm sm:p-9">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div><p className="text-xs font-bold uppercase tracking-[0.15em] text-forest-soft">Current access</p><h2 className="mt-2 font-display text-3xl text-forest">{premiumAccess ? subscription.subscription_plans?.name : 'Free'}</h2></div>
            <span className={`rounded-full px-4 py-2 text-xs font-bold ${premiumAccess ? 'bg-sage-light text-forest' : 'bg-stone-light text-stone'}`}>{readableStatus(subscription)}</span>
          </div>
          <p className="mt-4 text-sm leading-6 text-stone">{premiumAccess ? `Premium access expires on ${new Date(subscription.expires_at).toLocaleDateString()}.` : 'You can browse public memorials, approved photographs, and grave locations for free.'}</p>
          {subscription?.activation_source === 'manual_test' && <p className="mt-4 rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-900">This access was activated manually for development testing. It is not a payment or renewal.</p>}
          <Link to="/subscriptions" className="mt-6 inline-flex text-sm font-semibold text-forest underline underline-offset-4">Compare membership plans</Link>
        </article>
        <section className="mt-8 rounded-3xl bg-sage-light/60 p-7 sm:p-9">
          <h2 className="font-display text-2xl text-forest">Subscription requests</h2>
          {requests.length ? <ul className="mt-5 divide-y divide-forest/10">{requests.map((request) => <li key={request.id} className="flex flex-wrap items-center justify-between gap-3 py-4 text-sm"><span className="font-semibold text-forest">{request.subscription_plans?.name ?? 'Premium plan'}</span><span className="text-stone">{request.status} · {new Date(request.requested_at).toLocaleDateString()}</span></li>)}</ul> : <p className="mt-3 text-sm leading-6 text-stone">You have no subscription requests.</p>}
          {requests.some((request) => request.admin_note) && <p className="mt-3 text-xs leading-5 text-stone">An administrator has left a note on one of your requests. Contact support if you need clarification.</p>}
        </section>
      </div>
    </section>
  )
}
