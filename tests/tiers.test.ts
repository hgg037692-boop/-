import { describe, expect, it } from 'vitest'
import {
  BASE_COMMISSION_BPS,
  TIERS,
  bpsToPercent,
  discountLabel,
  tierForSpend,
  tierProgress,
} from '../src/domain/commerce'

describe('会员等级', () => {
  it('按累计实付划分四档门槛', () => {
    expect(tierForSpend(0).id).toBe('NORMAL')
    expect(tierForSpend(999_999).name).toBe('普通')
    expect(tierForSpend(1_000_000)).toMatchObject({ id: 'GOLD', discountBps: 9800, bonusBps: 100 })
    expect(tierForSpend(2_999_999).id).toBe('GOLD')
    expect(tierForSpend(3_000_000)).toMatchObject({ id: 'PLATINUM', discountBps: 9500, bonusBps: 120 })
    expect(tierForSpend(9_999_999).id).toBe('PLATINUM')
    expect(tierForSpend(10_000_000)).toMatchObject({ id: 'SUPREME', discountBps: 9000, bonusBps: 200 })
    expect(tierForSpend(50_000_000).id).toBe('SUPREME')
  })

  it('展示折扣与佣金加成', () => {
    expect(discountLabel(10000)).toBe('无折扣')
    expect(discountLabel(9800)).toBe('9.8折')
    expect(discountLabel(9500)).toBe('9.5折')
    expect(discountLabel(9000)).toBe('9折')
    expect(bpsToPercent(BASE_COMMISSION_BPS)).toBe('5%')
    expect(bpsToPercent(100)).toBe('1%')
    expect(bpsToPercent(120)).toBe('1.2%')
    expect(bpsToPercent(200)).toBe('2%')
    expect(TIERS.map((tier) => tier.minSpendFen)).toEqual([0, 1_000_000, 3_000_000, 10_000_000])
  })

  it('计算距离下一等级的进度', () => {
    const gold = tierProgress(2_000_000)
    expect(gold.tier.id).toBe('GOLD')
    expect(gold.next?.id).toBe('PLATINUM')
    expect(gold.remainFen).toBe(1_000_000)
    expect(gold.ratio).toBeCloseTo(0.5)
    expect(tierProgress(10_000_000).next).toBeNull()
  })
})
