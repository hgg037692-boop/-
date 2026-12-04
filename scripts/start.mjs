import { execSync, spawn } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(root)
process.env.DATABASE_URL ||= 'file:./dev.db'
process.env.HOST ||= '0.0.0.0'
process.env.HOSTNAME = process.env.HOST
process.env.PORT ||= '3000'

if (process.env.SKIP_MIGRATE !== '1') {
  execSync('npx prisma migrate deploy', { stdio: 'inherit', env: process.env })
}
if (process.env.SEED_ON_START === 'true') {
  execSync('npx prisma db seed', { stdio: 'inherit', env: process.env })
}

const port = String(process.env.PORT)
const host = String(process.env.HOST)
console.log(JSON.stringify({ time: new Date().toISOString(), level: 'info', msg: 'starting', host, port }))
const nextBin = path.join(root, 'node_modules', 'next', 'dist', 'bin', 'next')
const child = spawn(process.execPath, [nextBin, 'start', '-H', host, '-p', port], {
  stdio: 'inherit',
  env: process.env,
})
child.on('exit', (code) => process.exit(code ?? 0))
process.on('SIGINT', () => child.kill('SIGINT'))
process.on('SIGTERM', () => child.kill('SIGTERM'))
