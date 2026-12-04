import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getAuthContext } from '@/server/current-user'
import { can, isStaff, type Permission } from '@/server/rbac'

const LINKS: { href: string; label: string; permission?: Permission }[] = [
  { href: '/admin', label: '概览' },
  { href: '/admin/products', label: '商品', permission: 'product:write' },
  { href: '/admin/orders', label: '订单', permission: 'order:read' },
  { href: '/admin/users', label: '会员', permission: 'user:read' },
  { href: '/admin/commissions', label: '佣金', permission: 'commission:read' },
  { href: '/admin/withdrawals', label: '提现', permission: 'withdrawal:review' },
  { href: '/admin/audit', label: '资金审计', permission: 'audit:read' },
]

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user } = await getAuthContext()
  if (!user) redirect('/login?next=/admin')
  if (!isStaff(user.role)) redirect('/me')
  const links = LINKS.filter((link) => !link.permission || can(user.role, link.permission))
  return (
    <div className="admin">
      <aside className="admin-side">
        <Link href="/" className="brand">
          <span className="seal">趣</span>
          <span>
            <strong>战团后台</strong>
            <small>{user.nickname}</small>
          </span>
        </Link>
        <nav className="admin-nav">
          {links.map((link) => (
            <Link key={link.href} href={link.href}>{link.label}</Link>
          ))}
        </nav>
      </aside>
      <div className="admin-main">{children}</div>
    </div>
  )
}
