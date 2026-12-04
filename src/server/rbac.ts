export const PERMISSIONS = [
  'product:write',
  'order:read',
  'order:ship',
  'order:refund',
  'user:read',
  'user:role',
  'commission:read',
  'commission:settle',
  'withdrawal:review',
  'audit:read',
] as const

export type Permission = (typeof PERMISSIONS)[number]

const ROLE_PERMISSIONS: Record<string, readonly Permission[] | '*'> = {
  USER: [],
  OPERATOR: ['product:write', 'order:read', 'order:ship', 'user:read'],
  FINANCE: ['order:read', 'order:refund', 'user:read', 'commission:read', 'commission:settle', 'withdrawal:review', 'audit:read'],
  ADMIN: '*',
}

export function can(role: string, permission: Permission): boolean {
  const granted = ROLE_PERMISSIONS[role]
  if (!granted) return false
  if (granted === '*') return true
  return granted.includes(permission)
}

export function isStaff(role: string): boolean {
  return role === 'ADMIN' || role === 'OPERATOR' || role === 'FINANCE'
}

export function permissionsFor(role: string): Permission[] {
  const granted = ROLE_PERMISSIONS[role]
  if (!granted) return []
  if (granted === '*') return [...PERMISSIONS]
  return [...granted]
}
