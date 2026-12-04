import { clientIp, json, requestOrigin, route } from '@/server/http'
import { initiatePayment } from '@/server/payments'
import { payCreateSchema, readJson } from '@/server/validators'

export const dynamic = 'force-dynamic'

export const POST = route({ auth: true, csrf: true }, async ({ req, user }) => {
  const body = await readJson(req, payCreateSchema)
  const payment = await initiatePayment({
    orderId: body.orderId,
    userId: user!.id,
    channel: body.channel,
    origin: requestOrigin(req),
    clientIp: clientIp(req),
  })
  return json({ payment })
})
