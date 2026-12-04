import { prisma } from '@/server/db'
import { AppError } from '@/server/errors'
import { json, route } from '@/server/http'
import { cartAddSchema, readJson } from '@/server/validators'

export const dynamic = 'force-dynamic'

export const GET = route({ auth: true }, async ({ user }) => {
  const items = await prisma.cartItem.findMany({
    where: { userId: user!.id },
    include: { sku: { include: { product: true } } },
    orderBy: { createdAt: 'asc' },
  })
  return json({ items })
})

export const POST = route({ auth: true, csrf: true }, async ({ req, user }) => {
  const body = await readJson(req, cartAddSchema)
  const sku = await prisma.sku.findUnique({ where: { id: body.skuId }, include: { product: true } })
  if (!sku || sku.status !== 'ON' || sku.product.status !== 'ON') throw new AppError(400, '商品已下架')
  if (sku.stock < 1) throw new AppError(400, '暂时没货')
  const existing = await prisma.cartItem.findUnique({
    where: { userId_skuId: { userId: user!.id, skuId: sku.id } },
  })
  const quantity = Math.min(99, (existing?.quantity ?? 0) + body.quantity)
  const item = await prisma.cartItem.upsert({
    where: { userId_skuId: { userId: user!.id, skuId: sku.id } },
    create: { userId: user!.id, skuId: sku.id, quantity: body.quantity },
    update: { quantity },
  })
  return json({ item })
})
