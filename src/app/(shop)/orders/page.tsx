import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ORDER_STATUS_LABEL, formatDateTime, formatYuan } from '@/domain/commerce'
import { getAuthContext } from '@/server/current-user'
import { listOrders } from '@/server/queries'

export const metadata = { title: '我的订单' }

export default async function OrdersPage() {
  const { user } = await getAuthContext()
  if (!user) redirect('/login?next=/orders')
  const orders = await listOrders(user.id)
  return (
    <>
      <h1 className="product-title">我的订单</h1>
      {orders.length === 0 ? <p className="empty">还没有订单</p> : null}
      {orders.map((order) => (
        <Link key={order.id} href={`/orders/${order.id}`} className="card" style={{ display: 'block' }}>
          <div className="split">
            <span className="muted">{order.orderNo}</span>
            <span className={`badge ${order.status}`}>{ORDER_STATUS_LABEL[order.status] ?? order.status}</span>
          </div>
          <p style={{ margin: '8px 0' }}>{order.items.map((item) => item.productName).join('、')}</p>
          <div className="split">
            <span className="muted">{formatDateTime(order.createdAt)}</span>
            <strong>{formatYuan(order.payFen)}</strong>
          </div>
        </Link>
      ))}
    </>
  )
}
