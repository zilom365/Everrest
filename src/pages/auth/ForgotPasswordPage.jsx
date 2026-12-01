import { useState } from 'react'
import { Link } from 'react-router-dom'
import AuthCard from '../../components/auth/AuthCard.jsx'
import AuthField from '../../components/auth/AuthField.jsx'
import { useAuth } from '../../context/AuthContext.jsx'

export default function ForgotPasswordPage() {
  const { requestPasswordReset } = useAuth()
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const { error: resetError } = await requestPasswordReset(email)
      if (resetError) throw resetError
      setSent(true)
    } catch (resetError) {
      setError(resetError.message || 'Could not send the reset email.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthCard title="Reset your password" description="We’ll send a secure password reset link to your email address." footer={<Link className="font-semibold text-forest" to="/login">Back to sign in</Link>}>
      {error && <p className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-800" role="alert">{error}</p>}
      {sent ? <p className="rounded-xl bg-sage-light p-4 text-sm leading-6 text-forest" role="status">If an account uses that address, Supabase will send a password reset link. Open it on this device to continue.</p> : (
        <form className="space-y-5" onSubmit={handleSubmit}>
          <AuthField id="email" label="Email address" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
          <button disabled={busy} className="flex min-h-12 w-full items-center justify-center rounded-full bg-forest px-5 py-3 text-sm font-semibold text-paper disabled:opacity-60">{busy ? 'Sending…' : 'Send reset link'}</button>
        </form>
      )}
    </AuthCard>
  )
}
