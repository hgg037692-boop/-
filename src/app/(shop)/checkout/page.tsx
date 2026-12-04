import { redirect } from 'next/navigation'
import { quoteAmount } from '@/domain/commerce'
import { CheckoutForm } from '@/components/checkout-form'
import { prisma } from '@/server/db'
import { getAuthContext } from '@/server/current-user'
import { defaultAddress, getCart } from '@/server/queries'

export const metadata = { title: '确认订单' }

export default async function CheckoutPage({ searchParams }: { searchParams: Promise<{ buy?: string; qty?: string }> }) {
  const { user } = await getAuthContext()
  if (!user) redirect('/login?next=/checkout')
  const sp = await searchParams
  const address = await defaultAddress(user.id)
  let lines: { skuId: string; name: string; skuName: string; image: string; priceFen: number; quantity: number }[] = []

  if (sp.buy) {
    const qty = Math.min(99, Math.max(1, Number(sp.qty) || 1))
    const sku = await prisma.sku.findUnique({ where: { id: sp.buy }, include: { product: true } })
    if (!sku || sku.status !== 'ON' || sku.product.status !== 'ON') redirect('/cart')
    lines = [{
      skuId: sku.id,
      name: sku.product.name,
      skuName: sku.name,
      image: sku.image || sku.product.coverImage,
      priceFen: sku.priceFen,
      quantity: qty,
    }]
  } else {
    const cart = await getCart(user.id)
    lines = cart
      .filter((item) => item.sku.status === 'ON' && item.sku.product.status === 'ON')
      .map((item) => ({
        skuId: item.sku.id,
        name: item.sku.product.name,
        skuName: item.sku.name,
        image: item.sku.image || item.sku.product.coverImage,
        priceFen: item.sku.priceFen,
        quantity: item.quantity,
      }))
  }

  const goodsFen = lines.reduce((sum, line) => sum + line.priceFen * line.quantity, 0)
  const quote = quoteAmount(goodsFen, user.paidSpendFen)

  return (
    <>
      <h1 className="product-title">确认订单</h1>
      {lines.length === 0 ? <p className="empty">没有可结算的商品</p> : null}
      <CheckoutForm
        fromCart={!sp.buy}
        lines={lines}
        goodsFen={quote.goodsFen}
        payFen={quote.payFen}
        discountFen={quote.discountFen}
        tierName={quote.tier.name}
        discountBps={quote.discountBps}
        address={address ? { name: address.name, phone: address.phone, detail: address.detail } : null}
      />
    </>
  )
}
