import { describe, expect, it } from 'vitest'
import { can, isStaff } from '../src/server/rbac'

describe('后台角色', () => {
  it('运营可发货但不能退款，财务相反，会员不能进资金操作', () => {
    expect(can('USER', 'order:refund')).toBe(false)
    expect(can('USER', 'product:write')).toBe(false)
    expect(isStaff('USER')).toBe(false)
    expect(can('OPERATOR', 'order:ship')).toBe(true)
    expect(can('OPERATOR', 'order:refund')).toBe(false)
    expect(can('OPERATOR', 'withdrawal:review')).toBe(false)
    expect(can('FINANCE', 'order:refund')).toBe(true)
    expect(can('FINANCE', 'order:ship')).toBe(false)
    expect(can('FINANCE', 'audit:read')).toBe(true)
    expect(can('ADMIN', 'user:role')).toBe(true)
    expect(can('ADMIN', 'commission:settle')).toBe(true)
  })
})
