import { newOauthState } from '@/server/auth-service'
import { getConfig } from '@/server/config'
import { AppError } from '@/server/errors'
import { requestOrigin, route } from '@/server/http'
import { oauthStateCookie } from '@/server/session'
import { buildOfficialAccountAuthUrl, buildQrAuthUrl } from '@/server/wechat-oauth'

export const dynamic = 'force-dynamic'

export const GET = route({ rate: { limit: 30, windowMs: 60_000, key: 'wechat-start' } }, async ({ req }) => {
  const url = new URL(req.url)
  const mode = url.searchParams.get('mode') === 'qr' ? 'qr' : 'h5'
  const state = newOauthState(url.searchParams.get('invite'))
  const config = getConfig()
  const origin = requestOrigin(req)
  const headers = new Headers()
  headers.append('set-cookie', oauthStateCookie(state))
  if (config.wechatOauthMock) {
    headers.set('location', `${origin}/login/wechat-mock?state=${encodeURIComponent(state)}`)
    return new Response(null, { status: 302, headers })
  }
  if (!config.wechatAppId || !config.wechatAppSecret) throw new AppError(500, '微信登录未配置 AppID 或密钥')
  const redirectUri = `${origin}/api/auth/wechat/callback`
  const location =
    mode === 'qr'
      ? buildQrAuthUrl(config.wechatAppId, redirectUri, state)
      : buildOfficialAccountAuthUrl(config.wechatAppId, redirectUri, state)
  headers.set('location', location)
  return new Response(null, { status: 302, headers })
})
