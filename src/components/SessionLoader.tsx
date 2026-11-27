export function SessionLoader() {
  return (
    <div className="session-loader" role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      <p>Проверяем сессию…</p>
    </div>
  )
}
