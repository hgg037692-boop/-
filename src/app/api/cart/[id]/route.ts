import { prisma } from '@/server/db'
import { AppError } from '@/server/errors'
import { json, route } from '@/server/http'
import { cartPatchSchema, readJson } from '@/server/validators'

export const dynamic = 'force-dynamic'

export const PATCH = route({ auth: true, csrf: true }, async ({ req, user, params }) => {
  const body = await readJson(req, cartPatchSchema)
  const item = await prisma.cartItem.findUnique({ where: { id: params.id } })
  if (!item || item.userId !== user!.id) throw new AppError(404, '购物车里没有这件商品')
  if (body.quantity === 0) {
    await prisma.cartItem.delete({ where: { id: item.id } })
    return json({ ok: true })
  }
  const updated = await prisma.cartItem.update({ where: { id: item.id }, data: { quantity: body.quantity } })
  return json({ item: updated })
})

export const DELETE = route({ auth: true, csrf: true }, async ({ user, params }) => {
  const item = await prisma.cartItem.findUnique({ where: { id: params.id } })
  if (!item || item.userId !== user!.id) throw new AppError(404, '购物车里没有这件商品')
  await prisma.cartItem.delete({ where: { id: item.id } })
  return json({ ok: true })
})
