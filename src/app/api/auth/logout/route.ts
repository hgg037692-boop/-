import { json, readCookie, route } from '@/server/http'
import { clearSessionCookie, destroySession } from '@/server/session'

export const dynamic = 'force-dynamic'

export const POST = route({ origin: true }, async ({ req }) => {
  await destroySession(readCookie(req, 'zt_session'))
  return json({ ok: true }, 200, { 'set-cookie': clearSessionCookie() })
})
