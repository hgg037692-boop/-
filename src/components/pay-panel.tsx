'use client'

import { useState } from 'react'
import { formatYuan } from '@/domain/commerce'
import { api } from './api-client'

const CHANNELS = [
  { id: 'jsapi', name: '微信内支付' },
  { id: 'h5', name: '微信 H5' },
  { id: 'native', name: '微信扫码' },
] as const

export function PayPanel(props: {
  orderId: string
  orderNo: string
  payFen: number
  status: string
  mock: boolean
  alipay: boolean
  suggested: 'jsapi' | 'h5' | 'native'
}) {
  const [channel, setChannel] = useState<(typeof CHANNELS)[number]['id'] | 'alipay'>(props.suggested)
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState(false)
  const [client, setClient] = useState<Record<string, string> | null>(null)
  const [paid, setPaid] = useState(props.status !== 'PENDING')

  async function createPay() {
    setPending(true)
    setMessage('')
    try {
      const result = await api<{ payment: { client: Record<string, string>; mock: boolean } }>('/api/pay/create', {
        method: 'POST',
        body: { orderId: props.orderId, channel },
      })
      setClient(result.payment.client)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '下单失败')
    } finally {
      setPending(false)
    }
  }

  async function mockPay() {
    setPending(true)
    setMessage('')
    try {
      await api('/api/pay/mock-complete', { method: 'POST', body: { orderId: props.orderId } })
      setPaid(true)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '支付失败')
    } finally {
      setPending(false)
    }
  }

  if (paid) {
    return (
      <div className="card pay-success">
        <div className="mark">✓</div>
        <h2 style={{ fontFamily: 'var(--serif)', fontSize: 28 }}>支付成功</h2>
        <p className="muted" style={{ margin: '8px 0 16px' }}>
          {props.mock ? '模拟支付已入账' : '支付结果已确认'} · {formatYuan(props.payFen)}
        </p>
        <a className="btn btn-primary" href={`/orders/${props.orderId}`}>查看订单</a>
      </div>
    )
  }

  return (
    <div>
      <div className="card">
        <p className="muted">订单 {props.orderNo}</p>
        <p className="price" style={{ fontSize: 32, marginTop: 8 }}>{formatYuan(props.payFen)}</p>
      </div>
      <div className="sku-row">
        {CHANNELS.map((item) => (
          <button key={item.id} type="button" className={channel === item.id ? 'sku-chip on' : 'sku-chip'} onClick={() => { setChannel(item.id); setClient(null) }}>
            {item.name}
          </button>
        ))}
        {props.alipay ? (
          <button type="button" className={channel === 'alipay' ? 'sku-chip on' : 'sku-chip'} onClick={() => { setChannel('alipay'); setClient(null) }}>
            支付宝
          </button>
        ) : null}
      </div>
      <button className="btn btn-block" type="button" disabled={pending} onClick={createPay}>生成支付</button>
      {client ? (
        <div className="card" style={{ marginTop: 12 }}>
          {channel === 'native' ? (
            <>
              <div className="qr" aria-hidden />
              <p className="muted" style={{ textAlign: 'center' }}>{client.code_url}</p>
            </>
          ) : (
            <p className="mono">{JSON.stringify(client)}</p>
          )}
          {props.mock ? (
            <button className="btn btn-primary btn-block" style={{ marginTop: 12 }} type="button" disabled={pending} onClick={mockPay}>
              模拟支付成功
            </button>
          ) : (
            <p className="note" style={{ marginTop: 12 }}>请在微信或支付宝中完成付款，支付结果以回调为准。</p>
          )}
        </div>
      ) : null}
      <p className="help">{message}</p>
    </div>
  )
}
