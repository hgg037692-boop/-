import { randomBytes } from 'node:crypto'
import type { Prisma } from '@prisma/client'
import { prisma } from './db'
import { AppError } from './errors'
import { recordAudit } from './audit'
import { getConfig } from './config'
import { can } from './rbac'
import {
  commissionAmount,
  quoteAmount,
  tierForSpend,
} from '@/domain/commerce'

type Tx = Prisma.TransactionClient

export type OrderAddress = { name: string; phone: string; detail: string }

export type OrderLineInput = { skuId: string; quantity: number }

function makeOrderNo(): string {
  const now = new Date()
  const pad = (n: number) => n.toString().padStart(2, '0')
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`
  return `ZT${stamp}${randomBytes(3).toString('hex').toUpperCase()}`
}

function mergeLines(items: OrderLineInput[]): Map<string, number> {
  const merged = new Map<string, number>()
  for (const item of items) {
    if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 99) {
      throw new AppError(400, '购买数量不正确')
    }
    merged.set(item.skuId, (merged.get(item.skuId) ?? 0) + item.quantity)
  }
  if (merged.size === 0) throw new AppError(400, '请选择商品')
  if (merged.size > 20) throw new AppError(400, '单笔订单最多 20 种商品')
  return merged
}

async function saveDefaultAddress(tx: Tx, userId: string, address: OrderAddress) {
  const existing = await tx.address.findFirst({ where: { userId, isDefault: true } })
  if (existing) {
    await tx.address.update({
      where: { id: existing.id },
      data: { name: address.name, phone: address.phone, detail: address.detail },
    })
    return
  }
  await tx.address.create({
    data: { userId, name: address.name, phone: address.phone, detail: address.detail, isDefault: true },
  })
}

export async function createOrder(input: {
  userId: string
  items?: OrderLineInput[]
  fromCart?: boolean
  address: OrderAddress
  remark?: string
}) {
  let items = input.items ?? []
  if (input.fromCart) {
    const cart = await prisma.cartItem.findMany({ where: { userId: input.userId } })
    if (cart.length === 0) throw new AppError(400, '购物车是空的')
    items = cart.map((row) => ({ skuId: row.skuId, quantity: row.quantity }))
  }
  const merged = mergeLines(items)

  return prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { id: input.userId } })
    if (!user) throw new AppError(401, '请先登录')

    const lines: {
      skuId: string
      productId: string
      productName: string
      skuName: string
      image: string
      priceFen: number
      quantity: number
    }[] = []

    for (const [skuId, quantity] of merged) {
      const sku = await tx.sku.findUnique({ where: { id: skuId }, include: { product: true } })
      if (!sku || sku.status !== 'ON' || sku.product.status !== 'ON') {
        throw new AppError(400, '有商品已下架，请返回重选')
      }
      const decreased = await tx.sku.updateMany({
        where: { id: skuId, status: 'ON', stock: { gte: quantity } },
        data: { stock: { decrement: quantity } },
      })
      if (decreased.count !== 1) {
        throw new AppError(400, `${sku.product.name}（${sku.name}）库存不足`)
      }
      lines.push({
        skuId: sku.id,
        productId: sku.productId,
        productName: sku.product.name,
        skuName: sku.name,
        image: sku.image || sku.product.coverImage,
        priceFen: sku.priceFen,
        quantity,
      })
    }

    const goodsFen = lines.reduce((sum, line) => sum + line.priceFen * line.quantity, 0)
    const quote = quoteAmount(goodsFen, user.paidSpendFen)
    const order = await tx.order.create({
      data: {
        orderNo: makeOrderNo(),
        userId: user.id,
        status: 'PENDING',
        goodsFen: quote.goodsFen,
        discountFen: quote.discountFen,
        payFen: quote.payFen,
        tierId: quote.tier.id,
        discountBps: quote.discountBps,
        addressName: input.address.name,
        addressPhone: input.address.phone,
        addressDetail: input.address.detail,
        remark: input.remark?.trim() ?? '',
        items: { create: lines },
      },
      include: { items: true },
    })

    await tx.cartItem.deleteMany({
      where: { userId: user.id, skuId: { in: lines.map((line) => line.skuId) } },
    })
    await saveDefaultAddress(tx, user.id, input.address)
    await recordAudit(tx, {
      actorId: user.id,
      action: 'ORDER_CREATE',
      targetType: 'Order',
      targetId: order.id,
      amountFen: order.payFen,
      detail: { orderNo: order.orderNo, tierId: order.tierId, discountFen: order.discountFen },
    })
    return order
  })
}

export async function cancelOrder(orderId: string, userId: string) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId }, include: { items: true } })
    if (!order || order.userId !== userId) throw new AppError(404, '订单不存在')
    const changed = await tx.order.updateMany({
      where: { id: orderId, status: 'PENDING' },
      data: { status: 'CANCELLED', cancelledAt: new Date() },
    })
    if (changed.count !== 1) throw new AppError(400, '当前状态不可取消')
    for (const item of order.items) {
      await tx.sku.update({ where: { id: item.skuId }, data: { stock: { increment: item.quantity } } })
    }
    await tx.payment.updateMany({ where: { orderId, status: 'CREATED' }, data: { status: 'CLOSED' } })
    await recordAudit(tx, {
      actorId: userId,
      action: 'ORDER_CANCEL',
      targetType: 'Order',
      targetId: orderId,
      amountFen: 0,
    })
    return tx.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: true } })
  })
}

async function restoreStock(tx: Tx, orderId: string) {
  const items = await tx.orderItem.findMany({ where: { orderId } })
  for (const item of items) {
    await tx.sku.update({ where: { id: item.skuId }, data: { stock: { increment: item.quantity } } })
  }
}

export async function applySuccessfulPayment(input: {
  provider: string
  notifyId: string
  outTradeNo: string
  transactionId: string
  amountFen: number
  rawBody: string
}) {
  try {
    return await prisma.$transaction(async (tx) => {
      const duplicate = await tx.paymentNotify.findUnique({ where: { notifyId: input.notifyId } })
      if (duplicate) return { alreadyProcessed: true as const }

      const payment = await tx.payment.findUnique({
        where: { outTradeNo: input.outTradeNo },
        include: { order: true },
      })
      if (!payment) throw new AppError(404, '支付单不存在')
      if (payment.amountFen !== input.amountFen) throw new AppError(400, '支付金额不一致')

      if (payment.status === 'SUCCESS' || payment.order.status !== 'PENDING') {
        await tx.paymentNotify.create({
          data: {
            notifyId: input.notifyId,
            paymentId: payment.id,
            provider: input.provider,
            verified: true,
            rawBody: input.rawBody.slice(0, 8000),
          },
        })
        return { alreadyProcessed: true as const, orderId: payment.orderId }
      }

      const paid = await tx.order.updateMany({
        where: { id: payment.orderId, status: 'PENDING' },
        data: { status: 'PAID', paidAt: new Date() },
      })
      if (paid.count !== 1) {
        await tx.paymentNotify.create({
          data: {
            notifyId: input.notifyId,
            paymentId: payment.id,
            provider: input.provider,
            verified: true,
            rawBody: input.rawBody.slice(0, 8000),
          },
        })
        return { alreadyProcessed: true as const, orderId: payment.orderId }
      }

      await tx.payment.updateMany({
        where: { id: payment.id, status: 'CREATED' },
        data: { status: 'SUCCESS', transactionId: input.transactionId },
      })
      await tx.user.update({
        where: { id: payment.order.userId },
        data: { paidSpendFen: { increment: payment.order.payFen } },
      })
      await tx.paymentNotify.create({
        data: {
          notifyId: input.notifyId,
          paymentId: payment.id,
          provider: input.provider,
          verified: true,
          rawBody: input.rawBody.slice(0, 8000),
        },
      })
      await recordAudit(tx, {
        actorId: payment.order.userId,
        action: 'ORDER_PAID',
        targetType: 'Order',
        targetId: payment.orderId,
        amountFen: payment.order.payFen,
        detail: { transactionId: input.transactionId, provider: input.provider, notifyId: input.notifyId },
      })
      return { alreadyProcessed: false as const, orderId: payment.orderId }
    })
  } catch (error) {
    if (
      error &&
      typeof error === 'object' &&
      'code' in error &&
      (error as { code?: string }).code === 'P2002'
    ) {
      return { alreadyProcessed: true as const }
    }
    throw error
  }
}

export async function shipOrder(orderId: string, actorId: string, trackingNo: string) {
  const tracking = trackingNo.trim()
  if (tracking.length < 4) throw new AppError(400, '请填写物流单号')
  const changed = await prisma.order.updateMany({
    where: { id: orderId, status: 'PAID' },
    data: { status: 'SHIPPED', shippedAt: new Date(), trackingNo: tracking },
  })
  if (changed.count !== 1) throw new AppError(400, '只有待发货订单可以发货')
  await recordAudit(prisma, {
    actorId,
    action: 'ORDER_SHIP',
    targetType: 'Order',
    targetId: orderId,
    detail: { trackingNo: tracking },
  })
  return prisma.order.findUniqueOrThrow({ where: { id: orderId } })
}

export async function completeOrder(orderId: string, actor: { id: string; role: string }) {
  const config = getConfig()
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId } })
    if (!order) throw new AppError(404, '订单不存在')
    const staff = can(actor.role, 'order:ship') || can(actor.role, 'order:refund')
    if (order.userId !== actor.id && !staff) throw new AppError(403, '只能确认自己的订单')

    const changed = await tx.order.updateMany({
      where: { id: orderId, status: 'SHIPPED' },
      data: { status: 'COMPLETED', completedAt: new Date() },
    })
    if (changed.count !== 1) throw new AppError(400, '请在发货后再确认收货')

    const buyer = await tx.user.findUnique({ where: { id: order.userId } })
    // 严格一级：只看买家的直接推荐人，不沿推荐链向上。
    if (buyer?.referrerId && buyer.referrerId !== buyer.id) {
      const referrer = await tx.user.findUnique({ where: { id: buyer.referrerId } })
      if (referrer) {
        const tier = tierForSpend(referrer.paidSpendFen)
        const amountFen = commissionAmount(order.payFen, tier.bonusBps)
        if (amountFen > 0) {
          const settleAfter = new Date(Date.now() + config.refundWindowDays * 86_400_000)
          const commission = await tx.commission.create({
            data: {
              orderId: order.id,
              beneficiaryId: referrer.id,
              sourceUserId: buyer.id,
              baseRateBps: 500,
              bonusRateBps: tier.bonusBps,
              amountFen,
              status: 'PENDING',
              settleAfter,
            },
          })
          await recordAudit(tx, {
            actorId: actor.id,
            action: 'COMMISSION_ACCRUE',
            targetType: 'Commission',
            targetId: commission.id,
            amountFen,
            detail: {
              orderId: order.id,
              beneficiaryId: referrer.id,
              sourceUserId: buyer.id,
              baseRateBps: 500,
              bonusRateBps: tier.bonusBps,
              level: 1,
            },
          })
        }
      }
    }

    await recordAudit(tx, {
      actorId: actor.id,
      action: 'ORDER_COMPLETE',
      targetType: 'Order',
      targetId: orderId,
      amountFen: order.payFen,
    })
    return tx.order.findUniqueOrThrow({ where: { id: orderId } })
  })
}

export async function finalizeRefund(input: {
  orderId: string
  actorId?: string | null
  reason: string
  outRefundNo: string
  providerRefundId?: string | null
  paymentId: string
}) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: input.orderId } })
    if (!order) throw new AppError(404, '订单不存在')
    if (order.status === 'REFUNDED') return { alreadyProcessed: true as const }

    const changed = await tx.order.updateMany({
      where: { id: order.id, status: { in: ['PAID', 'SHIPPED', 'COMPLETED', 'REFUNDING'] } },
      data: { status: 'REFUNDED', refundedAt: new Date() },
    })
    if (changed.count !== 1) throw new AppError(400, '当前状态不可退款')

    const existingRefund = await tx.refund.findUnique({ where: { outRefundNo: input.outRefundNo } })
    if (existingRefund) {
      await tx.refund.update({
        where: { id: existingRefund.id },
        data: { status: 'SUCCESS', providerRefundId: input.providerRefundId ?? existingRefund.providerRefundId },
      })
    } else {
      await tx.refund.create({
        data: {
          orderId: order.id,
          paymentId: input.paymentId,
          outRefundNo: input.outRefundNo,
          amountFen: order.payFen,
          status: 'SUCCESS',
          reason: input.reason,
          providerRefundId: input.providerRefundId ?? null,
        },
      })
    }

    await tx.payment.updateMany({
      where: { id: input.paymentId, status: 'SUCCESS' },
      data: { status: 'REFUNDED' },
    })

    const buyer = await tx.user.findUnique({ where: { id: order.userId } })
    if (buyer) {
      const nextSpend = Math.max(0, buyer.paidSpendFen - order.payFen)
      await tx.user.update({ where: { id: buyer.id }, data: { paidSpendFen: nextSpend } })
    }

    await restoreStock(tx, order.id)

    const commissions = await tx.commission.findMany({
      where: { orderId: order.id, status: { in: ['PENDING', 'SETTLED'] } },
    })
    for (const commission of commissions) {
      await tx.commission.update({
        where: { id: commission.id },
        data: { status: 'REVERSED', reversedAt: new Date() },
      })
      await recordAudit(tx, {
        actorId: input.actorId,
        action: 'COMMISSION_REVERSE',
        targetType: 'Commission',
        targetId: commission.id,
        amountFen: -commission.amountFen,
        detail: { orderId: order.id, previousStatus: commission.status },
      })
    }

    await recordAudit(tx, {
      actorId: input.actorId,
      action: 'ORDER_REFUND',
      targetType: 'Order',
      targetId: order.id,
      amountFen: -order.payFen,
      detail: { reason: input.reason, outRefundNo: input.outRefundNo },
    })
    return { alreadyProcessed: false as const }
  })
}

export async function settleDueCommissions(now = new Date(), actorId?: string | null): Promise<number> {
  const due = await prisma.commission.findMany({
    where: { status: 'PENDING', settleAfter: { lte: now } },
  })
  let count = 0
  for (const commission of due) {
    const updated = await prisma.commission.updateMany({
      where: { id: commission.id, status: 'PENDING' },
      data: { status: 'SETTLED', settledAt: now },
    })
    if (updated.count !== 1) continue
    count += 1
    await recordAudit(prisma, {
      actorId: actorId ?? null,
      action: 'COMMISSION_SETTLE',
      targetType: 'Commission',
      targetId: commission.id,
      amountFen: commission.amountFen,
      detail: { orderId: commission.orderId },
    })
  }
  return count
}
