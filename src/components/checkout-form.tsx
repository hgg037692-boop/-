'use client'

import { useState } from 'react'
import { discountLabel, formatYuan } from '@/domain/commerce'
import { api } from './api-client'

type Line = {
  skuId: string
  name: string
  skuName: string
  image: string
  priceFen: number
  quantity: number
}

export function CheckoutForm(props: {
  fromCart: boolean
  lines: Line[]
  goodsFen: number
  payFen: number
  discountFen: number
  tierName: string
  discountBps: number
  address?: { name: string; phone: string; detail: string } | null
}) {
  const [name, setName] = useState(props.address?.name ?? '')
  const [phone, setPhone] = useState(props.address?.phone ?? '')
  const [detail, setDetail] = useState(props.address?.detail ?? '')
  const [remark, setRemark] = useState('')
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState(false)

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setPending(true)
    setMessage('')
    try {
      const body = props.fromCart
        ? { fromCart: true, address: { name, phone, detail }, remark }
        : {
            items: props.lines.map((line) => ({ skuId: line.skuId, quantity: line.quantity })),
            address: { name, phone, detail },
            remark,
          }
      const result = await api<{ order: { id: string } }>('/api/orders', { method: 'POST', body })
      location.href = `/pay/${result.order.id}`
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '下单失败')
      setPending(false)
    }
  }

  return (
    <form onSubmit={submit}>
      {props.lines.map((line) => (
        <div className="card line" key={line.skuId}>
          <img src={line.image} alt="" />
          <div className="grow">
            <h3>{line.name}</h3>
            <p className="muted">{line.skuName} × {line.quantity}</p>
          </div>
          <strong>{formatYuan(line.priceFen * line.quantity)}</strong>
        </div>
      ))}
      <div className="card">
        <div className="split"><span>商品金额</span><span>{formatYuan(props.goodsFen)}</span></div>
        <div className="split">
          <span>会员折扣（{props.tierName} {discountLabel(props.discountBps)}）</span>
          <span>-{formatYuan(props.discountFen)}</span>
        </div>
        <div className="split total"><span>应付</span><strong>{formatYuan(props.payFen)}</strong></div>
      </div>
      <div className="card">
        <div className="field">
          <label htmlFor="name">收货人</label>
          <input id="name" value={name} onChange={(event) => setName(event.target.value)} required />
        </div>
        <div className="field">
          <label htmlFor="phone">手机号</label>
          <input id="phone" inputMode="numeric" value={phone} onChange={(event) => setPhone(event.target.value)} required />
        </div>
        <div className="field">
          <label htmlFor="detail">详细地址</label>
          <textarea id="detail" rows={3} value={detail} onChange={(event) => setDetail(event.target.value)} required />
        </div>
        <div className="field">
          <label htmlFor="remark">备注</label>
          <input id="remark" value={remark} onChange={(event) => setRemark(event.target.value)} maxLength={100} />
        </div>
      </div>
      <p className="help">{message}</p>
      <button className="btn btn-primary btn-block" disabled={pending || props.lines.length === 0} type="submit">
        {pending ? '提交中…' : `提交订单 ${formatYuan(props.payFen)}`}
      </button>
    </form>
  )
}
