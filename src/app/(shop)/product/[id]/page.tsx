import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ZONES, tierForSpend } from '@/domain/commerce'
import { ProductPurchase } from '@/components/product-purchase'
import { getAuthContext } from '@/server/current-user'
import { getProduct } from '@/server/queries'

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const product = await getProduct(id)
  if (!product || product.status !== 'ON') notFound()
  const { user } = await getAuthContext()
  const tier = tierForSpend(user?.paidSpendFen ?? 0)
  const zone = ZONES.find((item) => item.id === product.zone)

  return (
    <>
      <div className="gallery">
        <img src={product.coverImage} alt={product.name} />
      </div>
      <p className="eyebrow">{zone?.name} · {product.category.name}</p>
      <h1 className="product-title">{product.name}</h1>
      <p className="muted">{product.subtitle}</p>
      <div style={{ marginTop: 12 }}>
        <ProductPurchase
          loggedIn={Boolean(user)}
          discountBps={user ? tier.discountBps : 10000}
          tierName={user ? tier.name : '普通'}
          skus={product.skus.map((sku) => ({
            id: sku.id,
            name: sku.name,
            priceFen: sku.priceFen,
            stock: sku.stock,
            status: sku.status,
          }))}
        />
      </div>
      <p className="desc">{product.description}</p>
      <p style={{ marginTop: 16 }}>
        <Link className="linkish" href={`/zone/${product.zone}`}>返回{zone?.name}</Link>
      </p>
    </>
  )
}
