import { cache } from 'react'
import { cookies } from 'next/headers'
import { getUserBySessionToken } from './session'
import { tierForSpend, tierProgress } from '@/domain/commerce'
import type { User } from '@prisma/client'

export const getAuthContext = cache(async () => {
  const jar = await cookies()
  const token = jar.get('zt_session')?.value
  if (!token) return { user: null as User | null, csrfToken: '' }
  const found = await getUserBySessionToken(token)
  if (!found) return { user: null as User | null, csrfToken: '' }
  return { user: found.user, csrfToken: found.session.csrfToken }
})

export function presentUser(user: User) {
  const progress = tierProgress(user.paidSpendFen)
  return {
    id: user.id,
    username: user.username,
    phone: user.phone,
    nickname: user.nickname,
    role: user.role,
    inviteCode: user.inviteCode,
    paidSpendFen: user.paidSpendFen,
    tier: tierForSpend(user.paidSpendFen),
    progress,
  }
}
