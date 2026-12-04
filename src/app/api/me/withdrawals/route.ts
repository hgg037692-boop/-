import { clientIp, json, route } from '@/server/http'
import { requestWithdrawal } from '@/server/withdrawals'
import { readJson, withdrawalSchema } from '@/server/validators'

export const dynamic = 'force-dynamic'

export const POST = route({ auth: true, csrf: true }, async ({ req, user }) => {
  const body = await readJson(req, withdrawalSchema)
  const withdrawal = await requestWithdrawal({
    userId: user!.id,
    amountFen: body.amountFen,
    accountName: body.accountName,
    accountNo: body.accountNo,
    ip: clientIp(req),
  })
  return json({
    withdrawal: {
      id: withdrawal.id,
      amountFen: withdrawal.amountFen,
      status: withdrawal.status,
      accountName: withdrawal.accountName,
      accountTail: withdrawal.accountNo.slice(-4),
    },
  })
})
