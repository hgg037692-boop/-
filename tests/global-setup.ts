import { execSync } from 'node:child_process'
import { rmSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const databaseFile = path.join(root, 'prisma', 'test.db')
const databaseUrl = `file:${databaseFile}`

export default function setup() {
  rmSync(databaseFile, { force: true })
  rmSync(`${databaseFile}-journal`, { force: true })
  execSync('npx prisma migrate deploy', {
    stdio: 'inherit',
    cwd: root,
    env: { ...process.env, DATABASE_URL: databaseUrl },
  })
}
