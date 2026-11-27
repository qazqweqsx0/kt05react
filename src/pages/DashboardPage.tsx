import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api, getApiErrorMessage, type User } from '../api'
import { useAuthStore } from '../auth-store'
import { getAccessToken, getRefreshToken } from '../tokens'

type Notice = { kind: 'success' | 'error'; text: string }

function tokenHint(token: string | null): string {
  if (!token) return 'нет'
  if (token.length <= 26) return token
  return `${token.slice(0, 14)}…${token.slice(-8)}`
}

export default function DashboardPage() {
  const user = useAuthStore((state) => state.user)
  const logout = useAuthStore((state) => state.logout)
  const navigate = useNavigate()

  const [checking, setChecking] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [accessPreview, setAccessPreview] = useState(() => tokenHint(getAccessToken()))
  const [refreshPreview, setRefreshPreview] = useState(() => tokenHint(getRefreshToken()))

  if (!user) return null

  const initials = user.fullName
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')

  const checkSession = async () => {
    setChecking(true)
    setNotice(null)

    try {
      const { data } = await api.get<User>('/auth/me')
      setNotice({
        kind: 'success',
        text: `Сервер подтвердил сессию ${data.email}. Access-токен прикреплён интерсептором автоматически.`,
      })
    } catch (error) {
      setNotice({
        kind: 'error',
        text: getApiErrorMessage(error, 'Не удалось проверить сессию'),
      })
    } finally {
      setAccessPreview(tokenHint(getAccessToken()))
      setRefreshPreview(tokenHint(getRefreshToken()))
      setChecking(false)
    }
  }

  const handleLogout = () => {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="dashboard">
      <header className="topbar">
        <div className="brand brand--small">
          <span className="brand__mark">КТ</span>
          <div>
            <strong>Управление сессией</strong>
            <span>React · Axios · Zustand</span>
          </div>
        </div>
        <button className="button button--ghost button--small" type="button" onClick={handleLogout}>
          Выйти
        </button>
      </header>

      <main className="dashboard__main">
        <section className="welcome">
          <div>
            <span className="eyebrow eyebrow--light">Сессия активна</span>
            <h1>Здравствуйте, {user.fullName.split(' ')[0]}!</h1>
            <p>
              Защищённая страница доступна, потому что access-токен найден в{' '}
              <code>localStorage</code> и подтверждён сервером.
            </p>
          </div>
          <span className="avatar" aria-hidden="true">
            {initials}
          </span>
        </section>

        <div className="dashboard__grid">
          <section className="panel">
            <div className="panel__heading">
              <h2>Профиль</h2>
              <span className="tag">/auth/me</span>
            </div>
            <dl className="profile">
              <div>
                <dt>Имя</dt>
                <dd>{user.fullName}</dd>
              </div>
              <div>
                <dt>Email</dt>
                <dd>{user.email}</dd>
              </div>
              <div>
                <dt>ID пользователя</dt>
                <dd>
                  <code>{user.id}</code>
                </dd>
              </div>
            </dl>
          </section>

          <section className="panel">
            <div className="panel__heading">
              <h2>Токены</h2>
              <span className="tag tag--green">localStorage</span>
            </div>
            <ul className="token-list">
              <li>
                <span>Access</span>
                <code>{accessPreview}</code>
              </li>
              <li>
                <span>Refresh</span>
                <code>{refreshPreview}</code>
              </li>
            </ul>
            <p className="panel__hint">
              Access-токен живёт 90 секунд. После истечения нажмите проверку — интерсептор сам
              обновит его через refresh-токен.
            </p>
            <button className="button button--primary" type="button" onClick={checkSession} disabled={checking}>
              {checking ? 'Проверяем…' : 'Проверить защищённый запрос'}
            </button>
            {notice && (
              <p className={`notice notice--${notice.kind}`} role="status">
                {notice.text}
              </p>
            )}
          </section>
        </div>

        <section className="panel">
          <div className="panel__heading">
            <h2>Как работает сессия</h2>
            <span className="tag">4 шага</span>
          </div>
          <ol className="checklist">
            <li>
              <span className="checklist__number">01</span>
              <div>
                <h3>Вход и сохранение токенов</h3>
                <p>
                  Управляемая форма отправляет <code>POST /auth/login</code>, после чего access- и
                  refresh-токены попадают в <code>localStorage</code>.
                </p>
              </div>
            </li>
            <li>
              <span className="checklist__number">02</span>
              <div>
                <h3>Автоматическое прикрепление</h3>
                <p>
                  Request-interceptor Axios добавляет заголовок{' '}
                  <code>Authorization: Bearer &lt;access&gt;</code> к каждому защищённому запросу.
                </p>
              </div>
            </li>
            <li>
              <span className="checklist__number">03</span>
              <div>
                <h3>Обновление после 401</h3>
                <p>
                  Response-interceptor получает новый access через <code>/auth/refresh</code> и
                  повторяет исходный запрос. Если refresh недействителен — очистка и переход на
                  вход.
                </p>
              </div>
            </li>
            <li>
              <span className="checklist__number">04</span>
              <div>
                <h3>Восстановление и выход</h3>
                <p>
                  После F5 сессия проверяется через <code>/auth/me</code>. Выход удаляет оба токена
                  и сбрасывает Zustand-хранилище.
                </p>
              </div>
            </li>
          </ol>
        </section>
      </main>

      <footer className="dashboard__footer">
        КТ 5 · access-токен и refresh-токен · защищённые маршруты через React Router
      </footer>
    </div>
  )
}
