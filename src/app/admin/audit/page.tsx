import { formatDateTime, formatYuan } from '@/domain/commerce'
import { prisma } from '@/server/db'

const ACTION_LABEL: Record<string, string> = {
  ORDER_PAID: '订单支付',
  ORDER_REFUND: '订单退款',
  ORDER_REFUND_PENDING: '退款处理中',
  COMMISSION_ACCRUE: '佣金入账',
  COMMISSION_SETTLE: '佣金结算',
  COMMISSION_REVERSE: '佣金冲正',
  WITHDRAWAL_REQUEST: '提现申请',
  WITHDRAWAL_APPROVE: '提现通过',
  WITHDRAWAL_REJECT: '提现驳回',
  WITHDRAWAL_PAID: '登记打款',
  ORDER_CREATE: '创建订单',
  ORDER_CANCEL: '取消订单',
  ORDER_SHIP: '发货',
  ORDER_COMPLETE: '确认收货',
  PRODUCT_CREATE: '新建商品',
  PRODUCT_UPDATE: '修改商品',
  USER_ROLE: '调整角色',
  ADMIN_REFUND_REQUEST: '发起退款',
}

export const metadata = { title: '资金审计' }

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ money?: string }> }) {
  const sp = await searchParams
  const moneyOnly = sp.money !== '0'
  const moneyActions = [
    'ORDER_PAID',
    'ORDER_REFUND',
    'ORDER_REFUND_PENDING',
    'COMMISSION_ACCRUE',
    'COMMISSION_SETTLE',
    'COMMISSION_REVERSE',
    'WITHDRAWAL_REQUEST',
    'WITHDRAWAL_APPROVE',
    'WITHDRAWAL_REJECT',
    'WITHDRAWAL_PAID',
  ]
  const rows = await prisma.auditLog.findMany({
    where: moneyOnly ? { action: { in: moneyActions } } : undefined,
    orderBy: { createdAt: 'desc' },
    take: 100,
  })
  return (
    <>
      <h1>资金审计</h1>
      <p style={{ marginBottom: 12 }}>
        {moneyOnly ? <a className="linkish" href="/admin/audit?money=0">查看全部操作</a> : <a className="linkish" href="/admin/audit">只看资金</a>}
      </p>
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr><th>时间</th><th>动作</th><th>金额</th><th>对象</th><th>说明</th></tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td>{formatDateTime(row.createdAt)}</td>
                <td>{ACTION_LABEL[row.action] ?? row.action}</td>
                <td>{row.amountFen === null || row.amountFen === undefined ? '—' : formatYuan(row.amountFen)}</td>
                <td>{row.targetType}<br /><span className="muted">{row.targetId}</span></td>
                <td className="muted">{row.detail}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
