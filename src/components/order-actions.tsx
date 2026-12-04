'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { api } from './api-client'

export function OrderActions(props: { orderId: string; status: string }) {
  const router = useRouter()
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState(false)

  async function act(action: 'cancel' | 'complete') {
    setPending(true)
    setMessage('')
    try {
      await api(`/api/orders/${props.orderId}`, { method: 'POST', body: { action } })
      router.refresh()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '操作失败')
    } finally {
      setPending(false)
    }
  }

  return (
    <div>
      <div className="btn-row">
        {props.status === 'PENDING' ? <a className="btn btn-primary" href={`/pay/${props.orderId}`}>去支付</a> : null}
        {props.status === 'PENDING' ? (
          <button className="btn btn-ghost" type="button" disabled={pending} onClick={() => act('cancel')}>取消订单</button>
        ) : null}
        {props.status === 'SHIPPED' ? (
          <button className="btn btn-primary" type="button" disabled={pending} onClick={() => act('complete')}>确认收货</button>
        ) : null}
      </div>
      <p className="help">{message}</p>
    </div>
  )
}
