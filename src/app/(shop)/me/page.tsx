import Link from 'next/link'
import { redirect } from 'next/navigation'
import { TIERS, discountLabel, bpsToPercent, formatYuan, tierProgress, BASE_COMMISSION_BPS } from '@/domain/commerce'
import { LogoutButton } from '@/components/auth-forms'
import { getAuthContext, presentUser } from '@/server/current-user'

export const metadata = { title: '会员' }

export default async function MePage() {
  const { user } = await getAuthContext()
  if (!user) redirect('/login?next=/me')
  const view = presentUser(user)
  const progress = tierProgress(user.paidSpendFen)

  return (
    <>
      <section className={`tier-card ${view.tier.id}`}>
        <p className="muted" style={{ color: 'inherit', opacity: 0.75 }}>{view.nickname}</p>
        <p className="name">{view.tier.name}</p>
        <p>累计实付 {formatYuan(view.paidSpendFen)} · 购物 {discountLabel(view.tier.discountBps)}</p>
        <div className="progress"><span style={{ width: `${Math.round(progress.ratio * 100)}%` }} /></div>
        <p>
          {progress.next
            ? `再消费 ${formatYuan(progress.remainFen)} 升级为${progress.next.name}`
            : '已是最高等级'}
        </p>
      </section>
      <div className="card">
        <table className="tier-table">
          <thead>
            <tr><th>等级</th><th>累计实付</th><th>折扣</th><th>佣金加成</th></tr>
          </thead>
          <tbody>
            {TIERS.map((tier) => (
              <tr key={tier.id} className={tier.id === view.tier.id ? 'on' : ''}>
                <td>{tier.name}</td>
                <td>{tier.minSpendFen === 0 ? '1 万以下' : `满 ${formatYuan(tier.minSpendFen)}`}</td>
                <td>{discountLabel(tier.discountBps)}</td>
                <td>{tier.bonusBps ? `+${bpsToPercent(tier.bonusBps)}` : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="muted" style={{ marginTop: 8 }}>
          基础佣金 {bpsToPercent(BASE_COMMISSION_BPS)}，只加在你直接邀请的好友订单上。退款会从累计实付里扣回。
        </p>
      </div>
      <div className="card" style={{ display: 'grid', gap: 10 }}>
        <Link href="/orders">我的订单</Link>
        <Link href="/me/invite">邀请与佣金</Link>
        <Link href="/cart">购物车</Link>
        {user.role !== 'USER' ? <Link href="/admin">进入后台</Link> : null}
      </div>
      <LogoutButton />
    </>
  )
}
