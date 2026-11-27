import { useState, type ChangeEvent, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../auth-store'
import { SessionLoader } from '../components/SessionLoader'

interface LoginForm {
  email: string
  password: string
}

type LoginErrors = Partial<Record<keyof LoginForm, string>>

const DEMO_EMAIL = 'student@example.com'
const DEMO_PASSWORD = 'password123'

function validate(form: LoginForm): LoginErrors {
  const errors: LoginErrors = {}

  if (!form.email.trim()) {
    errors.email = 'Введите email'
  } else if (!form.email.includes('@')) {
    errors.email = 'Введите корректный email'
  }

  if (form.password.length < 6) {
    errors.password = 'Пароль должен быть не короче 6 символов'
  }

  return errors
}

export default function LoginPage() {
  const status = useAuthStore((state) => state.status)
  const login = useAuthStore((state) => state.login)
  const serverError = useAuthStore((state) => state.error)
  const clearError = useAuthStore((state) => state.clearError)

  const [form, setForm] = useState<LoginForm>({ email: '', password: '' })
  const [errors, setErrors] = useState<LoginErrors>({})
  const [submitting, setSubmitting] = useState(false)

  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from
  const redirectTo = from && from !== '/login' ? from : '/'

  if (status === 'checking') {
    return <SessionLoader />
  }

  if (status === 'authenticated') {
    return <Navigate to="/" replace />
  }

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const name = event.target.name as keyof LoginForm
    const value = event.target.value

    setForm((previous) => ({ ...previous, [name]: value }))
    setErrors((previous) => ({ ...previous, [name]: undefined }))
    if (serverError) clearError()
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const nextErrors = validate(form)
    setErrors(nextErrors)

    if (Object.keys(nextErrors).length > 0) return

    setSubmitting(true)
    const success = await login(form.email.trim(), form.password)
    setSubmitting(false)

    if (success) {
      navigate(redirectTo, { replace: true })
    }
  }

  const fillDemoCredentials = () => {
    setForm({ email: DEMO_EMAIL, password: DEMO_PASSWORD })
    setErrors({})
    clearError()
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <header className="brand">
          <span className="brand__mark">КТ</span>
          <div>
            <strong>Управление сессией</strong>
            <span>React · Axios · Zustand</span>
          </div>
          <span className="brand__number">05</span>
        </header>

        <div className="auth-intro">
          <span className="eyebrow">Тема 5.1 · управляемая форма</span>
          <h1>Вход в аккаунт</h1>
          <p>
            Значения полей хранятся в состоянии React, а не в DOM. После входа оба токена
            сохраняются в <code>localStorage</code>.
          </p>
        </div>

        <form className="form" onSubmit={handleSubmit} noValidate>
          <label className="field">
            <span>Email</span>
            <input
              type="email"
              name="email"
              value={form.email}
              onChange={handleChange}
              placeholder="student@example.com"
              autoComplete="email"
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? 'email-error' : undefined}
            />
            {errors.email && (
              <small className="field__error" id="email-error">
                {errors.email}
              </small>
            )}
          </label>

          <label className="field">
            <span>Пароль</span>
            <input
              type="password"
              name="password"
              value={form.password}
              onChange={handleChange}
              placeholder="Не короче 6 символов"
              autoComplete="current-password"
              aria-invalid={Boolean(errors.password)}
              aria-describedby={errors.password ? 'password-error' : undefined}
            />
            {errors.password && (
              <small className="field__error" id="password-error">
                {errors.password}
              </small>
            )}
          </label>

          {serverError && (
            <p className="form__server-error" role="alert">
              {serverError}
            </p>
          )}

          <button className="button button--primary" type="submit" disabled={submitting}>
            {submitting ? 'Входим…' : 'Войти'}
          </button>
        </form>

        <div className="demo-box">
          <div>
            <span className="demo-box__title">Демо-доступ</span>
            <code>{DEMO_EMAIL}</code>
            <code>{DEMO_PASSWORD}</code>
          </div>
          <button className="button button--ghost button--small" type="button" onClick={fillDemoCredentials}>
            Подставить
          </button>
        </div>

        <p className="auth-note">
          Сервер эмулируется Vite-плагином: <code>/auth/login</code>, <code>/auth/refresh</code>,{' '}
          <code>/auth/me</code>.
        </p>
      </section>

      <p className="auth-page__footer">КТ 5 · Раздел 5 «Формы, авторизация и работа с токенами»</p>
    </main>
  )
}
