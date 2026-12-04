import { json, route } from '@/server/http'
import { mockCompletePayment } from '@/server/payments'
import { z } from 'zod'
import { readJson } from '@/server/validators'

export const dynamic = 'force-dynamic'

export const POST = route({ auth: true, csrf: true }, async ({ req, user }) => {
  const body = await readJson(req, z.object({ orderId: z.string().min(1) }))
  const result = await mockCompletePayment(body.orderId, user!.id)
  return json({ ok: true, alreadyProcessed: result.alreadyProcessed })
})
