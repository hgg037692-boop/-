import { AppError, toErrorResponse } from './errors'
import { getUserByRequest, type AuthContext } from './session'
import { can, type Permission } from './rbac'
import { getConfig } from './config'
import { log } from './logger'

type Bucket = { tokens: number; updated: number }
const buckets = new Map<string, Bucket>()

export function rateLimit(key: string, limit: number, windowMs: number): { ok: boolean; remaining: number } {
  const now = Date.now()
  if (buckets.size > 20000) buckets.clear()
  const bucket = buckets.get(key)
  if (!bucket || now - bucket.updated >= windowMs) {
    buckets.set(key, { tokens: limit - 1, updated: now })
    return { ok: true, remaining: limit - 1 }
  }
  if (bucket.tokens <= 0) return { ok: false, remaining: 0 }
  bucket.tokens -= 1
  return { ok: true, remaining: bucket.tokens }
}

export function resetRateLimits(): void {
  buckets.clear()
}

export function clientIp(req: Request): string {
  if (getConfig().trustProxy) {
    const forwarded = req.headers.get('x-forwarded-for')
    if (forwarded) return forwarded.split(',')[0]?.trim().slice(0, 64) || 'unknown'
    const real = req.headers.get('x-real-ip')
    if (real) return real.trim().slice(0, 64)
  }
  return 'local'
}

export function requestOrigin(req: Request): string {
  const url = new URL(req.url)
  const forwardedHost = req.headers.get('x-forwarded-host')?.split(',')[0]?.trim()
  const host = forwardedHost || req.headers.get('host') || url.host
  const forwardedProto = req.headers.get('x-forwarded-proto')?.split(',')[0]?.trim()
  const proto = forwardedProto || url.protocol.replace(':', '')
  return `${proto}://${host}`
}

export function assertSameOrigin(req: Request): void {
  const expected = requestOrigin(req)
  const origin = req.headers.get('origin')
  if (origin) {
    if (origin !== expected) throw new AppError(403, '来源校验失败')
    return
  }
  const referer = req.headers.get('referer')
  if (!referer || !referer.startsWith(expected)) throw new AppError(403, '来源校验失败')
}

export function readCookie(req: Request, name: string): string | null {
  const raw = req.headers.get('cookie')
  if (!raw) return null
  for (const part of raw.split(';')) {
    const [key, ...rest] = part.trim().split('=')
    if (key === name) return decodeURIComponent(rest.join('='))
  }
  return null
}

export function json(data: unknown, status = 200, extra?: HeadersInit): Response {
  const headers = new Headers(extra)
  if (!headers.has('content-type')) headers.set('content-type', 'application/json; charset=utf-8')
  return new Response(JSON.stringify(data), { status, headers })
}

type HandlerCtx = {
  req: Request
  user: AuthContext['user'] | null
  csrfToken: string | null
  params: Record<string, string>
}

type RouteOptions = {
  auth?: boolean
  permission?: Permission
  csrf?: boolean
  origin?: boolean
  rate?: { limit: number; windowMs: number; key?: string }
}

type RouteContext = { params: Promise<Record<string, string>> }

async function resolveParams(ctx: RouteContext): Promise<Record<string, string>> {
  const value = await ctx.params
  return value ?? {}
}

export function route(
  options: RouteOptions,
  handler: (ctx: HandlerCtx) => Promise<Response> | Response,
) {
  return async (req: Request, ctx: RouteContext): Promise<Response> => {
    const started = Date.now()
    const path = safePath(req)
    try {
      if (options.rate) {
        const result = rateLimit(
          `${options.rate.key ?? req.method}:${path}:${clientIp(req)}`,
          options.rate.limit,
          options.rate.windowMs,
        )
        if (!result.ok) throw new AppError(429, '操作太频繁，请稍后再试')
      }
      if (options.origin || options.csrf) assertSameOrigin(req)

      let auth: AuthContext | null = null
      if (options.auth || options.permission || options.csrf) {
        auth = await getUserByRequest(req)
      }
      if ((options.auth || options.permission) && !auth) throw new AppError(401, '请先登录')
      if (options.permission && auth && !can(auth.user.role, options.permission)) {
        throw new AppError(403, '没有权限')
      }
      if (options.csrf) {
        const header = req.headers.get('x-csrf-token')
        if (!auth || !header || header !== auth.session.csrfToken) {
          throw new AppError(403, '安全校验失败，请刷新页面后重试')
        }
      }

      const response = await handler({
        req,
        user: auth?.user ?? null,
        csrfToken: auth?.session.csrfToken ?? null,
        params: await resolveParams(ctx),
      })
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        log('info', 'api', {
          method: req.method,
          path,
          status: response.status,
          ms: Date.now() - started,
          userId: auth?.user.id,
        })
      }
      return response
    } catch (error) {
      const response = toErrorResponse(error)
      log(response.status >= 500 ? 'error' : 'warn', 'api_error', {
        method: req.method,
        path,
        status: response.status,
        ms: Date.now() - started,
        message: error instanceof Error ? error.message : String(error),
      })
      return response
    }
  }
}

function safePath(req: Request): string {
  try {
    return new URL(req.url).pathname
  } catch {
    return ''
  }
}

export function safeNextPath(next: string | null | undefined): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.includes('\\')) return '/'
  return next
}
