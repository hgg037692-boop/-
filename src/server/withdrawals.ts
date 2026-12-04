import { prisma } from './db'
import { AppError } from './errors'
import { recordAudit } from './audit'
import { settleDueCommissions } from './orders'

export async function commissionBalance(userId: string): Promise<{
  pendingFen: number
  settledFen: number
  reservedFen: number
  availableFen: number
}> {
  await settleDueCommissions()
  const [pending, settled, reserved] = await Promise.all([
    prisma.commission.aggregate({
      where: { beneficiaryId: userId, status: 'PENDING' },
      _sum: { amountFen: true },
    }),
    prisma.commission.aggregate({
      where: { beneficiaryId: userId, status: 'SETTLED' },
      _sum: { amountFen: true },
    }),
    prisma.withdrawal.aggregate({
      where: { userId, status: { in: ['PENDING', 'APPROVED', 'PAID'] } },
      _sum: { amountFen: true },
    }),
  ])
  const pendingFen = pending._sum.amountFen ?? 0
  const settledFen = settled._sum.amountFen ?? 0
  const reservedFen = reserved._sum.amountFen ?? 0
  return {
    pendingFen,
    settledFen,
    reservedFen,
    availableFen: settledFen - reservedFen,
  }
}

export async function requestWithdrawal(input: {
  userId: string
  amountFen: number
  accountName: string
  accountNo: string
  ip?: string | null
}) {
  if (input.amountFen < 100) throw new AppError(400, '最低提现 1 元')
  await settleDueCommissions()
  return prisma.$transaction(async (tx) => {
    const withdrawal = await tx.withdrawal.create({
      data: {
        userId: input.userId,
        amountFen: input.amountFen,
        status: 'PENDING',
        channel: 'MANUAL',
        accountName: input.accountName,
        accountNo: input.accountNo,
      },
    })
    const settled = await tx.commission.aggregate({
      where: { beneficiaryId: input.userId, status: 'SETTLED' },
      _sum: { amountFen: true },
    })
    const reserved = await tx.withdrawal.aggregate({
      where: { userId: input.userId, status: { in: ['PENDING', 'APPROVED', 'PAID'] } },
      _sum: { amountFen: true },
    })
    if ((settled._sum.amountFen ?? 0) < (reserved._sum.amountFen ?? 0)) {
      throw new AppError(400, '可提现余额不足')
    }
    await recordAudit(tx, {
      actorId: input.userId,
      action: 'WITHDRAWAL_REQUEST',
      targetType: 'Withdrawal',
      targetId: withdrawal.id,
      amountFen: input.amountFen,
      detail: { accountTail: input.accountNo.slice(-4) },
      ip: input.ip,
    })
    return withdrawal
  })
}

export async function reviewWithdrawal(input: {
  id: string
  actorId: string
  action: 'approve' | 'reject' | 'pay'
  note?: string
  ip?: string | null
}) {
  const current = await prisma.withdrawal.findUnique({ where: { id: input.id } })
  if (!current) throw new AppError(404, '提现单不存在')
  if (input.action === 'approve' && current.status !== 'PENDING') throw new AppError(400, '当前状态不可审核')
  if (input.action === 'reject' && current.status !== 'PENDING') throw new AppError(400, '当前状态不可驳回')
  if (input.action === 'pay' && current.status !== 'APPROVED') throw new AppError(400, '请先审核通过，再登记人工打款')
  const status = input.action === 'approve' ? 'APPROVED' : input.action === 'reject' ? 'REJECTED' : 'PAID'
  const updated = await prisma.withdrawal.update({
    where: { id: current.id },
    data: {
      status,
      reviewNote: input.note?.trim() ?? '',
      reviewedBy: input.actorId,
      reviewedAt: new Date(),
    },
  })
  await recordAudit(prisma, {
    actorId: input.actorId,
    action: input.action === 'approve' ? 'WITHDRAWAL_APPROVE' : input.action === 'reject' ? 'WITHDRAWAL_REJECT' : 'WITHDRAWAL_PAID',
    targetType: 'Withdrawal',
    targetId: current.id,
    amountFen: current.amountFen,
    detail: { note: input.note ?? '', manual: true },
    ip: input.ip,
  })
  return updated
}
