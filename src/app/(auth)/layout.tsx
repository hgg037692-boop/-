import Link from 'next/link'

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="shop-frame">
      <div className="auth-wrap">
        <div className="auth-card">
          <Link href="/" className="brand">
            <span className="seal">趣</span>
            <span>
              <strong>战团趣买</strong>
              <small>欢迎回来</small>
            </span>
          </Link>
          {children}
        </div>
      </div>
    </div>
  )
}
