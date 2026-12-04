import { randomBytes } from 'node:crypto'
import { prisma } from '@/server/db'
import { AppError } from '@/server/errors'
import { json, route } from '@/server/http'
import { recordAudit } from '@/server/audit'
import { productPatchSchema, readJson } from '@/server/validators'

export const dynamic = 'force-dynamic'

export const PATCH = route({ auth: true, csrf: true, permission: 'product:write' }, async ({ req, user, params }) => {
  const body = await readJson(req, productPatchSchema)
  const existing = await prisma.product.findUnique({ where: { id: params.id } })
  if (!existing) throw new AppError(404, '商品不存在')
  await prisma.product.update({
    where: { id: existing.id },
    data: {
      name: body.name,
      subtitle: body.subtitle,
      description: body.description,
      status: body.status,
      coverImage: body.coverImage,
    },
  })
  if (body.skus) {
    for (const sku of body.skus) {
      const row = await prisma.sku.findUnique({ where: { id: sku.id } })
      if (!row || row.productId !== existing.id) throw new AppError(400, '规格不存在')
      await prisma.sku.update({
        where: { id: sku.id },
        data: {
          name: sku.name,
          priceFen: sku.priceFen,
          stock: sku.stock,
          status: sku.status,
        },
      })
    }
  }
  if (body.newSku) {
    await prisma.sku.create({
      data: {
        id: `s_${randomBytes(6).toString('hex')}`,
        productId: existing.id,
        name: body.newSku.name,
        priceFen: body.newSku.priceFen,
        stock: body.newSku.stock,
        status: 'ON',
      },
    })
  }
  await recordAudit(prisma, {
    actorId: user!.id,
    action: 'PRODUCT_UPDATE',
    targetType: 'Product',
    targetId: existing.id,
    detail: { status: body.status },
  })
  const product = await prisma.product.findUnique({ where: { id: existing.id }, include: { skus: true } })
  return json({ product })
})
