import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { requireSupabase, supabase } from '../services/supabaseClient.js'
import {
  fetchOwnProfile,
  isPlatformAdministrator,
  requestPasswordReset,
  signInWithPassword,
  signOut,
  signUpWithPassword,
  updateOwnProfile,
  updatePassword,
} from '../services/authService.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [isPlatformAdmin, setIsPlatformAdmin] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  // Tracks which account is signed in so background token refreshes do not look like a new sign-in.
  const currentUserIdRef = useRef(null)

  const loadUserData = useCallback(async (nextUser) => {
    if (!nextUser) {
      setProfile(null)
      setIsPlatformAdmin(false)
      return
    }

    try {
      const [nextProfile, isAdmin] = await Promise.all([
        fetchOwnProfile(nextUser.id),
        isPlatformAdministrator(nextUser.id),
      ])
      setProfile(nextProfile)
      setIsPlatformAdmin(isAdmin)
    } catch (error) {
      console.error('Could not load account profile:', error.message)
      setProfile(null)
      setIsPlatformAdmin(false)
    }
  }, [])

  const refreshAuthUser = useCallback(async () => {
    const { data, error } = await requireSupabase().auth.getSession()
    if (error) throw error
    setSession(data.session)
    setUser(data.session?.user ?? null)
    await loadUserData(data.session?.user ?? null)
    setIsLoading(false)
  }, [loadUserData])

  useEffect(() => {
    if (!supabase) {
      setIsLoading(false)
      return undefined
    }

    let isMounted = true
    supabase.auth.getSession().then(({ data, error }) => {
      if (error) console.error('Could not restore the sign-in session:', error.message)
      if (!isMounted) return
      currentUserIdRef.current = data?.session?.user?.id ?? null
      setSession(data?.session ?? null)
      setUser(data?.session?.user ?? null)
      void loadUserData(data?.session?.user ?? null).finally(() => {
        if (isMounted) setIsLoading(false)
      })
    })

    const { data: authListener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      const nextUser = nextSession?.user ?? null
      if (!nextUser) {
        currentUserIdRef.current = null
        setSession(null)
        setUser(null)
        setProfile(null)
        setIsPlatformAdmin(false)
        setIsLoading(false)
        return
      }

      const sameAccount = currentUserIdRef.current === nextUser.id
      currentUserIdRef.current = nextUser.id
      // Supabase fires SIGNED_IN / TOKEN_REFRESHED again when a tab regains focus or a token renews.
      // Keep the same user object for the same account so pages (and playing media) are not reloaded.
      setSession(nextSession)
      setUser((previous) => (previous && previous.id === nextUser.id && event !== 'USER_UPDATED' ? previous : nextUser))
      if (sameAccount && event !== 'USER_UPDATED') return

      setIsLoading(true)
      // Supabase advises making follow-up client calls outside this callback.
      setTimeout(() => {
        if (isMounted) {
          void loadUserData(nextUser).finally(() => {
            if (isMounted) setIsLoading(false)
          })
        }
      }, 0)
    })

    return () => {
      isMounted = false
      authListener.subscription.unsubscribe()
    }
  }, [loadUserData])

  const value = useMemo(() => ({
    session,
    user,
    profile,
    isPlatformAdmin,
    isLoading,
    signIn: signInWithPassword,
    signUp: signUpWithPassword,
    signOut,
    requestPasswordReset,
    updatePassword,
    updateProfile: async (fields) => {
      if (!user) throw new Error('Sign in before updating your profile.')
      const updated = await updateOwnProfile(user.id, fields)
      setProfile(updated)
      return updated
    },
    refreshAuthUser,
  }), [session, user, profile, isPlatformAdmin, isLoading, refreshAuthUser])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider.')
  return context
}
