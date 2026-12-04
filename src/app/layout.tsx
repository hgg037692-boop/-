import type { Metadata, Viewport } from 'next'
import { connection } from 'next/server'
import { getAuthContext } from '@/server/current-user'
import './globals.css'

export const metadata: Metadata = {
  title: { default: '战团趣买', template: '%s · 战团趣买' },
  description: '战团趣买：商品采集、单项刚需与自营箱包。会员按累计实付计价，邀请只结算一级。',
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#1c1712',
}

export const dynamic = 'force-dynamic'

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  await connection()
  const auth = await getAuthContext()
  return (
    <html lang="zh-CN">
      <body>
        <meta name="csrf-token" content={auth.csrfToken} />
        {children}
      </body>
    </html>
  )
}
