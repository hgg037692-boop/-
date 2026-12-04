import { clientIp, json, route } from '@/server/http'
import { reviewWithdrawal } from '@/server/withdrawals'
import { readJson, withdrawalReviewSchema } from '@/server/validators'

export const dynamic = 'force-dynamic'

export const POST = route({ auth: true, csrf: true, permission: 'withdrawal:review' }, async ({ req, user, params }) => {
  const body = await readJson(req, withdrawalReviewSchema)
  const withdrawal = await reviewWithdrawal({
    id: params.id,
    actorId: user!.id,
    action: body.action,
    note: body.note,
    ip: clientIp(req),
  })
  return json({ withdrawal })
})