import { route } from '@/server/http'
import { handlePaymentNotify } from '@/server/payments'

export const dynamic = 'force-dynamic'

export const POST = route(
  { rate: { limit: 120, windowMs: 60_000, key: 'pay-notify' } },
  async ({ req, params }) => {
    const raw = await req.text()
    const headers: Record<string, string> = {}
    req.headers.forEach((value, key) => {
      headers[key] = value
    })
    const result = await handlePaymentNotify(params.provider, headers, raw)
    return new Response(result.ack.body, {
      status: result.ack.status,
      headers: { 'content-type': result.ack.contentType },
    })
  },
)
