import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'

interface MockUser {
  id: string
  email: string
  fullName: string
}

type TokenKind = 'access' | 'refresh'

interface TokenPayload {
  sub: string
  kind: TokenKind
  exp: number
}

const DEMO_USER: MockUser = {
  id: 'student-1',
  email: 'student@example.com',
  fullName: 'Иван Студент',
}

const DEMO_PASSWORD = 'password123'
const ACCESS_TTL_MS = 90_000
const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000
const NETWORK_DELAY_MS = 250

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

function sendJson(response: ServerResponse, status: number, payload: unknown) {
  const body = JSON.stringify(payload)
  response.statusCode = status
  response.setHeader('Content-Type', 'application/json; charset=utf-8')
  response.setHeader('Cache-Control', 'no-store')
  response.end(body)
}

async function readJson(request: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = []

  for await (const chunk of request) {
    chunks.push(Buffer.from(chunk))
  }

  if (chunks.length === 0) return {}

  const raw = Buffer.concat(chunks).toString('utf8')
  const parsed: unknown = JSON.parse(raw)

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('JSON-объект ожидается в теле запроса')
  }

  return parsed as Record<string, unknown>
}

function createToken(kind: TokenKind, ttlMs: number): string {
  const payload: TokenPayload = {
    sub: DEMO_USER.email,
    kind,
    exp: Date.now() + ttlMs,
  }
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString('base64url')
  return `demo.${encodedPayload}.${crypto.randomUUID()}`
}

function verifyToken(raw: string | undefined, kind: TokenKind): TokenPayload | null {
  if (!raw) return null

  const [prefix, encodedPayload] = raw.split('.')
  if (prefix !== 'demo' || !encodedPayload) return null

  try {
    const parsed: unknown = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8'))
    if (!parsed || typeof parsed !== 'object') return null

    const payload = parsed as Partial<TokenPayload>
    if (payload.kind !== kind || payload.sub !== DEMO_USER.email) return null
    if (typeof payload.exp !== 'number' || payload.exp <= Date.now()) return null

    return payload as TokenPayload
  } catch {
    return null
  }
}

function getBearerToken(request: IncomingMessage): string | undefined {
  const header = request.headers.authorization
  return header?.startsWith('Bearer ') ? header.slice('Bearer '.length) : undefined
}

async function handleAuthRoute(
  request: IncomingMessage,
  response: ServerResponse,
  path: string,
): Promise<boolean> {
  const method = request.method ?? 'GET'

  if (method === 'POST' && path === '/auth/login') {
    await wait(NETWORK_DELAY_MS)
    const body = await readJson(request)

    if (typeof body.email !== 'string' || typeof body.password !== 'string') {
      sendJson(response, 400, { message: 'Укажите email и пароль' })
      return true
    }

    if (
      body.email.trim().toLowerCase() !== DEMO_USER.email ||
      body.password !== DEMO_PASSWORD
    ) {
      sendJson(response, 401, { message: 'Неверный email или пароль' })
      return true
    }

    sendJson(response, 200, {
      accessToken: createToken('access', ACCESS_TTL_MS),
      refreshToken: createToken('refresh', REFRESH_TTL_MS),
      user: DEMO_USER,
    })
    return true
  }

  if (method === 'POST' && path === '/auth/refresh') {
    await wait(NETWORK_DELAY_MS)
    const body = await readJson(request)
    const refreshToken = typeof body.refreshToken === 'string' ? body.refreshToken : undefined

    if (!verifyToken(refreshToken, 'refresh')) {
      sendJson(response, 401, { message: 'Refresh-токен отсутствует или недействителен' })
      return true
    }

    sendJson(response, 200, {
      accessToken: createToken('access', ACCESS_TTL_MS),
    })
    return true
  }

  if (method === 'GET' && path === '/auth/me') {
    if (!verifyToken(getBearerToken(request), 'access')) {
      sendJson(response, 401, { message: 'Access-токен отсутствует или истёк' })
      return true
    }

    await wait(120)
    sendJson(response, 200, DEMO_USER)
    return true
  }

  return false
}

export function mockAuthApi(): Plugin {
  const middleware = (
    request: IncomingMessage,
    response: ServerResponse,
    next: (error?: unknown) => void,
  ) => {
    const path = new URL(request.url ?? '/', 'http://localhost').pathname

    if (!['/auth/login', '/auth/refresh', '/auth/me'].includes(path)) {
      next()
      return
    }

    handleAuthRoute(request, response, path)
      .then((handled) => {
        if (!handled) next()
      })
      .catch((error: unknown) => {
        if (response.headersSent) {
          response.end()
          return
        }
        sendJson(response, 400, {
          message: error instanceof Error ? error.message : 'Некорректный запрос',
        })
      })
  }

  return {
    name: 'kt05-mock-auth-api',
    configureServer(server) {
      server.middlewares.use(middleware)
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware)
    },
  }
}
