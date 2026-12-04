import { beforeEach, describe, expect, it } from 'vitest'
import { prisma } from '../src/server/db'
import { settleDueCommissions } from '../src/server/orders'
import { requestRefund } from '../src/server/payments'
import { finishOrder, makeSku, makeUser, payOrder, placeOrder, resetDb } from './helpers'

describe('退款冲正佣金', () => {
  beforeEach(resetDb)

  it('退款扣回累计消费、回补库存，并冲正未结算佣金', async () => {
    await makeSku(10_000, 8)
    const direct = await makeUser({ username: 'ref', spend: 3_000_000 })
    const buyer = await makeUser({ username: 'shopper', referrerId: direct.id })
    const order = await placeOrder(buyer.id, 2)
    expect(order.payFen).toBe(20_000)
    await payOrder(order)
    await finishOrder(order.id, buyer.id)

    const before = await prisma.sku.findUniqueOrThrow({ where: { id: 's1' } })
    expect(before.stock).toBe(6)
    const accrued = await prisma.commission.findFirstOrThrow()
    expect(accrued.amountFen).toBe(Math.round((20_000 * 620) / 10000))
    expect(accrued.status).toBe('PENDING')

    await requestRefund(order.id, 'admin', '七天无理由', 'http://localhost:3000')

    const refunded = await prisma.order.findUniqueOrThrow({ where: { id: order.id } })
    const buyerFresh = await prisma.user.findUniqueOrThrow({ where: { id: buyer.id } })
    const commission = await prisma.commission.findFirstOrThrow()
    const sku = await prisma.sku.findUniqueOrThrow({ where: { id: 's1' } })
    expect(refunded.status).toBe('REFUNDED')
    expect(buyerFresh.paidSpendFen).toBe(0)
    expect(commission.status).toBe('REVERSED')
    expect(sku.stock).toBe(8)
    expect(await prisma.auditLog.count({ where: { action: 'COMMISSION_REVERSE' } })).toBe(1)
    await expect(requestRefund(order.id, 'admin', '再退一次', 'http://localhost:3000')).rejects.toThrow(/不可退款/)
  })

  it('已结算佣金在退款后同样冲正，不能再提现', async () => {
    await makeSku(10_000, 4)
    const direct = await makeUser({ username: 'ref2' })
    const buyer = await makeUser({ username: 'shopper2', referrerId: direct.id })
    const order = await placeOrder(buyer.id)
    await payOrder(order)
    await finishOrder(order.id, buyer.id)
    expect(await settleDueCommissions(new Date(Date.now() + 8 * 86_400_000))).toBe(1)

    await requestRefund(order.id, 'admin', '质量问题', 'http://localhost:3000')
    const commission = await prisma.commission.findFirstOrThrow()
    expect(commission.status).toBe('REVERSED')
    expect(commission.reversedAt).toBeTruthy()
    const { requestWithdrawal } = await import('../src/server/withdrawals')
    await expect(
      requestWithdrawal({ userId: direct.id, amountFen: 100, accountName: '林晓', accountNo: '88880001' }),
    ).rejects.toThrow(/余额不足/)
  })
})
