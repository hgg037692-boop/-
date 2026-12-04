import { defineConfig } from 'vitest/config'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.dirname(fileURLToPath(import.meta.url))
const databaseUrl = `file:${path.join(root, 'prisma', 'test.db')}`

export default defineConfig({
  test: {
    environment: 'node',
    fileParallelism: false,
    maxWorkers: 1,
    testTimeout: 30000,
    hookTimeout: 30000,
    globalSetup: './tests/global-setup.ts',
    env: {
      DATABASE_URL: databaseUrl,
      SESSION_SECRET: 'test-session-secret-32-characters-min',
      PAYMENT_PROVIDER: 'mock',
      PAYMENT_MOCK_SECRET: 'test-mock-secret',
      WECHAT_OAUTH_MOCK: 'true',
      NODE_ENV: 'test',
      REFUND_WINDOW_DAYS: '7',
      COOKIE_SECURE: 'false',
      TRUST_PROXY: 'true',
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
})
