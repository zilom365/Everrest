import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import AuthField from '../../components/auth/AuthField.jsx'
import { useAuth } from '../../context/AuthContext.jsx'

export default function ProfilePage() {
  const { user, profile, updateProfile, signOut } = useAuth()
  const [displayName, setDisplayName] = useState('')
  const [avatarUrl, setAvatarUrl] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    setDisplayName(profile?.display_name ?? '')
    setAvatarUrl(profile?.avatar_url ?? '')
  }, [profile])

  async function handleSubmit(event) {
    event.preventDefault()
    setBusy(true)
    setMessage('')
    setError('')
    try {
      await updateProfile({ displayName, avatarUrl })
      setMessage('Your profile has been saved.')
    } catch (saveError) {
      setError(saveError.message || 'Could not save your profile.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="page-shell py-14 sm:py-20">
      <div className="mx-auto max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-forest-soft">Your account</p>
        <h1 className="mt-3 font-display text-4xl text-forest sm:text-5xl">Profile and membership</h1>
        <p className="mt-3 text-sm leading-6 text-stone">Update the name shown on your account and review your membership options.</p>
        <div className="mt-8 grid gap-6 md:grid-cols-[1.1fr_0.9fr]">
          <div className="rounded-3xl bg-paper p-6 shadow-sm sm:p-8">
            <h2 className="font-display text-2xl text-forest">Profile details</h2>
            <p className="mt-2 text-sm text-stone">Signed in as {user?.email}</p>
            {error && <p className="mt-5 rounded-xl bg-red-50 p-3 text-sm text-red-800" role="alert">{error}</p>}
            {message && <p className="mt-5 rounded-xl bg-sage-light p-3 text-sm text-forest" role="status">{message}</p>}
            <form className="mt-6 space-y-5" onSubmit={handleSubmit}>
              <AuthField id="display-name" label="Display name" type="text" maxLength={120} value={displayName} onChange={(event) => setDisplayName(event.target.value)} />
              <AuthField id="avatar-url" label="Profile image URL (optional)" type="url" maxLength={500} value={avatarUrl} onChange={(event) => setAvatarUrl(event.target.value)} placeholder="https://example.com/image.jpg" />
              <button disabled={busy} className="min-h-12 rounded-full bg-forest px-6 py-3 text-sm font-semibold text-paper hover:bg-forest-soft disabled:opacity-60">{busy ? 'Saving…' : 'Save profile'}</button>
            </form>
          </div>
          <aside className="rounded-3xl bg-sage-light/70 p-6 sm:p-8">
            <h2 className="font-display text-2xl text-forest">Membership</h2>
            <p className="mt-3 text-sm leading-6 text-stone">Public memorials and approved photographs are available to everyone. Premium access is attached to your account.</p>
            <Link to="/my-subscription" className="mt-5 inline-flex text-sm font-semibold text-forest underline decoration-sage underline-offset-4">View my subscription</Link>
            <Link to="/subscriptions" className="mt-3 inline-flex text-sm font-semibold text-forest underline decoration-sage underline-offset-4">Compare plans</Link>
            <button type="button" onClick={() => void signOut()} className="mt-8 block text-sm font-semibold text-stone hover:text-forest">Sign out</button>
          </aside>
        </div>
      </div>
    </section>
  )
}
