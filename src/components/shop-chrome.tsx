'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

export function TabBar({ cartCount }: { cartCount: number }) {
  const path = usePathname()
  const items = [
    { href: '/', label: '首页', on: path === '/' },
    { href: '/zone/collect', label: '专区', on: path.startsWith('/zone') || path.startsWith('/product') },
    { href: '/cart', label: '购物车', on: path.startsWith('/cart') || path.startsWith('/checkout'), count: cartCount },
    { href: '/me', label: '我的', on: path.startsWith('/me') || path.startsWith('/orders') || path.startsWith('/pay') },
  ]
  return (
    <nav className="tabbar">
      {items.map((item) => (
        <Link key={item.href} href={item.href} className={item.on ? 'active' : ''}>
          {item.label}
          {item.count ? <i>{item.count}</i> : null}
        </Link>
      ))}
    </nav>
  )
}
