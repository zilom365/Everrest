import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../../context/AuthContext.jsx'
import { callAdminSubscriptionAction } from '../../services/subscriptionService.js'

function displayName(user) {
  return user.display_name || user.email || user.id
}

export default function AdminSubscriptionsPage() {
  const { user, signOut } = useAuth()
  const [dashboard, setDashboard] = useState({ users: [], plans: [], subscriptions: [], requests: [] })
  const [selectedUserId, setSelectedUserId] = useState('')
  const [selectedPlanId, setSelectedPlanId] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const loadDashboard = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const result = await callAdminSubscriptionAction({ action: 'dashboard' })
      setDashboard(result)
      setSelectedUserId((current) => current || result.users[0]?.id || '')
      setSelectedPlanId((current) => current || result.plans.find((plan) => plan.is_premium && plan.is_active)?.id || '')
    } catch (loadError) {
      setError(loadError.message || 'Could not load administrator information. Deploy the admin-subscriptions Edge Function if it is not available yet.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void loadDashboard() }, [loadDashboard])

  async function runAction(action) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await action()
      setNotice('The administrator action completed. Manual activations are test access, not payments.')
      await loadDashboard()
    } catch (actionError) {
      setError(actionError.message || 'The administrator action failed.')
    } finally {
      setBusy(false)
    }
  }

  const premiumPlans = dashboard.plans.filter((plan) => plan.is_premium && plan.is_active)
  const userById = new Map(dashboard.users.map((account) => [account.id, account]))
  const planById = new Map(dashboard.plans.map((plan) => [plan.id, plan]))

  return (
    <section className="page-shell py-12 sm:py-16">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div><p className="text-xs font-bold uppercase tracking-[0.2em] text-forest-soft">EverRest administration</p><h1 className="mt-3 font-display text-4xl text-forest sm:text-5xl">Subscription management</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-stone">Review requests and provide clearly labeled manual test access. No payment gateway is connected.</p></div>
        <button type="button" onClick={() => void signOut()} className="rounded-full border border-forest/20 px-5 py-3 text-sm font-semibold text-forest hover:bg-sage-light">Sign out</button>
      </div>
      {error && <p className="mt-6 rounded-xl bg-red-50 p-4 text-sm text-red-800" role="alert">{error}</p>}
      {notice && <p className="mt-6 rounded-xl bg-sage-light p-4 text-sm text-forest" role="status">{notice}</p>}
      {loading ? <p className="py-16 text-center text-stone" role="status">Loading administration data…</p> : (
        <>
          <div className="mt-9 grid gap-4 sm:grid-cols-3">
            {[
              ['Registered users', dashboard.users.length],
              ['Active subscriptions', dashboard.subscriptions.filter((item) => item.status === 'active').length],
              ['Pending requests', dashboard.requests.filter((item) => item.status === 'pending').length],
            ].map(([label, value]) => <article key={label} className="rounded-2xl bg-paper p-5 shadow-sm"><p className="text-xs font-semibold uppercase tracking-[0.12em] text-stone">{label}</p><p className="mt-2 font-display text-3xl text-forest">{value}</p></article>)}
          </div>

          <section className="mt-8 rounded-3xl bg-paper p-6 shadow-sm sm:p-8">
            <h2 className="font-display text-2xl text-forest">Activate test access</h2>
            <p className="mt-2 text-sm leading-6 text-stone">This trusted server-side action grants a one-month or one-year test subscription based on the selected plan. It does not record a payment.</p>
            <div className="mt-5 grid gap-4 md:grid-cols-[1fr_1fr_auto] md:items-end">
              <label className="block text-sm font-semibold text-forest">Family account<select className="mt-2 min-h-12 w-full rounded-xl border border-stone-light bg-white px-3 text-sm" value={selectedUserId} onChange={(event) => setSelectedUserId(event.target.value)}><option value="">Choose an account</option>{dashboard.users.map((account) => <option key={account.id} value={account.id}>{displayName(account)}</option>)}</select></label>
              <label className="block text-sm font-semibold text-forest">Premium plan<select className="mt-2 min-h-12 w-full rounded-xl border border-stone-light bg-white px-3 text-sm" value={selectedPlanId} onChange={(event) => setSelectedPlanId(event.target.value)}><option value="">Choose a plan</option>{premiumPlans.map((plan) => <option key={plan.id} value={plan.id}>{plan.name}</option>)}</select></label>
              <button type="button" disabled={busy || !selectedUserId || !selectedPlanId} onClick={() => void runAction(() => callAdminSubscriptionAction({ action: 'activate', userId: selectedUserId, planId: selectedPlanId }))} className="min-h-12 rounded-full bg-forest px-5 py-3 text-sm font-semibold text-paper hover:bg-forest-soft disabled:opacity-50">Activate test access</button>
            </div>
            <p className="mt-4 text-xs leading-5 text-stone">Signed in admin: {user?.email}. The server checks this user against the protected platform administrator registry.</p>
          </section>

          <section className="mt-8 rounded-3xl bg-paper p-6 shadow-sm sm:p-8">
            <h2 className="font-display text-2xl text-forest">Subscription requests</h2>
            {dashboard.requests.length ? <div className="mt-5 space-y-3">{dashboard.requests.map((request) => (
              <article key={request.id} className="flex flex-col gap-4 rounded-2xl border border-stone-light p-4 sm:flex-row sm:items-center sm:justify-between">
                <div><p className="font-semibold text-forest">{displayName(userById.get(request.user_id) ?? { id: request.user_id })}</p><p className="mt-1 text-sm text-stone">{planById.get(request.plan_id)?.name ?? 'Plan'} · {new Date(request.requested_at).toLocaleString()} · {request.status}</p>{request.requester_note && <p className="mt-2 text-sm text-stone">{request.requester_note}</p>}</div>
                {request.status === 'pending' && <div className="flex flex-wrap gap-2">
                  <button type="button" disabled={busy} onClick={() => void runAction(() => callAdminSubscriptionAction({ action: 'activate', userId: request.user_id, planId: request.plan_id, requestId: request.id }))} className="rounded-full bg-forest px-4 py-2.5 text-xs font-semibold text-paper disabled:opacity-50">Approve with test access</button>
                  <button type="button" disabled={busy} onClick={() => void runAction(() => callAdminSubscriptionAction({ action: 'decline', requestId: request.id }))} className="rounded-full border border-stone-light px-4 py-2.5 text-xs font-semibold text-stone disabled:opacity-50">Decline</button>
                </div>}
              </article>
            ))}</div> : <p className="mt-3 text-sm text-stone">No subscription requests yet.</p>}
          </section>

          <section className="mt-8 rounded-3xl bg-paper p-6 shadow-sm sm:p-8">
            <h2 className="font-display text-2xl text-forest">Subscription records</h2>
            {dashboard.subscriptions.length ? <div className="mt-5 overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="border-b border-stone-light text-xs uppercase tracking-wide text-stone"><tr><th className="py-3 pr-4">Member</th><th className="px-3 py-3">Plan</th><th className="px-3 py-3">Status</th><th className="px-3 py-3">Expires</th><th className="px-3 py-3">Source</th><th className="px-3 py-3">Action</th></tr></thead><tbody>{dashboard.subscriptions.map((subscription) => <tr key={subscription.id} className="border-b border-stone-light/80 text-stone"><td className="py-4 pr-4 font-medium text-forest">{displayName(userById.get(subscription.user_id) ?? { id: subscription.user_id })}</td><td className="px-3 py-4">{planById.get(subscription.plan_id)?.name ?? 'Plan'}</td><td className="px-3 py-4">{subscription.status}</td><td className="px-3 py-4">{subscription.expires_at ? new Date(subscription.expires_at).toLocaleDateString() : '—'}</td><td className="px-3 py-4">{subscription.activation_source === 'manual_test' ? 'Manual test' : subscription.activation_source}</td><td className="px-3 py-4">{['active', 'pending'].includes(subscription.status) && <button type="button" disabled={busy} onClick={() => void runAction(() => callAdminSubscriptionAction({ action: 'cancel', subscriptionId: subscription.id }))} className="font-semibold text-forest underline underline-offset-4 disabled:opacity-50">Cancel</button>}</td></tr>)}</tbody></table></div> : <p className="mt-3 text-sm text-stone">No subscription records yet.</p>}
          </section>
        </>
      )}
    </section>
  )
}
