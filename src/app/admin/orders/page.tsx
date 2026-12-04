import { ORDER_STATUS_LABEL, formatDateTime, formatYuan } from '@/domain/commerce'
import { RefundForm, ShipForm } from '@/components/admin-widgets'
import { can } from '@/server/rbac'
import { getAuthContext } from '@/server/current-user'
import { prisma } from '@/server/db'

export const metadata = { title: '订单管理' }

export default async function AdminOrdersPage() {
  const { user } = await getAuthContext()
  const orders = await prisma.order.findMany({
    include: { user: { select: { nickname: true } }, items: true },
    orderBy: { createdAt: 'desc' },
    take: 50,
  })
  const allowShip = user ? can(user.role, 'order:ship') : false
  const allowRefund = user ? can(user.role, 'order:refund') : false
  return (
    <>
      <h1>订单</h1>
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr><th>订单</th><th>会员</th><th>金额</th><th>状态</th><th>操作</th></tr>
          </thead>
          <tbody>
            {orders.map((order) => (
              <tr key={order.id}>
                <td>
                  {order.orderNo}
                  <br />
                  <span className="muted">{formatDateTime(order.createdAt)}</span>
                  <br />
                  <span className="muted">{order.items.map((item) => `${item.productName}×${item.quantity}`).join('、')}</span>
                  {order.trackingNo ? <><br /><span className="muted">物流 {order.trackingNo}</span></> : null}
                </td>
                <td>{order.user.nickname}<br /><span className="muted">{order.addressName} {order.addressPhone}</span></td>
                <td>{formatYuan(order.payFen)}<br /><span className="muted">折扣 {formatYuan(order.discountFen)}</span></td>
                <td><span className={`badge ${order.status}`}>{ORDER_STATUS_LABEL[order.status]}</span></td>
                <td>
                  {allowShip && order.status === 'PAID' ? <ShipForm orderId={order.id} /> : null}
                  {allowRefund && ['PAID', 'SHIPPED', 'COMPLETED'].includes(order.status) ? <RefundForm orderId={order.id} /> : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
