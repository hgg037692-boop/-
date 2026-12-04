import { getConfig } from './config'
import { AppError } from './errors'

export function buildOfficialAccountAuthUrl(appId: string, redirectUri: string, state: string): string {
  const url = new URL('https://open.weixin.qq.com/connect/oauth2/authorize')
  url.searchParams.set('appid', appId)
  url.searchParams.set('redirect_uri', redirectUri)
  url.searchParams.set('response_type', 'code')
  url.searchParams.set('scope', 'snsapi_userinfo')
  url.searchParams.set('state', state)
  return `${url.toString()}#wechat_redirect`
}

export function buildQrAuthUrl(appId: string, redirectUri: string, state: string): string {
  const url = new URL('https://open.weixin.qq.com/connect/qrconnect')
  url.searchParams.set('appid', appId)
  url.searchParams.set('redirect_uri', redirectUri)
  url.searchParams.set('response_type', 'code')
  url.searchParams.set('scope', 'snsapi_login')
  url.searchParams.set('state', state)
  return `${url.toString()}#wechat_redirect`
}

export async function exchangeWechatCode(code: string): Promise<{
  openId: string
  unionId: string | null
  nickname: string
  avatarUrl: string | null
}> {
  const config = getConfig()
  if (!config.wechatAppId || !config.wechatAppSecret) throw new AppError(500, '微信登录未配置')
  const tokenUrl = new URL('https://api.weixin.qq.com/sns/oauth2/access_token')
  tokenUrl.searchParams.set('appid', config.wechatAppId)
  tokenUrl.searchParams.set('secret', config.wechatAppSecret)
  tokenUrl.searchParams.set('code', code)
  tokenUrl.searchParams.set('grant_type', 'authorization_code')
  const tokenResponse = await fetch(tokenUrl)
  const token = (await tokenResponse.json()) as {
    access_token?: string
    openid?: string
    unionid?: string
    errmsg?: string
  }
  if (!token.access_token || !token.openid) {
    throw new AppError(401, token.errmsg || '微信授权失败')
  }
  const infoUrl = new URL('https://api.weixin.qq.com/sns/userinfo')
  infoUrl.searchParams.set('access_token', token.access_token)
  infoUrl.searchParams.set('openid', token.openid)
  infoUrl.searchParams.set('lang', 'zh_CN')
  const infoResponse = await fetch(infoUrl)
  const info = (await infoResponse.json()) as { nickname?: string; headimgurl?: string; unionid?: string }
  return {
    openId: token.openid,
    unionId: token.unionid || info.unionid || null,
    nickname: info.nickname || '微信用户',
    avatarUrl: info.headimgurl || null,
  }
}
