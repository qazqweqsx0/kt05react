import { create } from 'zustand'
import { api, getApiErrorMessage, type LoginResponse, type User } from './api'
import { clearTokens, hasStoredSession, saveTokens } from './tokens'

type AuthStatus = 'checking' | 'authenticated' | 'guest'

interface AuthState {
  user: User | null
  status: AuthStatus
  error: string | null
  login: (email: string, password: string) => Promise<boolean>
  restoreSession: () => Promise<void>
  logout: () => void
  clearError: () => void
}

let restorePromise: Promise<void> | null = null

export const useAuthStore = create<AuthState>((set) => ({
  status: hasStoredSession() ? 'checking' : 'guest',
  user: null,
  error: null,

  clearError: () => set({ error: null }),

  login: async (email, password) => {
    set({ error: null })

    try {
      const { data } = await api.post<LoginResponse>('/auth/login', { email, password })
      saveTokens(data.accessToken, data.refreshToken)
      set({ user: data.user, status: 'authenticated', error: null })
      return true
    } catch (error) {
      set({
        user: null,
        status: 'guest',
        error: getApiErrorMessage(error, 'Не удалось войти'),
      })
      return false
    }
  },

  restoreSession: () => {
    if (restorePromise) return restorePromise

    if (!hasStoredSession()) {
      set({ status: 'guest', user: null })
      return Promise.resolve()
    }

    restorePromise = (async () => {
      try {
        const { data } = await api.get<User>('/auth/me')
        set({ user: data, status: 'authenticated', error: null })
      } catch {
        clearTokens()
        set({ user: null, status: 'guest' })
      }
    })().finally(() => {
      restorePromise = null
    })

    return restorePromise
  },

  logout: () => {
    clearTokens()
    set({ user: null, status: 'guest', error: null })
  },
}))
