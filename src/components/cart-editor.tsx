'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { formatYuan } from '@/domain/commerce'
import { api } from './api-client'

export function CartEditor(props: {
  items: {
    id: string
    quantity: number
    sku: { name: string; priceFen: number; stock: number; product: { name: string; coverImage: string; status: string } }
  }[]
}) {
  const router = useRouter()
  const [message, setMessage] = useState('')

  async function update(id: string, quantity: number) {
    setMessage('')
    try {
      await api(`/api/cart/${id}`, { method: 'PATCH', body: { quantity } })
      router.refresh()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '更新失败')
    }
  }

  if (props.items.length === 0) return <p className="empty">购物车还是空的，去专区看看。</p>

  return (
    <div>
      {props.items.map((item) => (
        <div className="card line" key={item.id}>
          <img src={item.sku.product.coverImage} alt="" />
          <div className="grow">
            <h3>{item.sku.product.name}</h3>
            <p className="muted">{item.sku.name} · {formatYuan(item.sku.priceFen)}</p>
            {item.sku.product.status !== 'ON' ? <p className="help">已下架</p> : null}
            <div className="qty" style={{ marginTop: 8 }}>
              <button type="button" onClick={() => update(item.id, item.quantity - 1)} aria-label="减少">−</button>
              <span>{item.quantity}</span>
              <button type="button" onClick={() => update(item.id, item.quantity + 1)} aria-label="增加">+</button>
            </div>
          </div>
          <button className="btn btn-ghost" type="button" onClick={() => update(item.id, 0)}>删除</button>
        </div>
      ))}
      <p className="help">{message}</p>
      <a className="btn btn-primary btn-block" href="/checkout" style={{ display: 'block', textAlign: 'center' }}>去结算</a>
    </div>
  )
}
