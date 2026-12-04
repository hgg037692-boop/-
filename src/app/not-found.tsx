import Link from 'next/link'

export default function NotFound() {
  return (
    <div className="shop-frame">
      <main className="page">
        <h1 className="product-title">页面不存在</h1>
        <p className="muted">可能商品已下架，或链接写错了。</p>
        <p style={{ marginTop: 16 }}><Link className="btn btn-primary" href="/">回首页</Link></p>
      </main>
    </div>
  )
}
