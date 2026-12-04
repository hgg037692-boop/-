import type { Prisma, PrismaClient } from '@prisma/client'

type Db = Prisma.TransactionClient | PrismaClient

export async function recordAudit(
  db: Db,
  entry: {
    actorId?: string | null
    action: string
    targetType: string
    targetId: string
    amountFen?: number | null
    detail?: Record<string, unknown>
    ip?: string | null
  },
): Promise<void> {
  await db.auditLog.create({
    data: {
      actorId: entry.actorId ?? null,
      action: entry.action,
      targetType: entry.targetType,
      targetId: entry.targetId,
      amountFen: entry.amountFen ?? null,
      detail: JSON.stringify(entry.detail ?? {}),
      ip: entry.ip ?? null,
    },
  })
}
