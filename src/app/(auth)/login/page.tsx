import { LoginForm } from '@/components/auth-forms'
import { getConfig } from '@/server/config'

export const metadata = { title: '登录' }

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const sp = await searchParams
  const nextPath = sp.next && sp.next.startsWith('/') && !sp.next.startsWith('//') ? sp.next : '/'
  return (
    <>
      <h1>登录</h1>
      <LoginForm nextPath={nextPath} wechatMock={getConfig().wechatOauthMock} />
    </>
  )
}
