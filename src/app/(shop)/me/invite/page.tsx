import { redirect } from 'next/navigation'
import { COMMISSION_STATUS_LABEL, WITHDRAWAL_STATUS_LABEL, bpsToPercent, formatDateTime, formatYuan } from '@/domain/commerce'
import { CopyLink, WithdrawForm } from '@/components/invite-actions'
import { getAuthContext } from '@/server/current-user'
import { pageOrigin } from '@/server/origin'
import { prisma } from '@/server/db'
import { commissionBalance } from '@/server/withdrawals'

export const metadata = { title: '邀请与佣金' }

export default async function InvitePage() {
  const { user } = await getAuthContext()
  if (!user) redirect('/login?next=/me/invite')
  const origin = await pageOrigin()
  const link = `${origin}/register?invite=${user.inviteCode}`
  const [balance, commissions, withdrawals, friends] = await Promise.all([
    commissionBalance(user.id),
    prisma.commission.findMany({
      where: { beneficiaryId: user.id },
      include: { sourceUser: { select: { nickname: true } }, order: { select: { orderNo: true } } },
      orderBy: { createdAt: 'desc' },
      take: 30,
    }),
    prisma.withdrawal.findMany({ where: { userId: user.id }, orderBy: { createdAt: 'desc' }, take: 20 }),
    prisma.user.findMany({
      where: { referrerId: user.id },
      select: { id: true, nickname: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
      take: 20,
    }),
  ])

  return (
    <>
      <h1 className="product-title">邀请好友</h1>
      <div className="card">
        <p className="muted" style={{ textAlign: 'center' }}>我的邀请码</p>
        <p className="invite-code">{user.inviteCode}</p>
        <CopyLink value={link} />
      </div>
      <div className="note">
        好友用你的邀请码注册并完成订单后，你获得其实付金额的 5% 加上你的会员等级加成。只算直接邀请的这一层：好友再邀请的人下单，你没有佣金，也没有团队奖或拉新奖。订单完成后先记为待结算，退款窗口结束才可提现；若订单退款，佣金会冲正。
      </div>
      <div className="card" style={{ marginTop: 12 }}>
        <div className="split"><span>待结算</span><strong>{formatYuan(balance.pendingFen)}</strong></div>
        <div className="split"><span>已结算</span><strong>{formatYuan(balance.settledFen)}</strong></div>
        <div className="split"><span>可提现</span><strong>{formatYuan(balance.availableFen)}</strong></div>
      </div>
      <div className="card">
        <h2 style={{ fontFamily: 'var(--serif)', marginBottom: 8 }}>佣金明细</h2>
        {commissions.length === 0 ? <p className="muted">还没有佣金。好友确认收货后才会入账。</p> : null}
        {commissions.map((row) => (
          <div key={row.id} className="split">
            <span>
              {row.sourceUser.nickname}
              <br />
              <span className="muted">{row.order.orderNo} · {bpsToPercent(row.baseRateBps + row.bonusRateBps)}</span>
            </span>
            <span>
              {formatYuan(row.amountFen)}
              <br />
              <span className={`badge ${row.status}`}>{COMMISSION_STATUS_LABEL[row.status]}</span>
            </span>
          </div>
        ))}
      </div>
      <div className="card">
        <h2 style={{ fontFamily: 'var(--serif)', marginBottom: 8 }}>直接邀请的好友</h2>
        {friends.length === 0 ? <p className="muted">还没有人使用你的邀请码。</p> : null}
        {friends.map((friend) => (
          <div className="split" key={friend.id}>
            <span>{friend.nickname}</span>
            <span className="muted">{formatDateTime(friend.createdAt)}</span>
          </div>
        ))}
      </div>
      <div className="card">
        <h2 style={{ fontFamily: 'var(--serif)', marginBottom: 8 }}>申请提现</h2>
        <WithdrawForm availableFen={balance.availableFen} />
        {withdrawals.map((row) => (
          <div className="split" key={row.id} style={{ marginTop: 8 }}>
            <span>{formatYuan(row.amountFen)} · 尾号 {row.accountNo.slice(-4)}</span>
            <span className={`badge ${row.status}`}>{WITHDRAWAL_STATUS_LABEL[row.status]}</span>
          </div>
        ))}
      </div>
    </>
  )
}
