import { registerUser } from '@/server/auth-service'
import { json, route } from '@/server/http'
import { createSession, sessionCookie } from '@/server/session'
import { readJson, registerSchema } from '@/server/validators'

export const dynamic = 'force-dynamic'

export const POST = route(
  { origin: true, rate: { limit: 8, windowMs: 60 * 60 * 1000, key: 'register' } },
  async ({ req }) => {
    const body = await readJson(req, registerSchema)
    const user = await registerUser(body)
    const session = await createSession(user.id, req.headers.get('user-agent'))
    return json(
      { ok: true, csrfToken: session.csrfToken, next: '/' },
      200,
      { 'set-cookie': sessionCookie(session.token) },
    )
  },
)
