import { randomBytes } from 'node:crypto'
import { prisma } from '../src/server/db'
import { createOrder, shipOrder, completeOrder } from '../src/server/orders'
import { buildMockPayNotify, handlePaymentNotify } from '../src/server/payments'

export const address = { name: '张三', phone: '13800138000', detail: '杭州市西湖区测试路 1 号' }

export async function resetDb() {
  await prisma.auditLog.deleteMany()
  await prisma.paymentNotify.deleteMany()
  await prisma.refund.deleteMany()
  await prisma.commission.deleteMany()
  await prisma.withdrawal.deleteMany()
  await prisma.orderItem.deleteMany()
  await prisma.payment.deleteMany()
  await prisma.order.deleteMany()
  await prisma.cartItem.deleteMany()
  await prisma.address.deleteMany()
  await prisma.session.deleteMany()
  await prisma.sku.deleteMany()
  await prisma.product.deleteMany()
  await prisma.category.deleteMany()
  await prisma.user.updateMany({ data: { referrerId: null } })
  await prisma.user.deleteMany()
}

export async function makeUser(input: { username: string; spend?: number; referrerId?: string | null; role?: string }) {
  return prisma.user.create({
    data: {
      username: input.username,
      nickname: input.username,
      inviteCode: randomBytes(5).toString('hex').toUpperCase(),
      paidSpendFen: input.spend ?? 0,
      referrerId: input.referrerId ?? null,
      role: input.role ?? 'USER',
    },
  })
}

export async function makeSku(priceFen = 10_000, stock = 20) {
  await prisma.category.create({ data: { id: 'c1', zone: 'brand', name: '包', sort: 1 } })
  await prisma.product.create({
    data: {
      id: 'p1',
      categoryId: 'c1',
      zone: 'brand',
      name: '测试包',
      coverImage: '/products/placeholder.svg',
      status: 'ON',
      skus: { create: [{ id: 's1', name: '墨黑', priceFen, stock, status: 'ON' }] },
    },
  })
}

export async function placeOrder(userId: string, quantity = 1) {
  return createOrder({ userId, items: [{ skuId: 's1', quantity }], address })
}

export async function payOrder(order: { id: string; orderNo: string; payFen: number }) {
  await prisma.payment.create({
    data: {
      orderId: order.id,
      provider: 'mock',
      channel: 'native',
      outTradeNo: order.orderNo,
      amountFen: order.payFen,
      status: 'CREATED',
    },
  })
  const signed = await buildMockPayNotify({ outTradeNo: order.orderNo, amountFen: order.payFen })
  const result = await handlePaymentNotify('mock', signed.headers, signed.raw)
  return { signed, result }
}

export async function finishOrder(orderId: string, buyerId: string) {
  await shipOrder(orderId, 'staff', 'SFTEST1001')
  await completeOrder(orderId, { id: buyerId, role: 'USER' })
}
