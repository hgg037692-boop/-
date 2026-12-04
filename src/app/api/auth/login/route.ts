import { authenticate } from '@/server/auth-service'
import { json, route, safeNextPath } from '@/server/http'
import { createSession, sessionCookie } from '@/server/session'
import { loginSchema, readJson } from '@/server/validators'

export const dynamic = 'force-dynamic'

export const POST = route(
  { origin: true, rate: { limit: 10, windowMs: 10 * 60 * 1000, key: 'login' } },
  async ({ req }) => {
    const body = await readJson(req, loginSchema)
    const user = await authenticate(body.account, body.password)
    const session = await createSession(user.id, req.headers.get('user-agent'))
    return json(
      { ok: true, csrfToken: session.csrfToken, next: safeNextPath(body.next) },
      200,
      { 'set-cookie': sessionCookie(session.token) },
    )
  },
)
