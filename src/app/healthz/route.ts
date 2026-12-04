import { prisma } from '@/server/db'
import { log } from '@/server/logger'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    await prisma.$queryRawUnsafe('SELECT 1')
    return Response.json({ ok: true, service: 'zhantuan-qumai' })
  } catch (error) {
    log('error', 'healthz_failed', { message: error instanceof Error ? error.message : String(error) })
    return Response.json({ ok: false, service: 'zhantuan-qumai' }, { status: 503 })
  }
}
