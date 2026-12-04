import { settleDueCommissions } from './orders'
import { prisma } from './db'
import { log } from './logger'

let started = false

export function startBackgroundJobs(): void {
  if (started) return
  started = true
  const timer = setInterval(() => {
    settleDueCommissions()
      .then((count) => {
        if (count > 0) log('info', 'commissions_settled', { count })
      })
      .catch((error: unknown) => {
        log('error', 'settle_failed', { message: error instanceof Error ? error.message : String(error) })
      })
    prisma.session
      .deleteMany({ where: { expiresAt: { lt: new Date() } } })
      .catch(() => undefined)
  }, 10 * 60 * 1000)
  timer.unref?.()
  log('info', 'jobs_started', { intervalMs: 10 * 60 * 1000 })
}
