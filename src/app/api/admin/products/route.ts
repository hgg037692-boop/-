import { randomBytes } from 'node:crypto'
import { prisma } from '@/server/db'
import { AppError } from '@/server/errors'
import { json, route } from '@/server/http'
import { recordAudit } from '@/server/audit'
import { productCreateSchema, readJson } from '@/server/validators'

export const dynamic = 'force-dynamic'

export const POST = route({ auth: true, csrf: true, permission: 'product:write' }, async ({ req, user }) => {
  const body = await readJson(req, productCreateSchema)
  const category = await prisma.category.findUnique({ where: { id: body.categoryId } })
  if (!category || category.zone !== body.zone) throw new AppError(400, '分类与专区不匹配')
  const id = `p_${randomBytes(6).toString('hex')}`
  const product = await prisma.product.create({
    data: {
      id,
      categoryId: category.id,
      zone: body.zone,
      name: body.name,
      subtitle: body.subtitle ?? '',
      description: body.description ?? '',
      coverImage: body.coverImage || '/products/placeholder.svg',
      status: 'ON',
      sort: 50,
      skus: {
        create: {
          id: `s_${randomBytes(6).toString('hex')}`,
          name: body.skuName,
          priceFen: body.priceFen,
          stock: body.stock,
          status: 'ON',
        },
      },
    },
    include: { skus: true },
  })
  await recordAudit(prisma, {
    actorId: user!.id,
    action: 'PRODUCT_CREATE',
    targetType: 'Product',
    targetId: product.id,
    detail: { name: product.name },
  })
  return json({ product })
})
