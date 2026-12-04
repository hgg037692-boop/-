'use client'

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="shop-frame">
      <main className="page">
        <h1 className="product-title">页面出错了</h1>
        <p className="muted">请重试。如果反复出现，稍后再来。</p>
        <button className="btn btn-primary" style={{ marginTop: 16 }} type="button" onClick={() => reset()}>重试</button>
      </main>
    </div>
  )
}
