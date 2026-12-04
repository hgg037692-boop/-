import Link from 'next/link'
import { ZONES } from '@/domain/commerce'
import { ProductCard } from '@/components/product-card'
import { listProducts } from '@/server/queries'

export default async function HomePage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams
  const query = q?.trim() ?? ''
  const products = query
    ? await listProducts({ q: query, take: 40 })
    : await listProducts({ featured: true, take: 6 })

  return (
    <>
      <section className="hero">
        <p className="eyebrow">战团自营</p>
        <h1>把好货带回家</h1>
        <p>三个专区各卖各的。会员折扣按累计实付自动算，邀请好友只结一级，没有团队和拉人奖励。</p>
      </section>
      <form className="search" action="/" method="get">
        <input name="q" defaultValue={query} placeholder="搜茶、米、包" aria-label="搜索商品" />
        <button type="submit">搜索</button>
      </form>
      {query ? null : (
        <div className="zone-grid">
          {ZONES.map((zone) => (
            <Link key={zone.id} href={`/zone/${zone.id}`} className={`zone-card ${zone.id}`}>
              <span>{zone.hint}</span>
              <strong>{zone.name}</strong>
              <em>{zone.desc}</em>
            </Link>
          ))}
        </div>
      )}
      <div className="section-title">
        <h2>{query ? `“${query}”` : '今日推荐'}</h2>
        {query ? <Link href="/">清除</Link> : <Link href="/zone/brand">全部箱包</Link>}
      </div>
      {products.length === 0 ? <p className="empty">没有找到相关商品</p> : null}
      <div className="product-grid">
        {products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </>
  )
}
