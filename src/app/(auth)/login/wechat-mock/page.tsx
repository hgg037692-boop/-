import { redirect } from 'next/navigation'
import { WechatMockForm } from '@/components/auth-forms'
import { getConfig } from '@/server/config'

export const metadata = { title: '微信登录' }

export default async function WechatMockPage({ searchParams }: { searchParams: Promise<{ state?: string }> }) {
  if (!getConfig().wechatOauthMock) redirect('/login')
  const { state } = await searchParams
  if (!state) redirect('/login')
  return (
    <>
      <h1>微信登录</h1>
      <WechatMockForm state={state} />
    </>
  )
}
