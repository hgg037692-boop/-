import Link from 'next/link'
import { ZONES, formatYuan } from '@/domain/commerce'

export function ProductCard(props: {
  product: {
    id: string
    name: string
    subtitle: string
    coverImage: string
    zone: string
    skus: { priceFen: number; status: string }[]
  }
}) {
  const { product } = props
  const prices = product.skus.filter((sku) => sku.status === 'ON').map((sku) => sku.priceFen)
  const min = prices.length ? Math.min(...prices) : 0
  const zone = ZONES.find((item) => item.id === product.zone)?.name ?? ''
  return (
    <Link href={`/product/${product.id}`} className="product-card">
      <img src={product.coverImage} alt="" />
      <div className="product-card-body">
        <p className="muted">{zone}</p>
        <h3>{product.name}</h3>
        <p className="muted">{product.subtitle}</p>
        <p className="price">{formatYuan(min)}</p>
      </div>
    </Link>
  )
}
