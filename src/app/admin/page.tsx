import Link from 'next/link'
import { ORDER_STATUS_LABEL, formatYuan } from '@/domain/commerce'
import { adminStats } from '@/server/queries'

export const metadata = { title: '后台概览' }

export default async function AdminHome() {
  const stats = await adminStats()
  const cards = [
    ['在售商品', String(stats.products)],
    ['会员', String(stats.users)],
    ['待发货', String(stats.paid)],
    ['待收货', String(stats.shipped)],
    ['已完成', String(stats.completed)],
    ['已退款', String(stats.refunded)],
    ['待审提现', String(stats.pendingWithdrawals)],
    ['待结算佣金', String(stats.pendingCommissions)],
  ]
  return (
    <>
      <h1>概览</h1>
      <p className="muted" style={{ marginBottom: 12 }}>有效成交（已付款未退款）{formatYuan(stats.gmvFen)}</p>
      <div className="stat-grid">
        {cards.map(([label, value]) => (
          <div className="stat" key={label}><span>{label}</span><b>{value}</b></div>
        ))}
      </div>
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr><th>订单</th><th>会员</th><th>状态</th><th>实付</th></tr>
          </thead>
          <tbody>
            {stats.recent.map((order) => (
              <tr key={order.id}>
                <td><Link href="/admin/orders">{order.orderNo}</Link><br /><span className="muted">{order.items.map((item) => item.productName).slice(0, 2).join('、')}</span></td>
                <td>{order.user.nickname}</td>
                <td><span className={`badge ${order.status}`}>{ORDER_STATUS_LABEL[order.status]}</span></td>
                <td>{formatYuan(order.payFen)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
