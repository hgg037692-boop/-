import { prisma } from './db'
import { zoneById } from '@/domain/commerce'

const productInclude = {
  skus: { orderBy: { priceFen: 'asc' as const } },
  category: true,
}

export async function listCategories(zone?: string) {
  return prisma.category.findMany({
    where: zone ? { zone } : undefined,
    orderBy: [{ sort: 'asc' }, { name: 'asc' }],
  })
}

export async function listProducts(filter: { zone?: string; categoryId?: string; q?: string; take?: number; featured?: boolean }) {
  return prisma.product.findMany({
    where: {
      status: 'ON',
      zone: filter.zone,
      categoryId: filter.categoryId,
      name: filter.q ? { contains: filter.q } : undefined,
      sort: filter.featured ? { lte: 4 } : undefined,
    },
    include: productInclude,
    orderBy: [{ sort: 'asc' }, { id: 'asc' }],
    take: filter.take,
  })
}

export async function getProduct(id: string) {
  return prisma.product.findUnique({ where: { id }, include: productInclude })
}

export async function getCart(userId: string) {
  return prisma.cartItem.findMany({
    where: { userId },
    include: { sku: { include: { product: true } } },
    orderBy: { createdAt: 'asc' },
  })
}

export async function listOrders(userId: string) {
  return prisma.order.findMany({
    where: { userId },
    include: { items: true },
    orderBy: { createdAt: 'desc' },
    take: 50,
  })
}

export async function getOrder(id: string) {
  return prisma.order.findUnique({
    where: { id },
    include: { items: true, payments: true, commissions: true, refunds: true },
  })
}

export async function defaultAddress(userId: string) {
  return prisma.address.findFirst({ where: { userId, isDefault: true } })
}

export function assertZone(zone: string) {
  const found = zoneById(zone)
  return found
}

export async function adminStats() {
  const [users, products, pendingPay, paid, shipped, completed, refunded, pendingWithdrawals, pendingCommissions] =
    await Promise.all([
      prisma.user.count(),
      prisma.product.count({ where: { status: 'ON' } }),
      prisma.order.count({ where: { status: 'PENDING' } }),
      prisma.order.count({ where: { status: 'PAID' } }),
      prisma.order.count({ where: { status: 'SHIPPED' } }),
      prisma.order.count({ where: { status: 'COMPLETED' } }),
      prisma.order.count({ where: { status: 'REFUNDED' } }),
      prisma.withdrawal.count({ where: { status: 'PENDING' } }),
      prisma.commission.count({ where: { status: 'PENDING' } }),
    ])
  const gmv = await prisma.order.aggregate({
    where: { status: { in: ['PAID', 'SHIPPED', 'COMPLETED'] } },
    _sum: { payFen: true },
  })
  const recent = await prisma.order.findMany({
    include: { user: { select: { nickname: true } }, items: true },
    orderBy: { createdAt: 'desc' },
    take: 8,
  })
  return {
    users,
    products,
    pendingPay,
    paid,
    shipped,
    completed,
    refunded,
    pendingWithdrawals,
    pendingCommissions,
    gmvFen: gmv._sum.payFen ?? 0,
    recent,
  }
}
