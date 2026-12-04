import { COMMISSION_STATUS_LABEL, bpsToPercent, formatDateTime, formatYuan } from '@/domain/commerce'
import { SettleButton } from '@/components/admin-widgets'
import { prisma } from '@/server/db'

export const metadata = { title: '佣金' }

export default async function AdminCommissionsPage() {
  const rows = await prisma.commission.findMany({
    include: {
      beneficiary: { select: { nickname: true } },
      sourceUser: { select: { nickname: true } },
      order: { select: { orderNo: true, payFen: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 80,
  })
  return (
    <>
      <h1>佣金</h1>
      <p className="muted" style={{ marginBottom: 8 }}>只记录直接邀请人。退款窗口结束后可结算；退款会冲正，不会自动打款。</p>
      <SettleButton />
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr><th>受益人</th><th>来源好友</th><th>订单</th><th>比例</th><th>金额</th><th>状态</th></tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td>{row.beneficiary.nickname}</td>
                <td>{row.sourceUser.nickname}</td>
                <td>{row.order.orderNo}<br /><span className="muted">实付 {formatYuan(row.order.payFen)}</span></td>
                <td>{bpsToPercent(row.baseRateBps + row.bonusRateBps)}</td>
                <td>{formatYuan(row.amountFen)}</td>
                <td>
                  <span className={`badge ${row.status}`}>{COMMISSION_STATUS_LABEL[row.status]}</span>
                  <br />
                  <span className="muted">{row.status === 'PENDING' ? `可结算 ${formatDateTime(row.settleAfter)}` : formatDateTime(row.settledAt || row.reversedAt)}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
