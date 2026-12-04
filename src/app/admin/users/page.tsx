import { ROLE_LABEL, formatDateTime, formatYuan, tierForSpend } from '@/domain/commerce'
import { RoleSelect } from '@/components/admin-widgets'
import { can } from '@/server/rbac'
import { getAuthContext } from '@/server/current-user'
import { prisma } from '@/server/db'

export const metadata = { title: '会员' }

export default async function AdminUsersPage() {
  const { user } = await getAuthContext()
  const users = await prisma.user.findMany({
    include: { referrer: { select: { nickname: true, inviteCode: true } } },
    orderBy: { createdAt: 'desc' },
    take: 100,
  })
  const allowRole = user ? can(user.role, 'user:role') : false
  return (
    <>
      <h1>会员</h1>
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr><th>会员</th><th>等级</th><th>累计实付</th><th>邀请人</th><th>角色</th></tr>
          </thead>
          <tbody>
            {users.map((row) => {
              const tier = tierForSpend(row.paidSpendFen)
              return (
                <tr key={row.id}>
                  <td>
                    {row.nickname}
                    <br />
                    <span className="muted">{row.username || '微信用户'} · {row.phone || '无手机号'}</span>
                    <br />
                    <span className="muted">邀请码 {row.inviteCode} · {formatDateTime(row.createdAt)}</span>
                  </td>
                  <td>{tier.name}</td>
                  <td>{formatYuan(row.paidSpendFen)}</td>
                  <td>{row.referrer ? `${row.referrer.nickname}（${row.referrer.inviteCode}）` : '—'}</td>
                  <td>
                    {allowRole ? <RoleSelect userId={row.id} role={row.role} /> : ROLE_LABEL[row.role] ?? row.role}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </>
  )
}
