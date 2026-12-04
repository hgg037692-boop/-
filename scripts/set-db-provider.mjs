import { readFileSync, writeFileSync } from 'node:fs'

const provider = process.argv[2]
if (provider !== 'sqlite' && provider !== 'postgresql') {
  console.error('usage: node scripts/set-db-provider.mjs sqlite|postgresql')
  process.exit(1)
}
const file = 'prisma/schema.prisma'
const source = readFileSync(file, 'utf8')
const next = source.replace(/provider\s*=\s*"(sqlite|postgresql)"/, `provider = "${provider}"`)
writeFileSync(file, next)
console.log(`database provider set to ${provider}`)
