import { randomBytes } from 'node:crypto'
import { prisma } from './db'
import { AppError } from './errors'
import { dummyPasswordHash, hashPassword, verifyPassword } from './password'
import { recordAudit } from './audit'

const INVITE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export function generateInviteCode(): string {
  const bytes = randomBytes(8)
  let code = ''
  for (const byte of bytes) code += INVITE_ALPHABET[byte % INVITE_ALPHABET.length]
  return code
}

export async function createInviteCode(): Promise<string> {
  for (let i = 0; i < 6; i += 1) {
    const code = generateInviteCode()
    const exists = await prisma.user.findUnique({ where: { inviteCode: code }, select: { id: true } })
    if (!exists) return code
  }
  throw new AppError(500, '邀请码生成失败，请重试')
}

export async function registerUser(input: {
  username: string
  phone: string
  password: string
  nickname?: string
  inviteCode?: string
}): Promise<{ id: string }> {
  const usernameTaken = await prisma.user.findUnique({ where: { username: input.username }, select: { id: true } })
  if (usernameTaken) throw new AppError(409, '用户名已被占用')
  const phoneTaken = await prisma.user.findUnique({ where: { phone: input.phone }, select: { id: true } })
  if (phoneTaken) throw new AppError(409, '手机号已注册')

  let referrerId: string | null = null
  const invite = input.inviteCode?.trim()
  if (invite) {
    const referrer = await prisma.user.findUnique({ where: { inviteCode: invite.toUpperCase() } })
    if (!referrer) throw new AppError(400, '邀请码无效')
    referrerId = referrer.id
  }

  const user = await prisma.user.create({
    data: {
      username: input.username,
      phone: input.phone,
      passwordHash: await hashPassword(input.password),
      nickname: input.nickname?.trim() || input.username,
      inviteCode: await createInviteCode(),
      referrerId,
      role: 'USER',
    },
  })
  return { id: user.id }
}

export async function authenticate(account: string, password: string): Promise<{ id: string }> {
  const user = await prisma.user.findFirst({
    where: { OR: [{ username: account }, { phone: account }] },
  })
  const hash = user?.passwordHash || (await dummyPasswordHash())
  const ok = await verifyPassword(password, hash)
  if (!user || !user.passwordHash || !ok) throw new AppError(401, '账号或密码错误')
  return { id: user.id }
}

export async function loginOrCreateWechatUser(input: {
  openId: string
  unionId?: string | null
  nickname: string
  avatarUrl?: string | null
  inviteCode?: string | null
}): Promise<{ id: string; created: boolean }> {
  const existing = await prisma.user.findUnique({ where: { wechatOpenId: input.openId } })
  if (existing) {
    if (input.nickname && existing.nickname !== input.nickname) {
      await prisma.user.update({
        where: { id: existing.id },
        data: { nickname: input.nickname, avatarUrl: input.avatarUrl ?? existing.avatarUrl },
      })
    }
    return { id: existing.id, created: false }
  }

  let referrerId: string | null = null
  const invite = input.inviteCode?.trim()
  if (invite) {
    const referrer = await prisma.user.findUnique({ where: { inviteCode: invite.toUpperCase() } })
    if (referrer) referrerId = referrer.id
  }

  const user = await prisma.user.create({
    data: {
      wechatOpenId: input.openId,
      wechatUnionId: input.unionId || null,
      nickname: input.nickname.slice(0, 20) || '微信用户',
      avatarUrl: input.avatarUrl || null,
      inviteCode: await createInviteCode(),
      referrerId,
      role: 'USER',
    },
  })
  return { id: user.id, created: true }
}

export async function changeUserRole(actorId: string, userId: string, role: string, ip?: string | null) {
  if (actorId === userId && role !== 'ADMIN') {
    const admins = await prisma.user.count({ where: { role: 'ADMIN' } })
    if (admins <= 1) throw new AppError(400, '至少保留一名管理员')
  }
  const user = await prisma.user.update({ where: { id: userId }, data: { role } })
  await recordAudit(prisma, {
    actorId,
    action: 'USER_ROLE',
    targetType: 'User',
    targetId: userId,
    detail: { role },
    ip,
  })
  return user
}

export function newOauthState(inviteCode?: string | null): string {
  const nonce = randomBytes(16).toString('base64url')
  const invite = (inviteCode ?? '').trim().toUpperCase()
  return invite ? `${nonce}.${invite}` : nonce
}

export function inviteFromState(state: string): string | null {
  const parts = state.split('.')
  if (parts.length < 2) return null
  return parts.slice(1).join('.') || null
}
