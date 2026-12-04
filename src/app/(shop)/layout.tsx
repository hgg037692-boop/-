import Link from 'next/link'
import { getAuthContext } from '@/server/current-user'
import { prisma } from '@/server/db'
import { TabBar } from '@/components/shop-chrome'

export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  const { user } = await getAuthContext()
  const cartCount = user ? await prisma.cartItem.count({ where: { userId: user.id } }) : 0
  return (
    <div className="shop-frame">
      <header className="topbar">
        <Link href="/" className="brand">
          <span className="seal">趣</span>
          <span>
            <strong>战团趣买</strong>
            <small>采集 · 刚需 · 自营箱包</small>
          </span>
        </Link>
        {user ? (
          <Link href="/me" className="top-user">{user.nickname}</Link>
        ) : (
          <Link href="/login" className="top-user">登录</Link>
        )}
      </header>
      <main className="page">{children}</main>
      <TabBar cartCount={cartCount} />
    </div>
  )
}
