import { beforeEach, describe, expect, it } from 'vitest'
import { applyDiscount, quoteAmount } from '../src/domain/commerce'
import { makeSku, makeUser, placeOrder, resetDb } from './helpers'

describe('结算折扣', () => {
  it('按万分比四舍五入到分', () => {
    expect(applyDiscount(10_000, 10000)).toBe(10_000)
    expect(applyDiscount(10_000, 9800)).toBe(9800)
    expect(applyDiscount(10_000, 9500)).toBe(9500)
    expect(applyDiscount(10_000, 9000)).toBe(9000)
    expect(applyDiscount(199, 9800)).toBe(195)
    expect(quoteAmount(10_000, 0).discountFen).toBe(0)
    expect(quoteAmount(10_000, 1_000_000)).toMatchObject({ payFen: 9800, discountFen: 200, tier: { id: 'GOLD' } })
  })

  beforeEach(resetDb)

  it('下单时按买家累计实付自动打折', async () => {
    await makeSku(10_000, 10)
    const normal = await makeUser({ username: 'normal', spend: 999_999 })
    const gold = await makeUser({ username: 'gold', spend: 1_000_000 })
    const platinum = await makeUser({ username: 'platinum', spend: 3_000_000 })
    const supreme = await makeUser({ username: 'supreme', spend: 10_000_000 })

    const normalOrder = await placeOrder(normal.id)
    const goldOrder = await placeOrder(gold.id)
    const platinumOrder = await placeOrder(platinum.id)
    const supremeOrder = await placeOrder(supreme.id)

    expect(normalOrder.payFen).toBe(10_000)
    expect(normalOrder.tierId).toBe('NORMAL')
    expect(goldOrder.payFen).toBe(9800)
    expect(goldOrder.discountFen).toBe(200)
    expect(platinumOrder.payFen).toBe(9500)
    expect(supremeOrder.payFen).toBe(9000)
  })
})
