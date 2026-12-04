import { redirect } from 'next/navigation'
import { CartEditor } from '@/components/cart-editor'
import { getAuthContext } from '@/server/current-user'
import { getCart } from '@/server/queries'

export const metadata = { title: '购物车' }

export default async function CartPage() {
  const { user } = await getAuthContext()
  if (!user) redirect('/login?next=/cart')
  const items = await getCart(user.id)
  return (
    <>
      <h1 className="product-title">购物车</h1>
      <CartEditor
        items={items.map((item) => ({
          id: item.id,
          quantity: item.quantity,
          sku: {
            name: item.sku.name,
            priceFen: item.sku.priceFen,
            stock: item.sku.stock,
            product: {
              name: item.sku.product.name,
              coverImage: item.sku.image || item.sku.product.coverImage,
              status: item.sku.product.status,
            },
          },
        }))}
      />
    </>
  )
}
