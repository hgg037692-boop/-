import Link from 'next/link'
import { notFound } from 'next/navigation'
import { zoneById } from '@/domain/commerce'
import { ProductCard } from '@/components/product-card'
import { listCategories, listProducts } from '@/server/queries'

export default async function ZonePage({
  params,
  searchParams,
}: {
  params: Promise<{ zone: string }>
  searchParams: Promise<{ category?: string }>
}) {
  const { zone: zoneId } = await params
  const { category } = await searchParams
  const zone = zoneById(zoneId)
  if (!zone) notFound()
  const categories = await listCategories(zone.id)
  const products = await listProducts({ zone: zone.id, categoryId: category || undefined })

  return (
    <>
      <p className="eyebrow">{zone.hint}</p>
      <h1 className="product-title">{zone.name}</h1>
      <p className="muted" style={{ marginBottom: 12 }}>{zone.desc}</p>
      <div className="chips">
        <Link href={`/zone/${zone.id}`} className={category ? '' : 'on'}>全部</Link>
        {categories.map((item) => (
          <Link key={item.id} href={`/zone/${zone.id}?category=${item.id}`} className={category === item.id ? 'on' : ''}>
            {item.name}
          </Link>
        ))}
      </div>
      {products.length === 0 ? <p className="empty">这个分类还没有在售商品</p> : null}
      <div className="product-grid">
        {products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </>
  )
}
