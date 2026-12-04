import { execSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(root)
process.env.SKIP_MIGRATE = '1'
process.env.HOST ||= '0.0.0.0'
process.env.PORT ||= '3000'

execSync('npx prisma db push --skip-generate --accept-data-loss', { stdio: 'inherit', env: process.env })
await import('./start.mjs')
