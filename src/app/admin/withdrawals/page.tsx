import { WITHDRAWAL_STATUS_LABEL, formatDateTime, formatYuan } from '@/domain/commerce'
import { WithdrawalActions } from '@/components/admin-widgets'
import { prisma } from '@/server/db'

export const metadata = { title: '提现审核' }

export default async function AdminWithdrawalsPage() {
  const rows = await prisma.withdrawal.findMany({
    include: { user: { select: { nickname: true, phone: true } } },
    orderBy: { createdAt: 'desc' },
    take: 80,
  })
  return (
    <>
      <h1>提现</h1>
      <p className="note">审核通过只是记账。打款由人工完成，点「登记已人工打款」前请确认钱已经转出。系统没有自动出款。</p>
      <div className="table-wrap" style={{ marginTop: 12 }}>
        <table className="data">
          <thead>
            <tr><th>会员</th><th>金额</th><th>账户</th><th>状态</th><th>审核</th></tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td>{row.user.nickname}<br /><span className="muted">{formatDateTime(row.createdAt)}</span></td>
                <td>{formatYuan(row.amountFen)}</td>
                <td>{row.accountName}<br /><span className="muted">{row.accountNo}</span></td>
                <td><span className={`badge ${row.status}`}>{WITHDRAWAL_STATUS_LABEL[row.status]}</span>{row.reviewNote ? <><br /><span className="muted">{row.reviewNote}</span></> : null}</td>
                <td><WithdrawalActions id={row.id} status={row.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
