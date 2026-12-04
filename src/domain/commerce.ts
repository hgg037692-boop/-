/** 纯函数：会员等级、折扣、一级佣金。客户端与服务端共用，不依赖数据库。 */

export const BASE_COMMISSION_BPS = 500

export const TIERS = [
  { id: 'NORMAL', name: '普通', minSpendFen: 0, discountBps: 10000, bonusBps: 0 },
  { id: 'GOLD', name: '黄金卡', minSpendFen: 1_000_000, discountBps: 9800, bonusBps: 100 },
  { id: 'PLATINUM', name: '铂金卡', minSpendFen: 3_000_000, discountBps: 9500, bonusBps: 120 },
  { id: 'SUPREME', name: '至尊卡', minSpendFen: 10_000_000, discountBps: 9000, bonusBps: 200 },
] as const

export type TierId = (typeof TIERS)[number]['id']
export type Tier = (typeof TIERS)[number]

export const ZONES = [
  { id: 'collect', name: '商品采集区', desc: '产地直采，按季上新', hint: '茶米油干货' },
  { id: 'essential', name: '单项刚需区', desc: '高频消耗，一件就够', hint: '纸品日用' },
  { id: 'brand', name: '自营品牌区', desc: '战团箱包，自己的牌子', hint: '包袋' },
] as const

export type ZoneId = (typeof ZONES)[number]['id']

export const ORDER_STATUS_LABEL: Record<string, string> = {
  PENDING: '待付款',
  PAID: '待发货',
  SHIPPED: '待收货',
  COMPLETED: '已完成',
  CANCELLED: '已取消',
  REFUNDING: '退款中',
  REFUNDED: '已退款',
}

export const COMMISSION_STATUS_LABEL: Record<string, string> = {
  PENDING: '待结算',
  SETTLED: '已结算',
  REVERSED: '已冲正',
}

export const WITHDRAWAL_STATUS_LABEL: Record<string, string> = {
  PENDING: '待审核',
  APPROVED: '待打款',
  PAID: '已打款',
  REJECTED: '已驳回',
}

export const ROLE_LABEL: Record<string, string> = {
  USER: '会员',
  OPERATOR: '运营',
  FINANCE: '财务',
  ADMIN: '管理员',
}

export function tierForSpend(spendFen: number): Tier {
  let current: Tier = TIERS[0]
  for (const tier of TIERS) {
    if (spendFen >= tier.minSpendFen) current = tier
  }
  return current
}

export function nextTier(spendFen: number): Tier | null {
  const current = tierForSpend(spendFen)
  const index = TIERS.findIndex((tier) => tier.id === current.id)
  return TIERS[index + 1] ?? null
}

export function tierProgress(spendFen: number): {
  tier: Tier
  next: Tier | null
  ratio: number
  remainFen: number
} {
  const tier = tierForSpend(spendFen)
  const next = nextTier(spendFen)
  if (!next) return { tier, next: null, ratio: 1, remainFen: 0 }
  const span = next.minSpendFen - tier.minSpendFen
  const ratio = span <= 0 ? 1 : Math.min(1, Math.max(0, (spendFen - tier.minSpendFen) / span))
  return { tier, next, ratio, remainFen: Math.max(0, next.minSpendFen - spendFen) }
}

/** 实付 = 商品金额 × 折扣万分比，四舍五入到分。10000 表示不打折。 */
export function applyDiscount(goodsFen: number, discountBps: number): number {
  if (goodsFen <= 0) return 0
  return Math.round((goodsFen * discountBps) / 10000)
}

export function quoteAmount(goodsFen: number, spendFen: number): {
  tier: Tier
  goodsFen: number
  payFen: number
  discountFen: number
  discountBps: number
} {
  const tier = tierForSpend(spendFen)
  const payFen = applyDiscount(goodsFen, tier.discountBps)
  return {
    tier,
    goodsFen,
    payFen,
    discountFen: goodsFen - payFen,
    discountBps: tier.discountBps,
  }
}

/**
 * 一级佣金：实付金额 ×（5% + 推荐人当前等级加成）。
 * 只结算直接推荐人，调用方不得把上上级传进来。
 */
export function commissionAmount(payFen: number, referrerBonusBps: number): number {
  if (payFen <= 0) return 0
  const rate = BASE_COMMISSION_BPS + referrerBonusBps
  return Math.round((payFen * rate) / 10000)
}

export function discountLabel(bps: number): string {
  if (bps >= 10000) return '无折扣'
  const zhe = bps / 1000
  const text = Number.isInteger(zhe) ? String(zhe) : zhe.toFixed(1)
  return `${text}折`
}

export function bpsToPercent(bps: number): string {
  const value = bps / 100
  return Number.isInteger(value) ? `${value}%` : `${value.toFixed(1)}%`
}

export function formatYuan(fen: number): string {
  const sign = fen < 0 ? '-' : ''
  const abs = Math.abs(Math.trunc(fen))
  const yuan = Math.floor(abs / 100)
  const rem = abs % 100
  return `${sign}¥${yuan.toLocaleString('zh-CN')}.${rem.toString().padStart(2, '0')}`
}

export function yuanToFen(input: string): number | null {
  const text = input.trim()
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null
  const [yuan, frac = ''] = text.split('.')
  const fen = Number(yuan) * 100 + Number(frac.padEnd(2, '0'))
  if (!Number.isSafeInteger(fen) || fen <= 0 || fen > 100_000_000) return null
  return fen
}

export function zoneById(id: string) {
  return ZONES.find((zone) => zone.id === id) ?? null
}

export function formatDateTime(value: Date | string | null | undefined): string {
  if (!value) return '—'
  const date = typeof value === 'string' ? new Date(value) : value
  if (Number.isNaN(date.getTime())) return '—'
  const pad = (n: number) => n.toString().padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}
