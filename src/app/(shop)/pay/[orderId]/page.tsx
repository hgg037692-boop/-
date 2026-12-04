import { notFound, redirect } from 'next/navigation'
import { headers } from 'next/headers'
import { PayPanel } from '@/components/pay-panel'
import { getConfig } from '@/server/config'
import { getAuthContext } from '@/server/current-user'
import { getOrder } from '@/server/queries'

export const metadata = { title: '支付' }

export default async function PayPage({ params }: { params: Promise<{ orderId: string }> }) {
  const { user } = await getAuthContext()
  if (!user) redirect('/login?next=/pay')
  const { orderId } = await params
  const order = await getOrder(orderId)
  if (!order || order.userId !== user.id) notFound()
  const config = getConfig()
  const headerList = await headers()
  const inWechat = /MicroMessenger/i.test(headerList.get('user-agent') ?? '')

  return (
    <>
      <h1 className="product-title">收银台</h1>
      <PayPanel
        orderId={order.id}
        orderNo={order.orderNo}
        payFen={order.payFen}
        status={order.status}
        mock={config.paymentProvider === 'mock'}
        alipay={config.alipayEnabled}
        suggested={inWechat ? 'jsapi' : 'h5'}
      />
    </>
  )
}
