import { isStaff, can } from '@/server/rbac'
import { AppError } from '@/server/errors'
import { clientIp, json, requestOrigin, route } from '@/server/http'
import { shipOrder } from '@/server/orders'
import { requestRefund } from '@/server/payments'
import { adminOrderSchema, readJson } from '@/server/validators'
import { recordAudit } from '@/server/audit'
import { prisma } from '@/server/db'

export const dynamic = 'force-dynamic'

export const POST = route({ auth: true, csrf: true }, async ({ req, user, params }) => {
  if (!isStaff(user!.role)) throw new AppError(403, '没有权限')
  const body = await readJson(req, adminOrderSchema)
  if (body.action === 'ship') {
    if (!can(user!.role, 'order:ship')) throw new AppError(403, '没有发货权限')
    const order = await shipOrder(params.id, user!.id, body.trackingNo || '')
    return json({ order })
  }
  if (!can(user!.role, 'order:refund')) throw new AppError(403, '没有退款权限')
  const result = await requestRefund(params.id, user!.id, body.reason || '', requestOrigin(req))
  await recordAudit(prisma, {
    actorId: user!.id,
    action: 'ADMIN_REFUND_REQUEST',
    targetType: 'Order',
    targetId: params.id,
    detail: { pending: result.pending },
    ip: clientIp(req),
  })
  return json(result)
})
