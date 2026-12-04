import { inviteFromState, loginOrCreateWechatUser } from '@/server/auth-service'
import { AppError } from '@/server/errors'
import { readCookie, requestOrigin, route } from '@/server/http'
import { clearOauthStateCookie, createSession, sessionCookie } from '@/server/session'
import { exchangeWechatCode } from '@/server/wechat-oauth'

export const dynamic = 'force-dynamic'

export const GET = route({ rate: { limit: 30, windowMs: 60_000, key: 'wechat-callback' } }, async ({ req }) => {
  const url = new URL(req.url)
  const code = url.searchParams.get('code') || ''
  const state = url.searchParams.get('state') || ''
  const saved = readCookie(req, 'zt_oauth_state')
  if (!code || !state || !saved || saved !== state) throw new AppError(400, '微信登录状态已失效，请重试')
  const profile = await exchangeWechatCode(code)
  const user = await loginOrCreateWechatUser({
    openId: profile.openId,
    unionId: profile.unionId,
    nickname: profile.nickname,
    avatarUrl: profile.avatarUrl,
    inviteCode: inviteFromState(state),
  })
  const session = await createSession(user.id, req.headers.get('user-agent'))
  const headers = new Headers()
  headers.append('set-cookie', sessionCookie(session.token))
  headers.append('set-cookie', clearOauthStateCookie())
  headers.set('location', `${requestOrigin(req)}/`)
  return new Response(null, { status: 302, headers })
})
