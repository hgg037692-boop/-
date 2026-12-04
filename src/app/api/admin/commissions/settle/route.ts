import { json, route } from '@/server/http'
import { settleDueCommissions } from '@/server/orders'

export const dynamic = 'force-dynamic'

export const POST = route({ auth: true, csrf: true, permission: 'commission:settle' }, async ({ user }) => {
  const count = await settleDueCommissions(new Date(), user!.id)
  return json({ settled: count })
})
