import { createHash, randomBytes } from 'node:crypto'
import { prisma } from './db'
import { getConfig } from './config'
import { readCookie } from './http'
import type { User } from '@prisma/client'

export type AuthContext = {
  user: User
  session: { id: string; csrfToken: string; expiresAt: Date }
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

export async function createSession(userId: string, userAgent?: string | null): Promise<{ token: string; csrfToken: string }> {
  const token = randomBytes(32).toString('base64url')
  const csrfToken = randomBytes(24).toString('base64url')
  const config = getConfig()
  const expiresAt = new Date(Date.now() + config.sessionTtlDays * 86_400_000)
  await prisma.session.create({
    data: {
      userId,
      tokenHash: hashToken(token),
      csrfToken,
      expiresAt,
      userAgent: userAgent?.slice(0, 200),
    },
  })
  return { token, csrfToken }
}

export function sessionCookie(token: string): string {
  const config = getConfig()
  const parts = [
    `zt_session=${encodeURIComponent(token)}`,
    'HttpOnly',
    'Path=/',
    'SameSite=Lax',
    `Max-Age=${config.sessionTtlDays * 86_400}`,
  ]
  if (config.cookieSecure) parts.push('Secure')
  return parts.join('; ')
}

export function clearSessionCookie(): string {
  const config = getConfig()
  const parts = ['zt_session=', 'HttpOnly', 'Path=/', 'SameSite=Lax', 'Max-Age=0']
  if (config.cookieSecure) parts.push('Secure')
  return parts.join('; ')
}

export function oauthStateCookie(state: string): string {
  const config = getConfig()
  const parts = [
    `zt_oauth_state=${encodeURIComponent(state)}`,
    'HttpOnly',
    'Path=/',
    'SameSite=Lax',
    'Max-Age=600',
  ]
  if (config.cookieSecure) parts.push('Secure')
  return parts.join('; ')
}

export function clearOauthStateCookie(): string {
  const config = getConfig()
  const parts = ['zt_oauth_state=', 'HttpOnly', 'Path=/', 'SameSite=Lax', 'Max-Age=0']
  if (config.cookieSecure) parts.push('Secure')
  return parts.join('; ')
}

export async function getUserBySessionToken(token: string): Promise<AuthContext | null> {
  const session = await prisma.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: true },
  })
  if (!session) return null
  if (session.expiresAt.getTime() < Date.now()) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => undefined)
    return null
  }
  return {
    user: session.user,
    session: { id: session.id, csrfToken: session.csrfToken, expiresAt: session.expiresAt },
  }
}

export async function getUserByRequest(req: Request): Promise<AuthContext | null> {
  const token = readCookie(req, 'zt_session')
  if (!token) return null
  return getUserBySessionToken(token)
}

export async function destroySession(token: string | null): Promise<void> {
  if (!token) return
  await prisma.session.deleteMany({ where: { tokenHash: hashToken(token) } })
}
