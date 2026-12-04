'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { yuanToFen } from '@/domain/commerce'
import { api } from './api-client'

export function ShipForm(props: { orderId: string }) {
  const router = useRouter()
  const [trackingNo, setTrackingNo] = useState('')
  const [message, setMessage] = useState('')
  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault()
        setMessage('')
        try {
          await api(`/api/admin/orders/${props.orderId}`, { method: 'POST', body: { action: 'ship', trackingNo } })
          setTrackingNo('')
          router.refresh()
        } catch (error) {
          setMessage(error instanceof Error ? error.message : '发货失败')
        }
      }}
      style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}
    >
      <input value={trackingNo} onChange={(event) => setTrackingNo(event.target.value)} placeholder="物流单号" style={{ flex: 1, minWidth: 120 }} />
      <button className="btn" type="submit">发货</button>
      {message ? <span className="help">{message}</span> : null}
    </form>
  )
}

export function RefundForm(props: { orderId: string }) {
  const router = useRouter()
  const [reason, setReason] = useState('用户申请退款')
  const [message, setMessage] = useState('')
  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault()
        setMessage('')
        try {
          await api(`/api/admin/orders/${props.orderId}`, { method: 'POST', body: { action: 'refund', reason } })
          router.refresh()
        } catch (error) {
          setMessage(error instanceof Error ? error.message : '退款失败')
        }
      }}
      style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}
    >
      <input value={reason} onChange={(event) => setReason(event.target.value)} style={{ flex: 1, minWidth: 120 }} />
      <button className="btn btn-danger" type="submit">退款</button>
      {message ? <span className="help">{message}</span> : null}
    </form>
  )
}

export function RoleSelect(props: { userId: string; role: string }) {
  const router = useRouter()
  const [message, setMessage] = useState('')
  return (
    <div>
      <select
        defaultValue={props.role}
        onChange={async (event) => {
          setMessage('')
          try {
            await api(`/api/admin/users/${props.userId}`, { method: 'PATCH', body: { role: event.target.value } })
            router.refresh()
          } catch (error) {
            setMessage(error instanceof Error ? error.message : '更新失败')
          }
        }}
      >
        <option value="USER">会员</option>
        <option value="OPERATOR">运营</option>
        <option value="FINANCE">财务</option>
        <option value="ADMIN">管理员</option>
      </select>
      {message ? <div className="help">{message}</div> : null}
    </div>
  )
}

export function SettleButton() {
  const router = useRouter()
  const [message, setMessage] = useState('')
  return (
    <div style={{ marginBottom: 12 }}>
      <button
        className="btn"
        type="button"
        onClick={async () => {
          try {
            const result = await api<{ settled: number }>('/api/admin/commissions/settle', { method: 'POST', body: {} })
            setMessage(`本次结算 ${result.settled} 笔`)
            router.refresh()
          } catch (error) {
            setMessage(error instanceof Error ? error.message : '结算失败')
          }
        }}
      >
        结算到期佣金
      </button>
      <p className="help">{message}</p>
    </div>
  )
}

export function WithdrawalActions(props: { id: string; status: string }) {
  const router = useRouter()
  const [note, setNote] = useState('')
  const [message, setMessage] = useState('')

  async function act(action: 'approve' | 'reject' | 'pay') {
    setMessage('')
    try {
      await api(`/api/admin/withdrawals/${props.id}`, { method: 'POST', body: { action, note } })
      router.refresh()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '操作失败')
    }
  }

  if (props.status === 'PAID' || props.status === 'REJECTED') return <span className="muted">已结束</span>
  return (
    <div style={{ display: 'grid', gap: 6 }}>
      <input value={note} onChange={(event) => setNote(event.target.value)} placeholder="备注" />
      {props.status === 'PENDING' ? (
        <div className="btn-row">
          <button className="btn" type="button" onClick={() => act('approve')}>通过</button>
          <button className="btn btn-danger" type="button" onClick={() => act('reject')}>驳回</button>
        </div>
      ) : null}
      {props.status === 'APPROVED' ? (
        <button className="btn" type="button" onClick={() => act('pay')}>登记已人工打款</button>
      ) : null}
      <p className="help">{message}</p>
    </div>
  )
}

export function ProductTools(props: {
  categories: { id: string; name: string; zone: string }[]
  product?: {
    id: string
    status: string
    skus: { id: string; name: string; priceFen: number; stock: number; status: string }[]
  }
}) {
  const router = useRouter()
  const [message, setMessage] = useState('')

  if (!props.product) {
    return (
      <CreateProduct categories={props.categories} onDone={(text) => { setMessage(text); router.refresh() }} />
    )
  }

  return (
    <div style={{ display: 'grid', gap: 6 }}>
      {props.product.skus.map((sku) => (
        <SkuLine key={sku.id} productId={props.product!.id} sku={sku} />
      ))}
      <button
        className="btn btn-ghost"
        type="button"
        onClick={async () => {
          try {
            await api(`/api/admin/products/${props.product!.id}`, {
              method: 'PATCH',
              body: { status: props.product!.status === 'ON' ? 'OFF' : 'ON' },
            })
            router.refresh()
          } catch (error) {
            setMessage(error instanceof Error ? error.message : '更新失败')
          }
        }}
      >
        {props.product.status === 'ON' ? '下架' : '上架'}
      </button>
      <p className="help">{message}</p>
    </div>
  )
}

function SkuLine(props: { productId: string; sku: { id: string; name: string; priceFen: number; stock: number } }) {
  const router = useRouter()
  const [price, setPrice] = useState((props.sku.priceFen / 100).toFixed(2))
  const [stock, setStock] = useState(String(props.sku.stock))
  const [message, setMessage] = useState('')
  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault()
        const priceFen = yuanToFen(price)
        if (!priceFen) {
          setMessage('价格格式不正确')
          return
        }
        try {
          await api(`/api/admin/products/${props.productId}`, {
            method: 'PATCH',
            body: { skus: [{ id: props.sku.id, priceFen, stock: Number(stock) }] },
          })
          setMessage('已保存')
          router.refresh()
        } catch (error) {
          setMessage(error instanceof Error ? error.message : '保存失败')
        }
      }}
      style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}
    >
      <span>{props.sku.name}</span>
      <input value={price} onChange={(event) => setPrice(event.target.value)} style={{ width: 80 }} aria-label="价格" />
      <input value={stock} onChange={(event) => setStock(event.target.value)} style={{ width: 70 }} aria-label="库存" />
      <button className="btn" type="submit">保存</button>
      {message ? <span className="muted">{message}</span> : null}
    </form>
  )
}

function CreateProduct(props: { categories: { id: string; name: string; zone: string }[]; onDone: (message: string) => void }) {
  const [zone, setZone] = useState(props.categories[0]?.zone ?? 'brand')
  const categories = props.categories.filter((item) => item.zone === zone)
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? '')
  const [name, setName] = useState('')
  const [skuName, setSkuName] = useState('默认')
  const [price, setPrice] = useState('')
  const [stock, setStock] = useState('10')
  const [message, setMessage] = useState('')

  return (
    <form
      className="card"
      onSubmit={async (event) => {
        event.preventDefault()
        const priceFen = yuanToFen(price)
        if (!priceFen) {
          setMessage('价格格式不正确')
          return
        }
        try {
          await api('/api/admin/products', {
            method: 'POST',
            body: { zone, categoryId, name, skuName, priceFen, stock: Number(stock) },
          })
          setName('')
          setMessage('已创建')
          props.onDone('已创建')
        } catch (error) {
          setMessage(error instanceof Error ? error.message : '创建失败')
        }
      }}
    >
      <h2 style={{ fontFamily: 'var(--serif)', marginBottom: 8 }}>新建商品</h2>
      <div className="field">
        <label>专区</label>
        <select value={zone} onChange={(event) => {
          const next = event.target.value
          setZone(next)
          const first = props.categories.find((item) => item.zone === next)
          setCategoryId(first?.id ?? '')
        }}>
          <option value="collect">商品采集区</option>
          <option value="essential">单项刚需区</option>
          <option value="brand">自营品牌区</option>
        </select>
      </div>
      <div className="field">
        <label>分类</label>
        <select value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
          {categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </div>
      <div className="field"><label>名称</label><input value={name} onChange={(event) => setName(event.target.value)} required /></div>
      <div className="field"><label>规格</label><input value={skuName} onChange={(event) => setSkuName(event.target.value)} required /></div>
      <div className="field"><label>价格（元）</label><input value={price} onChange={(event) => setPrice(event.target.value)} required /></div>
      <div className="field"><label>库存</label><input value={stock} onChange={(event) => setStock(event.target.value)} required /></div>
      <p className="help">{message}</p>
      <button className="btn btn-primary" type="submit">创建</button>
    </form>
  )
}
