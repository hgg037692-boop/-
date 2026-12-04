import { notFound, redirect } from 'next/navigation'
import { ORDER_STATUS_LABEL, formatDateTime, formatYuan } from '@/domain/commerce'
import { OrderActions } from '@/components/order-actions'
import { getAuthContext } from '@/server/current-user'
import { getOrder } from '@/server/queries'

export const metadata = { title: '订单详情' }

export default async function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { user } = await getAuthContext()
  if (!user) redirect('/login')
  const { id } = await params
  const order = await getOrder(id)
  if (!order || order.userId !== user.id) notFound()

  const steps = [
    ['下单', order.createdAt],
    ['付款', order.paidAt],
    ['发货', order.shippedAt],
    ['完成', order.completedAt],
  ] as const

  return (
    <>
      <div className="split">
        <h1 className="product-title">订单详情</h1>
        <span className={`badge ${order.status}`}>{ORDER_STATUS_LABEL[order.status] ?? order.status}</span>
      </div>
      <p className="muted">{order.orderNo}</p>
      {order.items.map((item) => (
        <div className="card line" key={item.id}>
          <img src={item.image} alt="" />
          <div className="grow">
            <h3>{item.productName}</h3>
            <p className="muted">{item.skuName} × {item.quantity}</p>
          </div>
          <strong>{formatYuan(item.priceFen * item.quantity)}</strong>
        </div>
      ))}
      <div className="card">
        <div className="split"><span>商品金额</span><span>{formatYuan(order.goodsFen)}</span></div>
        <div className="split"><span>会员折扣</span><span>-{formatYuan(order.discountFen)}</span></div>
        <div className="split total"><span>实付</span><strong>{formatYuan(order.payFen)}</strong></div>
        <p className="muted" style={{ marginTop: 8 }}>
          {order.addressName} {order.addressPhone}<br />{order.addressDetail}
        </p>
        {order.trackingNo ? <p style={{ marginTop: 8 }}>物流单号 {order.trackingNo}</p> : null}
      </div>
      <div className="card">
        {steps.map(([label, time]) => (
          <div className="split" key={label}>
            <span>{label}</span>
            <span className="muted">{formatDateTime(time)}</span>
          </div>
        ))}
        {order.refundedAt ? (
          <div className="split"><span>退款</span><span className="muted">{formatDateTime(order.refundedAt)}</span></div>
        ) : null}
      </div>
      <OrderActions orderId={order.id} status={order.status} />
    </>
  )
}
