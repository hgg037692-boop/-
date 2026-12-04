'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { applyDiscount, discountLabel, formatYuan } from '@/domain/commerce'
import { api } from './api-client'

type Sku = { id: string; name: string; priceFen: number; stock: number; status: string }

export function ProductPurchase(props: {
  loggedIn: boolean
  discountBps: number
  tierName: string
  skus: Sku[]
}) {
  const router = useRouter()
  const available = props.skus.filter((sku) => sku.status === 'ON')
  const [skuId, setSkuId] = useState(available[0]?.id ?? '')
  const [qty, setQty] = useState(1)
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState(false)
  const sku = available.find((item) => item.id === skuId) ?? available[0]
  const pay = useMemo(() => (sku ? applyDiscount(sku.priceFen * qty, props.discountBps) : 0), [sku, qty, props.discountBps])

  async function addCart() {
    if (!props.loggedIn) {
      router.push('/login?next=' + encodeURIComponent(location.pathname))
      return
    }
    if (!sku) return
    setPending(true)
    setMessage('')
    try {
      await api('/api/cart', { method: 'POST', body: { skuId: sku.id, quantity: qty } })
      setMessage('已加入购物车')
      router.refresh()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '加入失败')
    } finally {
      setPending(false)
    }
  }

  function buyNow() {
    if (!sku) return
    if (!props.loggedIn) {
      router.push('/login?next=' + encodeURIComponent(location.pathname))
      return
    }
    router.push(`/checkout?buy=${sku.id}&qty=${qty}`)
  }

  if (!sku) return <p className="empty">暂时没有可售规格</p>

  return (
    <div>
      <p className="price">
        {formatYuan(pay)}
        {props.discountBps < 10000 ? <s>{formatYuan(sku.priceFen * qty)}</s> : null}
      </p>
      <p className="muted" style={{ margin: '4px 0 10px' }}>
        {props.loggedIn ? `当前${props.tierName}，${discountLabel(props.discountBps)}` : '登录后按会员等级自动计价'}
      </p>
      <div className="sku-row">
        {available.map((item) => (
          <button key={item.id} type="button" className={item.id === sku.id ? 'sku-chip on' : 'sku-chip'} onClick={() => setSkuId(item.id)}>
            {item.name}
          </button>
        ))}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <span className="muted">库存 {sku.stock}</span>
        <div className="qty">
          <button type="button" onClick={() => setQty((value) => Math.max(1, value - 1))} aria-label="减少">−</button>
          <span>{qty}</span>
          <button type="button" onClick={() => setQty((value) => Math.min(sku.stock, 99, value + 1))} aria-label="增加">+</button>
        </div>
      </div>
      <div className="btn-row">
        <button className="btn btn-ghost" type="button" disabled={pending || sku.stock < 1} onClick={addCart}>加入购物车</button>
        <button className="btn btn-primary" type="button" disabled={pending || sku.stock < 1} onClick={buyNow}>立即购买</button>
      </div>
      <p className="help">{message}</p>
    </div>
  )
}
