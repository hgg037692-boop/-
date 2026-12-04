import { RegisterForm } from '@/components/auth-forms'

export const metadata = { title: '注册' }

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ invite?: string }> }) {
  const sp = await searchParams
  return (
    <>
      <h1>注册</h1>
      <RegisterForm invite={sp.invite} />
      <p className="muted" style={{ marginTop: 14, textAlign: 'center' }}>
        已有账号？ <a className="linkish" href="/login">去登录</a>
      </p>
    </>
  )
}
