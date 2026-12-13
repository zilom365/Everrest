import { useState } from 'react'
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from 'react-router-dom'

import AuthCard from '../../components/auth/AuthCard.jsx'
import AuthField from '../../components/auth/AuthField.jsx'
import { useAuth } from '../../context/AuthContext.jsx'
import { isPlatformAdministrator } from '../../services/authService.js'

export default function LoginPage({ adminOnly = false }) {
  const { signIn, signOut } = useAuth()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()

  async function handleSubmit(event) {
    event.preventDefault()

    setBusy(true)
    setError('')
    setMessage('')

    try {
      const {
        data,
        error: authError,
      } = await signIn(email, password)

      if (authError) throw authError

      if (adminOnly) {
        const isAdmin =
          await isPlatformAdministrator(data.user.id)

        if (!isAdmin) {
          await signOut()

          throw new Error(
            'This account is not provisioned as a platform administrator.'
          )
        }

        navigate('/admin/subscriptions', {
          replace: true,
        })
      } else {
        navigate(
          location.state?.from?.pathname || '/profile',
          {
            replace: true,
          }
        )
      }
    } catch (submitError) {
      setError(
        submitError.message ||
          'Could not sign in. Check your details and try again.'
      )
    } finally {
      setBusy(false)
    }
  }

  const heading = adminOnly
    ? 'Administrator sign in'
    : 'Welcome back'

  return (
    <AuthCard
      title={heading}

      description={
        adminOnly
          ? 'Sign in with an account that has been provisioned by a trusted project administrator.'
          : 'Sign in to manage your EverRest account and subscription.'
      }

      footer={
        adminOnly ? (
          <>
            Need a family account?{' '}

            <Link
              className="font-semibold text-forest"
              to="/login"
            >
              Family member sign in
            </Link>
          </>
        ) : (
          <>
            New to EverRest?{' '}

            <Link
              className="font-semibold text-forest"
              to="/register"
            >
              Create an account
            </Link>
          </>
        )
      }
    >
      {/* Administrator warning */}

      {searchParams.get('reason') === 'not-admin' && (
        <p
          className="mb-4 rounded-xl bg-amber-50
          p-3 text-sm text-amber-900"
          role="alert"
        >
          This page is for provisioned administrators.
          Sign in with an authorized account.
        </p>
      )}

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

      {/* Login form */}

      <form
        className="space-y-5"
        onSubmit={handleSubmit}
      >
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
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) =>
            setPassword(event.target.value)
          }
        />

        {!adminOnly && (
          <div className="text-right">
            <Link
              className="text-sm font-semibold
              text-forest hover:text-forest-soft"
              to="/forgot-password"
            >
              Forgot password?
            </Link>
          </div>
        )}

        {/* Animated login button */}

        <button
          type="submit"
          disabled={busy}
          aria-busy={busy}
          className="flex min-h-12 w-full
          items-center justify-center rounded-full
          bg-forest px-5 py-3 text-sm font-semibold
          text-paper transition hover:bg-forest-soft
          disabled:cursor-wait disabled:opacity-60"
        >
          {busy
            ? 'Signing in…'
            : adminOnly
            ? 'Sign in as administrator'
            : 'Sign in'}
        </button>
      </form>
    </AuthCard>
  )
}