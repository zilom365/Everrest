import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import AuthCard from '../../components/auth/AuthCard.jsx'
import AuthField from '../../components/auth/AuthField.jsx'
import { useAuth } from '../../context/AuthContext.jsx'

export default function ResetPasswordPage() {
  const { updatePassword, user } = useAuth()
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const navigate = useNavigate()

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    if (password !== confirmPassword) {
      setError('The passwords do not match.')
      return
    }
    setBusy(true)
    try {
      const { error: updateError } = await updatePassword(password)
      if (updateError) throw updateError
      navigate(user ? '/profile' : '/login', { replace: true, state: { resetComplete: true } })
    } catch (updateError) {
      setError(updateError.message || 'The reset link may have expired. Request a new one and try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthCard title="Choose a new password" description="Use at least 8 characters. The secure reset link must have been opened from the email sent by EverRest." footer={<Link className="font-semibold text-forest" to="/forgot-password">Request another reset link</Link>}>
      {!user && <p className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Open the reset link from your email first, then return here.</p>}
      {error && <p className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-800" role="alert">{error}</p>}
      <form className="space-y-5" onSubmit={handleSubmit}>
        <AuthField id="password" label="New password" type="password" autoComplete="new-password" minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} />
        <AuthField id="confirmPassword" label="Confirm password" type="password" autoComplete="new-password" minLength={8} required value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} />
        <button disabled={busy || !user} className="flex min-h-12 w-full items-center justify-center rounded-full bg-forest px-5 py-3 text-sm font-semibold text-paper disabled:opacity-60">{busy ? 'Saving…' : 'Save new password'}</button>
      </form>
    </AuthCard>
  )
}
