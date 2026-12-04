import { changeUserRole } from '@/server/auth-service'
import { clientIp, json, route } from '@/server/http'
import { readJson, roleSchema } from '@/server/validators'

export const dynamic = 'force-dynamic'

export const PATCH = route({ auth: true, csrf: true, permission: 'user:role' }, async ({ req, user, params }) => {
  const body = await readJson(req, roleSchema)
  const updated = await changeUserRole(user!.id, params.id, body.role, clientIp(req))
  return json({ id: updated.id, role: updated.role })
})
