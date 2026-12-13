import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import AuthCard from '../../components/auth/AuthCard.jsx'
import AuthField from '../../components/auth/AuthField.jsx'
import { useAuth } from '../../context/AuthContext.jsx'

export default function RegisterPage() {
  const { signUp } = useAuth()

  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  const navigate = useNavigate()

  async function handleSubmit(event) {
    event.preventDefault()

    setBusy(true)
    setError('')
    setMessage('')

    try {
      const {
        data,
        error: authError,
      } = await signUp({
        displayName,
        email,
        password,
      })

      if (authError) throw authError

      if (data.session) {
        navigate('/profile', {
          replace: true,
        })
      } else {
        setMessage(
          'Check your email for a confirmation link, then sign in. New accounts are always family-member accounts.'
        )
      }
    } catch (submitError) {
      setError(
        submitError.message ||
          'Could not create your account.'
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthCard
      title="Create your account"

      description="A family account lets you manage your profile and request Premium access. New accounts do not receive administrator privileges."

      footer={
        <>
          Already have an account?{' '}

          <Link
            className="font-semibold text-forest"
            to="/login"
          >
            Sign in
          </Link>
        </>
      }
    >
      {/* Animated error message */}

      {error && (
        <p
          className="mb-4 rounded-xl bg-red-50
          p-3 text-sm text-red-800"
          role="alert"
        >
          {error}
        </p>
      )}

      {/* Animated success message */}

      {message && (
        <p
          className="mb-4 rounded-xl bg-sage-light
          p-3 text-sm text-forest"
          role="status"
        >
          {message}
        </p>
      )}

      {/* Registration form */}

      <form
        className="space-y-5"
        onSubmit={handleSubmit}
      >
        <AuthField
          id="displayName"
          label="Your name"
          type="text"
          autoComplete="name"
          maxLength={120}
          required
          value={displayName}
          onChange={(event) =>
            setDisplayName(event.target.value)
          }
        />

        <AuthField
          id="email"
          label="Email address"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) =>
            setEmail(event.target.value)
          }
        />

        <AuthField
          id="password"
          label="Password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
          value={password}
          onChange={(event) =>
            setPassword(event.target.value)
          }
        />

        {/* Animated registration button */}

        <button
          type="submit"
          disabled={busy}
          aria-busy={busy}
          className="flex min-h-12 w-full
          items-center justify-center rounded-full
          bg-forest px-5 py-3 text-sm font-semibold
          text-paper transition hover:bg-forest-soft
          disabled:opacity-60"
        >
          {busy
            ? 'Creating account…'
            : 'Create family account'}
        </button>
      </form>
    </AuthCard>
  )
}