import { createCipheriv, createSign, generateKeyPairSync, randomBytes } from 'node:crypto'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { prisma } from '../src/server/db'
import { resetConfigCache } from '../src/server/config'
import { AppError } from '../src/server/errors'
import { buildMockPayNotify, handlePaymentNotify, signAlipayParams, signMock, verifyAlipayParams, verifyWechatSignature } from '../src/server/payments'
import { makeSku, makeUser, placeOrder, resetDb } from './helpers'

describe('支付回调', () => {
  beforeEach(resetDb)

  it('模拟支付验签通过后入账，重复通知不会重复加累计消费', async () => {
    await makeSku(10_000, 5)
    const buyer = await makeUser({ username: 'payer' })
    const order = await placeOrder(buyer.id)
    await prisma.payment.create({
      data: {
        orderId: order.id,
        provider: 'mock',
        channel: 'h5',
        outTradeNo: order.orderNo,
        amountFen: order.payFen,
        status: 'CREATED',
      },
    })
    const signed = await buildMockPayNotify({
      outTradeNo: order.orderNo,
      amountFen: order.payFen,
      notifyId: 'notify-once',
    })

    const first = await handlePaymentNotify('mock', signed.headers, signed.raw)
    const second = await handlePaymentNotify('mock', signed.headers, signed.raw)
    expect(first.alreadyProcessed).toBe(false)
    expect(second.alreadyProcessed).toBe(true)

    const again = await buildMockPayNotify({
      outTradeNo: order.orderNo,
      amountFen: order.payFen,
      notifyId: 'notify-other',
    })
    const third = await handlePaymentNotify('mock', again.headers, again.raw)
    expect(third.alreadyProcessed).toBe(true)

    const fresh = await prisma.user.findUniqueOrThrow({ where: { id: buyer.id } })
    const paid = await prisma.order.findUniqueOrThrow({ where: { id: order.id } })
    expect(fresh.paidSpendFen).toBe(order.payFen)
    expect(paid.status).toBe('PAID')
    expect(await prisma.payment.count({ where: { status: 'SUCCESS' } })).toBe(1)
    expect(await prisma.auditLog.count({ where: { action: 'ORDER_PAID' } })).toBe(1)
  })

  it('签名错误或金额不一致时不改变订单', async () => {
    await makeSku(8_000, 3)
    const buyer = await makeUser({ username: 'payer2' })
    const order = await placeOrder(buyer.id)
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
    await expect(
      handlePaymentNotify('mock', { ...signed.headers, 'x-zt-signature': 'bad-signature' }, signed.raw),
    ).rejects.toBeInstanceOf(AppError)

    const tampered = JSON.parse(signed.raw) as { amount: { total: number } }
    tampered.amount.total = 1
    const raw = JSON.stringify(tampered)
    const timestamp = signed.headers['x-zt-timestamp']
    const nonce = signed.headers['x-zt-nonce']
    const signature = signMock(process.env.PAYMENT_MOCK_SECRET || '', timestamp, nonce, raw)
    await expect(
      handlePaymentNotify('mock', { 'x-zt-timestamp': timestamp, 'x-zt-nonce': nonce, 'x-zt-signature': signature }, raw),
    ).rejects.toThrow(/金额不一致/)

    const fresh = await prisma.order.findUniqueOrThrow({ where: { id: order.id } })
    expect(fresh.status).toBe('PENDING')
    expect((await prisma.user.findUniqueOrThrow({ where: { id: buyer.id } })).paidSpendFen).toBe(0)
  })

  it('微信支付 APIv3 验签并解密，重复通知保持幂等', async () => {
    const keys = generateKeyPairSync('rsa', {
      modulusLength: 2048,
      publicKeyEncoding: { type: 'spki', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    })
    const apiV3Key = '0123456789abcdef0123456789abcdef'
    process.env.WECHAT_PLATFORM_CERT = keys.publicKey
    process.env.WECHAT_API_V3_KEY = apiV3Key
    resetConfigCache()

    await makeSku(12_800, 4)
    const buyer = await makeUser({ username: 'wxpayer' })
    const order = await placeOrder(buyer.id)
    await prisma.payment.create({
      data: {
        orderId: order.id,
        provider: 'wechat',
        channel: 'jsapi',
        outTradeNo: order.orderNo,
        amountFen: order.payFen,
        status: 'CREATED',
      },
    })

    const resourcePlain = {
      out_trade_no: order.orderNo,
      transaction_id: '4200000001',
      trade_state: 'SUCCESS',
      amount: { total: order.payFen, currency: 'CNY' },
    }
    const nonce = '0123456789ab'
    const cipher = createCipheriv('aes-256-gcm', Buffer.from(apiV3Key), Buffer.from(nonce))
    cipher.setAAD(Buffer.from('transaction'))
    const encrypted = Buffer.concat([cipher.update(JSON.stringify(resourcePlain)), cipher.final()])
    const resource = {
      algorithm: 'AEAD_AES_256_GCM',
      ciphertext: Buffer.concat([encrypted, cipher.getAuthTag()]).toString('base64'),
      nonce,
      associated_data: 'transaction',
    }
    const body = JSON.stringify({
      id: 'wechat-notify-1',
      event_type: 'TRANSACTION.SUCCESS',
      resource_type: 'encrypt-resource',
      resource,
    })
    const timestamp = Math.floor(Date.now() / 1000).toString()
    const headerNonce = randomBytes(8).toString('hex')
    const signature = createSign('RSA-SHA256')
      .update(`${timestamp}\n${headerNonce}\n${body}\n`)
      .sign(keys.privateKey, 'base64')
    const headers = {
      'wechatpay-timestamp': timestamp,
      'wechatpay-nonce': headerNonce,
      'wechatpay-signature': signature,
      'wechatpay-serial': 'TESTSERIAL',
    }

    const ok = verifyWechatSignature({
      publicKeyPem: keys.publicKey,
      timestamp,
      nonce: headerNonce,
      body,
      signature,
    })
    expect(ok).toBe(true)
    expect(
      verifyWechatSignature({
        publicKeyPem: keys.publicKey,
        timestamp,
        nonce: headerNonce,
        body: `${body} `,
        signature,
      }),
    ).toBe(false)

    const first = await handlePaymentNotify('wechat', headers, body)
    const second = await handlePaymentNotify('wechat', headers, body)
    expect(second.alreadyProcessed).toBe(true)
    expect(first.alreadyProcessed).toBe(false)
    expect((await prisma.user.findUniqueOrThrow({ where: { id: buyer.id } })).paidSpendFen).toBe(order.payFen)
    expect((await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe('PAID')
  })

  it('支付宝 RSA2 签名可验', () => {
    const keys = generateKeyPairSync('rsa', {
      modulusLength: 2048,
      publicKeyEncoding: { type: 'spki', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    })
    const params = {
      out_trade_no: 'ZT1',
      total_amount: '10.00',
      trade_status: 'TRADE_SUCCESS',
    }
    const sign = signAlipayParams(params, keys.privateKey)
    expect(verifyAlipayParams({ ...params, sign, sign_type: 'RSA2' }, keys.publicKey)).toBe(true)
    expect(verifyAlipayParams({ ...params, total_amount: '10.01', sign, sign_type: 'RSA2' }, keys.publicKey)).toBe(false)
  })
})

afterAll(() => {
  delete process.env.WECHAT_PLATFORM_CERT
  delete process.env.WECHAT_API_V3_KEY
  resetConfigCache()
})
