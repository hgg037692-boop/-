import { createOrder } from '@/server/orders'
import { json, route } from '@/server/http'
import { createOrderSchema, readJson } from '@/server/validators'
import { AppError } from '@/server/errors'

export const dynamic = 'force-dynamic'

export const POST = route({ auth: true, csrf: true }, async ({ req, user }) => {
  const body = await readJson(req, createOrderSchema)
  if (!body.fromCart && (!body.items || body.items.length === 0)) {
    throw new AppError(400, '请选择商品')
  }
  const order = await createOrder({
    userId: user!.id,
    fromCart: body.fromCart,
    items: body.items,
    address: body.address,
    remark: body.remark,
  })
  return json({ order })
})
