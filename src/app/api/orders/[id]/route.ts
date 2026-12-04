import { cancelOrder, completeOrder } from '@/server/orders'
import { json, route } from '@/server/http'
import { orderActionSchema, readJson } from '@/server/validators'

export const dynamic = 'force-dynamic'

export const POST = route({ auth: true, csrf: true }, async ({ req, user, params }) => {
  const body = await readJson(req, orderActionSchema)
  if (body.action === 'cancel') {
    const order = await cancelOrder(params.id, user!.id)
    return json({ order })
  }
  const order = await completeOrder(params.id, { id: user!.id, role: user!.role })
  return json({ order })
})
