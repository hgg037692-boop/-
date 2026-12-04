export type AppConfig = {
  nodeEnv: string
  databaseUrl: string
  sessionSecret: string
  sessionTtlDays: number
  cookieSecure: boolean
  trustProxy: boolean
  paymentProvider: 'mock' | 'wechat'
  paymentMockSecret: string
  wechatOauthMock: boolean
  wechatAppId: string
  wechatAppSecret: string
  wechatMchId: string
  wechatMchSerial: string
  wechatPrivateKey: string
  wechatApiV3Key: string
  wechatPlatformCert: string
  alipayEnabled: boolean
  alipayAppId: string
  alipayPrivateKey: string
  alipayPublicKey: string
  alipayGateway: string
  refundWindowDays: number
  logLevel: string
}

let cached: AppConfig | null = null

function unescapePem(value: string | undefined): string {
  return (value ?? '').replace(/\\n/g, '\n').trim()
}

export function getConfig(): AppConfig {
  if (cached) return cached
  const nodeEnv = process.env.NODE_ENV || 'development'
  const cookieFlag = process.env.COOKIE_SECURE
  cached = {
    nodeEnv,
    databaseUrl: process.env.DATABASE_URL || 'file:./dev.db',
    sessionSecret: process.env.SESSION_SECRET || 'dev-only-session-secret-change-me-32',
    sessionTtlDays: clampInt(process.env.SESSION_TTL_DAYS, 14, 1, 90),
    cookieSecure: cookieFlag === 'true' || (cookieFlag !== 'false' && nodeEnv === 'production'),
    trustProxy: process.env.TRUST_PROXY !== 'false',
    paymentProvider: process.env.PAYMENT_PROVIDER === 'wechat' ? 'wechat' : 'mock',
    paymentMockSecret: process.env.PAYMENT_MOCK_SECRET || 'dev-mock-pay-secret',
    wechatOauthMock:
      process.env.WECHAT_OAUTH_MOCK === 'true' ||
      (process.env.WECHAT_OAUTH_MOCK !== 'false' && !process.env.WECHAT_APP_ID),
    wechatAppId: process.env.WECHAT_APP_ID || '',
    wechatAppSecret: process.env.WECHAT_APP_SECRET || '',
    wechatMchId: process.env.WECHAT_MCH_ID || '',
    wechatMchSerial: process.env.WECHAT_MCH_SERIAL || '',
    wechatPrivateKey: unescapePem(process.env.WECHAT_PRIVATE_KEY),
    wechatApiV3Key: process.env.WECHAT_API_V3_KEY || '',
    wechatPlatformCert: unescapePem(process.env.WECHAT_PLATFORM_CERT),
    alipayEnabled: process.env.ALIPAY_ENABLED === 'true',
    alipayAppId: process.env.ALIPAY_APP_ID || '',
    alipayPrivateKey: unescapePem(process.env.ALIPAY_PRIVATE_KEY),
    alipayPublicKey: unescapePem(process.env.ALIPAY_PUBLIC_KEY),
    alipayGateway: process.env.ALIPAY_GATEWAY || 'https://openapi.alipay.com/gateway.do',
    refundWindowDays: clampInt(process.env.REFUND_WINDOW_DAYS, 7, 0, 90),
    logLevel: process.env.LOG_LEVEL || 'info',
  }
  return cached
}

export function resetConfigCache(): void {
  cached = null
}

export function assertProductionConfig(): AppConfig {
  const config = getConfig()
  if (config.nodeEnv === 'production' && process.env.NEXT_PHASE !== 'phase-production-build') {
    if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) {
      throw new Error('生产环境必须设置至少 32 位的 SESSION_SECRET')
    }
    if (!process.env.DATABASE_URL) {
      throw new Error('生产环境必须设置 DATABASE_URL')
    }
  }
  return config
}

function clampInt(raw: string | undefined, fallback: number, min: number, max: number): number {
  const value = Number(raw)
  if (!Number.isFinite(value)) return fallback
  return Math.min(max, Math.max(min, Math.trunc(value)))
}
