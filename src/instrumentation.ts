export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return
  if (process.env.NEXT_PHASE === 'phase-production-build') return
  const { assertProductionConfig } = await import('./server/config')
  assertProductionConfig()
  const { startBackgroundJobs } = await import('./server/jobs')
  startBackgroundJobs()
}
