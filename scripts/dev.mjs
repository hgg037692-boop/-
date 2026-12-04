import { execSync, spawn } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(root)
process.env.DATABASE_URL ||= 'file:./dev.db'
process.env.SESSION_SECRET ||= 'dev-only-session-secret-change-me-32'
process.env.PAYMENT_PROVIDER ||= 'mock'
process.env.PAYMENT_MOCK_SECRET ||= 'dev-mock-pay-secret'
process.env.WECHAT_OAUTH_MOCK ||= 'true'
process.env.COOKIE_SECURE ||= 'false'
process.env.TRUST_PROXY ||= 'true'
process.env.HOST ||= '0.0.0.0'
process.env.PORT ||= '3000'

execSync('npx prisma generate', { stdio: 'inherit', env: process.env })
execSync('npx prisma migrate deploy', { stdio: 'inherit', env: process.env })
execSync('npx prisma db seed', { stdio: 'inherit', env: process.env })

const nextBin = path.join(root, 'node_modules', 'next', 'dist', 'bin', 'next')
const child = spawn(process.execPath, [nextBin, 'dev', '-H', process.env.HOST, '-p', String(process.env.PORT)], {
  stdio: 'inherit',
  env: process.env,
})
child.on('exit', (code) => process.exit(code ?? 0))
process.on('SIGINT', () => child.kill('SIGINT'))
process.on('SIGTERM', () => child.kill('SIGTERM'))
