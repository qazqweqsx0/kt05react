import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { clearTokens, getAccessToken, getRefreshToken, saveTokens } from './tokens'

export interface User {
  id: string
  email: string
  fullName: string
}

export interface LoginResponse {
  accessToken: string
  refreshToken: string
  user: User
}

interface RefreshResponse {
  accessToken: string
}

interface RetryConfig extends InternalAxiosRequestConfig {
  _retry?: boolean
}

export const api = axios.create({
  baseURL: '/',
  timeout: 10_000,
})

const refreshClient = axios.create({
  baseURL: '/',
  timeout: 10_000,
})

api.interceptors.request.use((config) => {
  const accessToken = getAccessToken()
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`
  }
  return config
})

let refreshPromise: Promise<string> | null = null

function refreshAccessToken(): Promise<string> {
  if (refreshPromise) return refreshPromise

  const refreshToken = getRefreshToken()
  if (!refreshToken) {
    return Promise.reject(new Error('Refresh-токен отсутствует'))
  }

  refreshPromise = refreshClient
    .post<RefreshResponse>('/auth/refresh', { refreshToken })
    .then(({ data }) => {
      saveTokens(data.accessToken)
      return data.accessToken
    })
    .finally(() => {
      refreshPromise = null
    })

  return refreshPromise
}

function redirectToLogin(): void {
  if (window.location.pathname !== '/login') {
    window.location.assign('/login')
  }
}

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as RetryConfig | undefined
    const status = error.response?.status
    const url = original?.url ?? ''
    const isAuthRequest = url.includes('/auth/login') || url.includes('/auth/refresh')

    if (!original || status !== 401 || isAuthRequest) {
      return Promise.reject(error)
    }

    if (original._retry) {
      clearTokens()
      redirectToLogin()
      return Promise.reject(error)
    }

    original._retry = true

    try {
      const accessToken = await refreshAccessToken()
      original.headers.Authorization = `Bearer ${accessToken}`
      return api(original)
    } catch (refreshError) {
      clearTokens()
      redirectToLogin()
      return Promise.reject(refreshError)
    }
  },
)

export function getApiErrorMessage(error: unknown, fallback: string): string {
  if (!axios.isAxiosError(error)) {
    return error instanceof Error ? error.message : fallback
  }

  if (!error.response) {
    return 'Не удалось связаться с сервером. Проверьте, что приложение запущено.'
  }

  const data = error.response.data as { message?: unknown; detail?: unknown } | undefined
  if (typeof data?.message === 'string') return data.message
  if (typeof data?.detail === 'string') return data.detail

  return `${fallback} (HTTP ${error.response.status})`
}
