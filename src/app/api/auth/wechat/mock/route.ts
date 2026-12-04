import { inviteFromState, loginOrCreateWechatUser } from '@/server/auth-service'
import { getConfig } from '@/server/config'
import { AppError } from '@/server/errors'
import { json, readCookie, requestOrigin, route } from '@/server/http'
import { clearOauthStateCookie, createSession, sessionCookie } from '@/server/session'
import { readJson, wechatMockSchema } from '@/server/validators'

export const dynamic = 'force-dynamic'

export const POST = route(
  { origin: true, rate: { limit: 20, windowMs: 10 * 60 * 1000, key: 'wechat-mock' } },
  async ({ req }) => {
    if (!getConfig().wechatOauthMock) throw new AppError(403, '模拟微信登录未开启')
    const body = await readJson(req, wechatMockSchema)
    const saved = readCookie(req, 'zt_oauth_state')
    if (!saved || saved !== body.state) throw new AppError(400, '登录状态已失效，请从登录页重新进入')
    const nickname = body.nickname?.trim() || '微信访客'
    const openId = `mock_${Buffer.from(nickname).toString('hex').slice(0, 24)}`
    const user = await loginOrCreateWechatUser({
      openId,
      nickname,
      inviteCode: inviteFromState(body.state),
    })
    const session = await createSession(user.id, req.headers.get('user-agent'))
    const headers = new Headers()
    headers.append('set-cookie', sessionCookie(session.token))
    headers.append('set-cookie', clearOauthStateCookie())
    return json({ ok: true, next: `${requestOrigin(req)}/` }, 200, headers)
  },
)
