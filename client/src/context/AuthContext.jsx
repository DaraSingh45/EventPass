import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import api, { tokenStore } from '../api/client'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  // true until we know whether a saved token is still valid
  const [checking, setChecking] = useState(Boolean(tokenStore.get()))

  // On page load, turn a saved token back into a user.
  useEffect(() => {
    if (!tokenStore.get()) return
    api
      .get('/auth/me')
      .then(({ data }) => setUser(data.user))
      .catch(() => tokenStore.clear())
      .finally(() => setChecking(false))
  }, [])

  // The API client fires this when the server rejects our token.
  useEffect(() => {
    const onExpired = () => setUser(null)
    window.addEventListener('auth:expired', onExpired)
    return () => window.removeEventListener('auth:expired', onExpired)
  }, [])

  const saveSession = useCallback(({ token, user: nextUser }) => {
    tokenStore.set(token)
    setUser(nextUser)
    return nextUser
  }, [])

  const login = useCallback(
    async (email, password) => saveSession((await api.post('/auth/login', { email, password })).data),
    [saveSession],
  )

  const register = useCallback(
    async (details) => saveSession((await api.post('/auth/register', details)).data),
    [saveSession],
  )

  const logout = useCallback(() => {
    tokenStore.clear()
    setUser(null)
  }, [])

  const value = useMemo(
    () => ({ user, checking, login, register, logout, isOrganizer: user?.role === 'organizer' }),
    [user, checking, login, register, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>')
  return context
}
