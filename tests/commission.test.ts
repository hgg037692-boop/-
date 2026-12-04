import { beforeEach, describe, expect, it } from 'vitest'
import { commissionAmount } from '../src/domain/commerce'
import { prisma } from '../src/server/db'
import { settleDueCommissions } from '../src/server/orders'
import { requestWithdrawal, reviewWithdrawal } from '../src/server/withdrawals'
import { finishOrder, makeSku, makeUser, payOrder, placeOrder, resetDb } from './helpers'

describe('一级佣金', () => {
  it('佣金等于实付的 5% 加推荐人等级加成', () => {
    expect(commissionAmount(10_000, 0)).toBe(500)
    expect(commissionAmount(10_000, 100)).toBe(600)
    expect(commissionAmount(10_000, 120)).toBe(620)
    expect(commissionAmount(10_000, 200)).toBe(700)
    expect(commissionAmount(9800, 0)).toBe(490)
  })

  beforeEach(resetDb)

  it('直接推荐人在订单完成后入账，间推没有任何佣金', async () => {
    await makeSku(10_000, 10)
    const ancestor = await makeUser({ username: 'ancestor', spend: 10_000_000 })
    const direct = await makeUser({ username: 'direct', spend: 1_000_000, referrerId: ancestor.id })
    const buyer = await makeUser({ username: 'buyer', referrerId: direct.id })

    const order = await placeOrder(buyer.id)
    expect(order.payFen).toBe(10_000)
    await payOrder(order)
    expect(await prisma.commission.count()).toBe(0)

    await finishOrder(order.id, buyer.id)
    const rows = await prisma.commission.findMany()
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({
      beneficiaryId: direct.id,
      sourceUserId: buyer.id,
      baseRateBps: 500,
      bonusRateBps: 100,
      amountFen: 600,
      status: 'PENDING',
    })
    expect(await prisma.commission.count({ where: { beneficiaryId: ancestor.id } })).toBe(0)
  })

  it('佣金按折后实付计算，退款窗口内不会提前结算', async () => {
    await makeSku(10_000, 5)
    const direct = await makeUser({ username: 'direct2', spend: 0 })
    const buyer = await makeUser({ username: 'buyer2', spend: 1_000_000, referrerId: direct.id })
    const order = await placeOrder(buyer.id)
    expect(order.payFen).toBe(9800)
    await payOrder(order)
    await finishOrder(order.id, buyer.id)
    const row = await prisma.commission.findFirstOrThrow()
    expect(row.amountFen).toBe(490)
    expect(row.bonusRateBps).toBe(0)
    expect(await settleDueCommissions(new Date())).toBe(0)
    expect(await settleDueCommissions(new Date(Date.now() + 8 * 86_400_000))).toBe(1)
    expect((await prisma.commission.findFirstOrThrow()).status).toBe('SETTLED')
  })

  it('提现只占用已结算余额，审核通过不会自动打款', async () => {
    await makeSku(10_000, 5)
    const direct = await makeUser({ username: 'direct3' })
    const buyer = await makeUser({ username: 'buyer3', referrerId: direct.id })
    const order = await placeOrder(buyer.id)
    await payOrder(order)
    await finishOrder(order.id, buyer.id)
    await expect(
      requestWithdrawal({ userId: direct.id, amountFen: 100, accountName: '陈可', accountNo: '62220001' }),
    ).rejects.toThrow(/余额不足/)

    await settleDueCommissions(new Date(Date.now() + 8 * 86_400_000))
    const withdrawal = await requestWithdrawal({
      userId: direct.id,
      amountFen: 500,
      accountName: '陈可',
      accountNo: '62220001',
    })
    expect(withdrawal.status).toBe('PENDING')
    await expect(
      requestWithdrawal({ userId: direct.id, amountFen: 100, accountName: '陈可', accountNo: '62220001' }),
    ).rejects.toThrow(/余额不足/)

    const approved = await reviewWithdrawal({ id: withdrawal.id, actorId: 'admin', action: 'approve', note: '核对通过' })
    expect(approved.status).toBe('APPROVED')
    const paid = await reviewWithdrawal({ id: withdrawal.id, actorId: 'admin', action: 'pay', note: '已银行转账' })
    expect(paid.status).toBe('PAID')
    expect(paid.channel).toBe('MANUAL')
  })
})
