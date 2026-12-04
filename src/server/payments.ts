import { createDecipheriv, createHmac, createSign, createVerify, randomBytes, timingSafeEqual } from 'node:crypto'
import { prisma } from './db'
import { AppError } from './errors'
import { getConfig } from './config'
import { log } from './logger'
import { applySuccessfulPayment, finalizeRefund } from './orders'
import { recordAudit } from './audit'

export type PayChannel = 'jsapi' | 'h5' | 'native' | 'alipay'

export type VerifiedEvent =
  | {
      kind: 'pay'
      notifyId: string
      outTradeNo: string
      transactionId: string
      amountFen: number
      tradeState: string
    }
  | {
      kind: 'refund'
      notifyId: string
      outTradeNo: string
      outRefundNo: string
      amountFen: number
      refundStatus: string
      providerRefundId?: string
    }

const HEADER_SKEW_SEC = 300

export function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a)
  const right = Buffer.from(b)
  if (left.length !== right.length) return false
  return timingSafeEqual(left, right)
}

export function signMock(secret: string, timestamp: string, nonce: string, body: string): string {
  const message = `${timestamp}\n${nonce}\n${body}\n`
  return createHmac('sha256', secret).update(message).digest('base64')
}

export function verifyMockSignature(secret: string, timestamp: string, nonce: string, body: string, signature: string, nowSec = Math.floor(Date.now() / 1000)): boolean {
  const ts = Number(timestamp)
  if (!Number.isFinite(ts) || Math.abs(nowSec - ts) > HEADER_SKEW_SEC) return false
  if (!nonce || !signature) return false
  return safeEqual(signMock(secret, timestamp, nonce, body), signature)
}

export function buildWechatAuthorization(input: {
  mchId: string
  serial: string
  privateKeyPem: string
  method: string
  path: string
  body: string
  timestamp?: string
  nonce?: string
}): { authorization: string; timestamp: string; nonce: string } {
  const timestamp = input.timestamp ?? Math.floor(Date.now() / 1000).toString()
  const nonce = input.nonce ?? randomBytes(16).toString('hex')
  const message = `${input.method}\n${input.path}\n${timestamp}\n${nonce}\n${input.body}\n`
  const signature = createSign('RSA-SHA256').update(message).sign(input.privateKeyPem, 'base64')
  const token = `mchid="${input.mchId}",nonce_str="${nonce}",timestamp="${timestamp}",serial_no="${input.serial}",signature="${signature}"`
  return { authorization: `WECHATPAY2-SHA256-RSA2048 ${token}`, timestamp, nonce }
}

export function verifyWechatSignature(input: {
  publicKeyPem: string
  timestamp: string
  nonce: string
  body: string
  signature: string
  nowSec?: number
}): boolean {
  const ts = Number(input.timestamp)
  const now = input.nowSec ?? Math.floor(Date.now() / 1000)
  if (!Number.isFinite(ts) || Math.abs(now - ts) > HEADER_SKEW_SEC) return false
  if (!input.publicKeyPem || !input.signature) return false
  const message = `${input.timestamp}\n${input.nonce}\n${input.body}\n`
  try {
    return createVerify('RSA-SHA256').update(message).verify(input.publicKeyPem, input.signature, 'base64')
  } catch {
    return false
  }
}

export function decryptWechatResource(
  apiV3Key: string,
  resource: { algorithm?: string; ciphertext?: string; nonce?: string; associated_data?: string },
): Record<string, unknown> {
  if (resource.algorithm !== 'AEAD_AES_256_GCM') throw new AppError(400, '不支持的微信支付加密算法')
  const key = Buffer.from(apiV3Key, 'utf8')
  if (key.length !== 32) throw new AppError(500, '微信支付 APIv3 密钥必须是 32 字节')
  if (!resource.ciphertext || !resource.nonce) throw new AppError(400, '微信支付通知缺少密文')
  const buffer = Buffer.from(resource.ciphertext, 'base64')
  if (buffer.length <= 16) throw new AppError(400, '微信支付密文无效')
  const data = buffer.subarray(0, buffer.length - 16)
  const authTag = buffer.subarray(buffer.length - 16)
  const iv = Buffer.from(resource.nonce, 'utf8')
  try {
    const decipher = createDecipheriv('aes-256-gcm', key, iv)
    if (resource.associated_data) decipher.setAAD(Buffer.from(resource.associated_data, 'utf8'))
    decipher.setAuthTag(authTag)
    const plain = Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8')
    return JSON.parse(plain) as Record<string, unknown>
  } catch {
    throw new AppError(400, '微信支付通知解密失败')
  }
}

export function verifyAndDecryptWechatNotify(
  headers: Record<string, string>,
  rawBody: string,
  keys: { platformCertPem: string; apiV3Key: string },
): { notifyId: string; eventType: string; data: Record<string, unknown> } {
  const timestamp = header(headers, 'wechatpay-timestamp')
  const nonce = header(headers, 'wechatpay-nonce')
  const signature = header(headers, 'wechatpay-signature')
  if (!timestamp || !nonce || !signature) throw new AppError(401, '微信支付回调缺少签名头')
  const ok = verifyWechatSignature({
    publicKeyPem: keys.platformCertPem,
    timestamp,
    nonce,
    body: rawBody,
    signature,
  })
  if (!ok) throw new AppError(401, '微信支付回调验签失败')
  let payload: {
    id?: string
    event_type?: string
    resource?: { algorithm?: string; ciphertext?: string; nonce?: string; associated_data?: string }
  }
  try {
    payload = JSON.parse(rawBody) as typeof payload
  } catch {
    throw new AppError(400, '微信支付通知不是合法 JSON')
  }
  if (!payload.id || !payload.resource) throw new AppError(400, '微信支付通知格式不正确')
  const data = decryptWechatResource(keys.apiV3Key, payload.resource)
  return { notifyId: payload.id, eventType: payload.event_type || '', data }
}

function header(headers: Record<string, string>, name: string): string {
  return headers[name] || headers[name.toLowerCase()] || ''
}

function normalizeHeaders(headers: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [key, value] of Object.entries(headers)) out[key.toLowerCase()] = value
  return out
}

function parseMockNotify(headers: Record<string, string>, rawBody: string): VerifiedEvent {
  const config = getConfig()
  const normalized = normalizeHeaders(headers)
  const ok = verifyMockSignature(
    config.paymentMockSecret,
    normalized['x-zt-timestamp'] || '',
    normalized['x-zt-nonce'] || '',
    rawBody,
    normalized['x-zt-signature'] || '',
  )
  if (!ok) throw new AppError(401, '模拟支付验签失败')
  let data: Record<string, unknown>
  try {
    data = JSON.parse(rawBody) as Record<string, unknown>
  } catch {
    throw new AppError(400, '模拟支付通知不是合法 JSON')
  }
  if (data.event_type === 'REFUND.SUCCESS') {
    const amount = data.amount as { refund?: number } | undefined
    return {
      kind: 'refund',
      notifyId: String(data.id || ''),
      outTradeNo: String(data.out_trade_no || ''),
      outRefundNo: String(data.out_refund_no || ''),
      amountFen: Number(amount?.refund ?? data.amount_fen ?? 0),
      refundStatus: 'SUCCESS',
      providerRefundId: data.refund_id ? String(data.refund_id) : undefined,
    }
  }
  const amount = data.amount as { total?: number } | undefined
  return {
    kind: 'pay',
    notifyId: String(data.id || ''),
    outTradeNo: String(data.out_trade_no || ''),
    transactionId: String(data.transaction_id || ''),
    amountFen: Number(amount?.total ?? 0),
    tradeState: String(data.trade_state || ''),
  }
}

function parseWechatNotify(headers: Record<string, string>, rawBody: string): VerifiedEvent {
  const config = getConfig()
  if (!config.wechatPlatformCert || !config.wechatApiV3Key) {
    throw new AppError(500, '微信支付平台证书或 APIv3 密钥未配置')
  }
  const verified = verifyAndDecryptWechatNotify(normalizeHeaders(headers), rawBody, {
    platformCertPem: config.wechatPlatformCert,
    apiV3Key: config.wechatApiV3Key,
  })
  const data = verified.data
  if (verified.eventType.startsWith('REFUND')) {
    const amount = data.amount as { refund?: number } | undefined
    return {
      kind: 'refund',
      notifyId: verified.notifyId,
      outTradeNo: String(data.out_trade_no || ''),
      outRefundNo: String(data.out_refund_no || ''),
      amountFen: Number(amount?.refund ?? 0),
      refundStatus: String(data.refund_status || ''),
      providerRefundId: data.refund_id ? String(data.refund_id) : undefined,
    }
  }
  const amount = data.amount as { total?: number } | undefined
  return {
    kind: 'pay',
    notifyId: verified.notifyId,
    outTradeNo: String(data.out_trade_no || ''),
    transactionId: String(data.transaction_id || ''),
    amountFen: Number(amount?.total ?? 0),
    tradeState: String(data.trade_state || ''),
  }
}

export function signAlipayParams(params: Record<string, string>, privateKeyPem: string): string {
  const content = Object.keys(params)
    .filter((key) => key !== 'sign' && key !== 'sign_type' && params[key] !== undefined && params[key] !== '')
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join('&')
  return createSign('RSA-SHA256').update(content, 'utf8').sign(privateKeyPem, 'base64')
}

export function verifyAlipayParams(params: Record<string, string>, publicKeyPem: string): boolean {
  const sign = params.sign
  if (!sign || !publicKeyPem) return false
  const content = Object.keys(params)
    .filter((key) => key !== 'sign' && key !== 'sign_type' && params[key] !== undefined && params[key] !== '')
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join('&')
  try {
    return createVerify('RSA-SHA256').update(content, 'utf8').verify(publicKeyPem, sign, 'base64')
  } catch {
    return false
  }
}

function parseAlipayNotify(rawBody: string): VerifiedEvent {
  const config = getConfig()
  if (!config.alipayEnabled || !config.alipayPublicKey) throw new AppError(500, '支付宝未配置')
  const params = Object.fromEntries(new URLSearchParams(rawBody)) as Record<string, string>
  if (!verifyAlipayParams(params, config.alipayPublicKey)) throw new AppError(401, '支付宝回调验签失败')
  const notifyId = params.notify_id || `${params.out_trade_no}:${params.trade_status || params.refund_fee || ''}`
  if (params.refund_fee || params.gmt_refund) {
    return {
      kind: 'refund',
      notifyId,
      outTradeNo: params.out_trade_no || '',
      outRefundNo: params.out_biz_no || params.out_request_no || '',
      amountFen: Math.round(Number(params.refund_fee || '0') * 100),
      refundStatus: params.trade_status === 'TRADE_CLOSED' || params.gmt_refund ? 'SUCCESS' : 'UNKNOWN',
    }
  }
  return {
    kind: 'pay',
    notifyId,
    outTradeNo: params.out_trade_no || '',
    transactionId: params.trade_no || '',
    amountFen: Math.round(Number(params.total_amount || '0') * 100),
    tradeState: params.trade_status === 'TRADE_SUCCESS' || params.trade_status === 'TRADE_FINISHED' ? 'SUCCESS' : params.trade_status || '',
  }
}

function verifyNotify(provider: string, headers: Record<string, string>, rawBody: string): VerifiedEvent {
  if (provider === 'mock') return parseMockNotify(headers, rawBody)
  if (provider === 'wechat') return parseWechatNotify(headers, rawBody)
  if (provider === 'alipay') return parseAlipayNotify(rawBody)
  throw new AppError(404, '未知支付渠道')
}

export function notifyAck(provider: string, ok: boolean, message?: string): { status: number; body: string; contentType: string } {
  if (provider === 'alipay') {
    return { status: ok ? 200 : 400, body: ok ? 'success' : 'failure', contentType: 'text/plain; charset=utf-8' }
  }
  const payload = { code: ok ? 'SUCCESS' : 'FAIL', message: message ?? (ok ? '成功' : '失败') }
  return {
    status: ok ? 200 : 401,
    body: JSON.stringify(payload),
    contentType: 'application/json; charset=utf-8',
  }
}

export async function handlePaymentNotify(provider: string, headers: Record<string, string>, rawBody: string) {
  const event = verifyNotify(provider, headers, rawBody)
  if (!event.notifyId || !event.outTradeNo) throw new AppError(400, '通知缺少单号')

  if (event.kind === 'pay') {
    if (event.tradeState !== 'SUCCESS') {
      log('info', 'pay_notify_ignored', { provider, tradeState: event.tradeState, notifyId: event.notifyId })
      return { alreadyProcessed: true, ack: notifyAck(provider, true, '已忽略') }
    }
    const result = await applySuccessfulPayment({
      provider,
      notifyId: event.notifyId,
      outTradeNo: event.outTradeNo,
      transactionId: event.transactionId,
      amountFen: event.amountFen,
      rawBody,
    })
    return { ...result, ack: notifyAck(provider, true) }
  }

  if (event.refundStatus !== 'SUCCESS') {
    return { alreadyProcessed: true, ack: notifyAck(provider, true, '已忽略') }
  }
  const payment = await prisma.payment.findUnique({ where: { outTradeNo: event.outTradeNo } })
  if (!payment) throw new AppError(404, '支付单不存在')
  const duplicate = await prisma.paymentNotify.findUnique({ where: { notifyId: event.notifyId } })
  if (duplicate) return { alreadyProcessed: true, ack: notifyAck(provider, true) }
  await finalizeRefund({
    orderId: payment.orderId,
    reason: '支付渠道退款通知',
    outRefundNo: event.outRefundNo || `RF${payment.outTradeNo}`,
    providerRefundId: event.providerRefundId,
    paymentId: payment.id,
  })
  await prisma.paymentNotify.create({
    data: {
      notifyId: event.notifyId,
      paymentId: payment.id,
      provider,
      verified: true,
      rawBody: rawBody.slice(0, 8000),
    },
  }).catch(() => undefined)
  return { alreadyProcessed: false, ack: notifyAck(provider, true) }
}

async function wechatCreate(input: {
  outTradeNo: string
  amountFen: number
  description: string
  channel: PayChannel
  notifyUrl: string
  payerOpenId?: string | null
  clientIp?: string
}): Promise<Record<string, string>> {
  const config = getConfig()
  if (!config.wechatMchId || !config.wechatPrivateKey || !config.wechatMchSerial || !config.wechatAppId) {
    throw new AppError(500, '微信支付商户参数未配置')
  }
  const path =
    input.channel === 'jsapi'
      ? '/v3/pay/transactions/jsapi'
      : input.channel === 'native'
        ? '/v3/pay/transactions/native'
        : '/v3/pay/transactions/h5'
  if (input.channel === 'jsapi' && !input.payerOpenId) {
    throw new AppError(400, '请先使用微信登录，再在微信内支付')
  }
  const payload: Record<string, unknown> = {
    appid: config.wechatAppId,
    mchid: config.wechatMchId,
    description: input.description.slice(0, 40),
    out_trade_no: input.outTradeNo,
    notify_url: input.notifyUrl,
    amount: { total: input.amountFen, currency: 'CNY' },
  }
  if (input.channel === 'jsapi') payload.payer = { openid: input.payerOpenId }
  if (input.channel === 'h5') {
    payload.scene_info = {
      payer_client_ip: input.clientIp || '127.0.0.1',
      h5_info: { type: 'Wap' },
    }
  }
  const body = JSON.stringify(payload)
  const auth = buildWechatAuthorization({
    mchId: config.wechatMchId,
    serial: config.wechatMchSerial,
    privateKeyPem: config.wechatPrivateKey,
    method: 'POST',
    path,
    body,
  })
  const response = await fetch(`https://api.mch.weixin.qq.com${path}`, {
    method: 'POST',
    headers: {
      Authorization: auth.authorization,
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'User-Agent': 'zhantuan-qumai',
    },
    body,
  })
  const text = await response.text()
  if (!response.ok) {
    log('error', 'wechat_pay_create_failed', { status: response.status, body: text.slice(0, 500) })
    throw new AppError(502, '微信支付下单失败')
  }
  const data = JSON.parse(text) as { prepay_id?: string; h5_url?: string; code_url?: string }
  if (input.channel === 'native') return { code_url: data.code_url || '' }
  if (input.channel === 'h5') return { h5_url: data.h5_url || '' }
  const prepayId = data.prepay_id || ''
  const timeStamp = Math.floor(Date.now() / 1000).toString()
  const nonceStr = randomBytes(16).toString('hex')
  const pack = `prepay_id=${prepayId}`
  const message = `${config.wechatAppId}\n${timeStamp}\n${nonceStr}\n${pack}\n`
  const paySign = createSign('RSA-SHA256').update(message).sign(config.wechatPrivateKey, 'base64')
  return {
    appId: config.wechatAppId,
    timeStamp,
    nonceStr,
    package: pack,
    signType: 'RSA',
    paySign,
  }
}

async function wechatRefund(input: {
  outTradeNo: string
  outRefundNo: string
  amountFen: number
  reason: string
  notifyUrl: string
}): Promise<{ status: 'SUCCESS' | 'PROCESSING' | 'FAILED'; providerRefundId?: string }> {
  const config = getConfig()
  if (!config.wechatMchId || !config.wechatPrivateKey || !config.wechatMchSerial) {
    throw new AppError(500, '微信支付商户参数未配置')
  }
  const path = '/v3/refund/domestic/refunds'
  const body = JSON.stringify({
    out_trade_no: input.outTradeNo,
    out_refund_no: input.outRefundNo,
    reason: input.reason.slice(0, 80),
    notify_url: input.notifyUrl,
    amount: { refund: input.amountFen, total: input.amountFen, currency: 'CNY' },
  })
  const auth = buildWechatAuthorization({
    mchId: config.wechatMchId,
    serial: config.wechatMchSerial,
    privateKeyPem: config.wechatPrivateKey,
    method: 'POST',
    path,
    body,
  })
  const response = await fetch(`https://api.mch.weixin.qq.com${path}`, {
    method: 'POST',
    headers: {
      Authorization: auth.authorization,
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body,
  })
  const text = await response.text()
  if (!response.ok) {
    log('error', 'wechat_refund_failed', { status: response.status, body: text.slice(0, 500) })
    return { status: 'FAILED' }
  }
  const data = JSON.parse(text) as { status?: string; refund_id?: string }
  if (data.status === 'SUCCESS') return { status: 'SUCCESS', providerRefundId: data.refund_id }
  if (data.status === 'PROCESSING') return { status: 'PROCESSING', providerRefundId: data.refund_id }
  return { status: 'FAILED', providerRefundId: data.refund_id }
}

function alipayPagePay(input: {
  outTradeNo: string
  amountFen: number
  description: string
  notifyUrl: string
  returnUrl: string
}): Record<string, string> {
  const config = getConfig()
  if (!config.alipayEnabled || !config.alipayAppId || !config.alipayPrivateKey) {
    throw new AppError(400, '支付宝未开启')
  }
  const params: Record<string, string> = {
    app_id: config.alipayAppId,
    method: 'alipay.trade.wap.pay',
    format: 'JSON',
    charset: 'utf-8',
    sign_type: 'RSA2',
    timestamp: new Date().toISOString().slice(0, 19).replace('T', ' '),
    version: '1.0',
    notify_url: input.notifyUrl,
    return_url: input.returnUrl,
    biz_content: JSON.stringify({
      out_trade_no: input.outTradeNo,
      total_amount: (input.amountFen / 100).toFixed(2),
      subject: input.description.slice(0, 40),
      product_code: 'QUICK_WAP_WAY',
    }),
  }
  params.sign = signAlipayParams(params, config.alipayPrivateKey)
  const query = new URLSearchParams(params).toString()
  return { pay_url: `${config.alipayGateway}?${query}` }
}

export async function initiatePayment(input: {
  orderId: string
  userId: string
  channel: PayChannel
  origin: string
  clientIp?: string
}) {
  const order = await prisma.order.findUnique({
    where: { id: input.orderId },
    include: { user: true, items: true },
  })
  if (!order || order.userId !== input.userId) throw new AppError(404, '订单不存在')
  if (order.status !== 'PENDING') throw new AppError(400, '订单当前不可支付')

  const config = getConfig()
  const providerName = input.channel === 'alipay' ? 'alipay' : config.paymentProvider
  if (providerName === 'alipay' && !config.alipayEnabled) throw new AppError(400, '支付宝未开启')

  let payment = await prisma.payment.findFirst({
    where: { orderId: order.id, status: 'CREATED' },
  })
  if (payment) {
    if (payment.provider !== providerName || payment.channel !== input.channel) {
      payment = await prisma.payment.update({
        where: { id: payment.id },
        data: { provider: providerName, channel: input.channel },
      })
    }
  } else {
    payment = await prisma.payment.create({
      data: {
        orderId: order.id,
        provider: providerName,
        channel: input.channel,
        outTradeNo: order.orderNo,
        amountFen: order.payFen,
        status: 'CREATED',
      },
    })
  }

  const notifyUrl = `${input.origin}/api/pay/notify/${providerName}`
  const description = `战团趣买 ${order.orderNo}`
  let client: Record<string, string>
  if (providerName === 'mock') {
    client =
      input.channel === 'native'
        ? { code_url: `weixin://wxpay/bizpayurl?pr=mock${order.orderNo.slice(-8)}` }
        : input.channel === 'h5'
          ? { h5_url: `${input.origin}/pay/${order.id}` }
          : input.channel === 'alipay'
            ? { pay_url: `${input.origin}/pay/${order.id}` }
            : {
                appId: 'mock-appid',
                timeStamp: Math.floor(Date.now() / 1000).toString(),
                nonceStr: 'mock',
                package: 'prepay_id=mock',
                signType: 'RSA',
                paySign: 'mock',
              }
  } else if (providerName === 'wechat') {
    client = await wechatCreate({
      outTradeNo: payment.outTradeNo,
      amountFen: payment.amountFen,
      description,
      channel: input.channel,
      notifyUrl,
      payerOpenId: order.user.wechatOpenId,
      clientIp: input.clientIp,
    })
  } else {
    client = alipayPagePay({
      outTradeNo: payment.outTradeNo,
      amountFen: payment.amountFen,
      description,
      notifyUrl,
      returnUrl: `${input.origin}/pay/${order.id}`,
    })
  }

  return {
    paymentId: payment.id,
    provider: providerName,
    channel: input.channel,
    outTradeNo: payment.outTradeNo,
    amountFen: payment.amountFen,
    mock: providerName === 'mock',
    client,
  }
}

export async function buildMockPayNotify(input: {
  outTradeNo: string
  amountFen: number
  kind?: 'pay' | 'refund'
  outRefundNo?: string
  notifyId?: string
}) {
  const config = getConfig()
  const notifyId = input.notifyId ?? `mock_${randomBytes(8).toString('hex')}`
  const body =
    input.kind === 'refund'
      ? {
          id: notifyId,
          event_type: 'REFUND.SUCCESS',
          out_trade_no: input.outTradeNo,
          out_refund_no: input.outRefundNo,
          refund_id: `mock_rf_${notifyId}`,
          amount: { refund: input.amountFen },
        }
      : {
          id: notifyId,
          event_type: 'TRANSACTION.SUCCESS',
          out_trade_no: input.outTradeNo,
          transaction_id: `mocktx_${notifyId}`,
          trade_state: 'SUCCESS',
          amount: { total: input.amountFen, currency: 'CNY' },
        }
  const raw = JSON.stringify(body)
  const timestamp = Math.floor(Date.now() / 1000).toString()
  const nonce = randomBytes(8).toString('hex')
  const signature = signMock(config.paymentMockSecret, timestamp, nonce, raw)
  return {
    raw,
    headers: {
      'x-zt-timestamp': timestamp,
      'x-zt-nonce': nonce,
      'x-zt-signature': signature,
    },
  }
}

export async function mockCompletePayment(orderId: string, userId: string) {
  const config = getConfig()
  if (config.paymentProvider !== 'mock') throw new AppError(403, '当前不是模拟支付环境')
  const order = await prisma.order.findUnique({ where: { id: orderId }, include: { payments: true } })
  if (!order || order.userId !== userId) throw new AppError(404, '订单不存在')
  if (order.status !== 'PENDING') throw new AppError(400, '订单当前不可支付')
  const payment =
    order.payments.find((item) => item.status === 'CREATED' && item.provider === 'mock') ??
    (await prisma.payment.create({
      data: {
        orderId: order.id,
        provider: 'mock',
        channel: 'h5',
        outTradeNo: order.orderNo,
        amountFen: order.payFen,
        status: 'CREATED',
      },
    }))
  const signed = await buildMockPayNotify({ outTradeNo: payment.outTradeNo, amountFen: payment.amountFen })
  return handlePaymentNotify('mock', signed.headers, signed.raw)
}

export async function requestRefund(orderId: string, actorId: string, reason: string, origin: string) {
  const trimmed = reason.trim()
  if (trimmed.length < 2) throw new AppError(400, '请填写退款原因')
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { payments: true },
  })
  if (!order) throw new AppError(404, '订单不存在')
  if (!['PAID', 'SHIPPED', 'COMPLETED'].includes(order.status)) throw new AppError(400, '当前状态不可退款')
  const payment = order.payments.find((item) => item.status === 'SUCCESS')
  if (!payment) throw new AppError(400, '没有可退款的支付记录')

  const outRefundNo = `RF${order.orderNo}`.slice(0, 32)
  let providerResult: { status: 'SUCCESS' | 'PROCESSING' | 'FAILED'; providerRefundId?: string }
  if (payment.provider === 'mock') {
    providerResult = { status: 'SUCCESS', providerRefundId: `mock_refund_${outRefundNo}` }
  } else if (payment.provider === 'wechat') {
    providerResult = await wechatRefund({
      outTradeNo: payment.outTradeNo,
      outRefundNo,
      amountFen: order.payFen,
      reason: trimmed,
      notifyUrl: `${origin}/api/pay/notify/wechat`,
    })
  } else {
    throw new AppError(400, '该支付渠道的退款需在商户平台手工处理，或等待退款通知')
  }

  if (providerResult.status === 'FAILED') throw new AppError(502, '退款通道返回失败')
  if (providerResult.status === 'PROCESSING') {
    await prisma.order.updateMany({
      where: { id: order.id, status: { in: ['PAID', 'SHIPPED', 'COMPLETED'] } },
      data: { status: 'REFUNDING' },
    })
    await prisma.refund.create({
      data: {
        orderId: order.id,
        paymentId: payment.id,
        outRefundNo,
        amountFen: order.payFen,
        status: 'PROCESSING',
        reason: trimmed,
        providerRefundId: providerResult.providerRefundId,
      },
    })
    await recordAudit(prisma, {
      actorId,
      action: 'ORDER_REFUND_PENDING',
      targetType: 'Order',
      targetId: order.id,
      amountFen: order.payFen,
      detail: { outRefundNo },
    })
    return { pending: true }
  }

  await finalizeRefund({
    orderId: order.id,
    actorId,
    reason: trimmed,
    outRefundNo,
    providerRefundId: providerResult.providerRefundId,
    paymentId: payment.id,
  })
  return { pending: false }
}
