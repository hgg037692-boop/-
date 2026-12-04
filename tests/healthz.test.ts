import { describe, expect, it } from 'vitest'
import { GET } from '../src/app/healthz/route'

describe('健康检查', () => {
  it('数据库可用时返回 ok', async () => {
    const response = await GET()
    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toMatchObject({ ok: true, service: 'zhantuan-qumai' })
  })
})
