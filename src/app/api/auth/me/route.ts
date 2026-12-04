import { presentUser } from '@/server/current-user'
import { json, route } from '@/server/http'

export const dynamic = 'force-dynamic'

export const GET = route({ auth: true }, async ({ user, csrfToken }) => {
  return json({ user: presentUser(user!), csrfToken })
})
