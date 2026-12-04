'use client'

import { useState } from 'react'
import { api } from './api-client'

export function LoginForm(props: { nextPath: string; wechatMock: boolean }) {
  const [account, setAccount] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState(false)

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setPending(true)
    setMessage('')
    try {
      const result = await api<{ next: string }>('/api/auth/login', {
        method: 'POST',
        body: { account, password, next: props.nextPath },
      })
      location.href = result.next || '/'
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '登录失败')
      setPending(false)
    }
  }

  const wechatHref = `/api/auth/wechat/start?mode=h5`
  return (
    <form onSubmit={submit}>
      <div className="field">
        <label htmlFor="account">用户名或手机号</label>
        <input id="account" value={account} onChange={(event) => setAccount(event.target.value)} autoComplete="username" required />
      </div>
      <div className="field">
        <label htmlFor="password">密码</label>
        <input id="password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" required />
      </div>
      <p className="help">{message}</p>
      <button className="btn btn-primary btn-block" disabled={pending} type="submit">登录</button>
      <div className="btn-row" style={{ marginTop: 10 }}>
        <a className="btn btn-ghost" href={wechatHref} style={{ textAlign: 'center' }}>{props.wechatMock ? '微信登录（模拟）' : '微信登录'}</a>
        <a className="btn btn-ghost" href="/api/auth/wechat/start?mode=qr" style={{ textAlign: 'center' }}>扫码登录</a>
      </div>
      <p className="muted" style={{ marginTop: 14, textAlign: 'center' }}>
        还没有账号？ <a className="linkish" href={`/register?next=${encodeURIComponent(props.nextPath)}`}>去注册</a>
      </p>
    </form>
  )
}

export function RegisterForm(props: { invite?: string }) {
  const [username, setUsername] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [nickname, setNickname] = useState('')
  const [inviteCode, setInviteCode] = useState(props.invite ?? '')
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState(false)

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setPending(true)
    setMessage('')
    try {
      await api('/api/auth/register', {
        method: 'POST',
        body: { username, phone, password, nickname: nickname || undefined, inviteCode: inviteCode || undefined },
      })
      location.href = '/'
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '注册失败')
      setPending(false)
    }
  }

  return (
    <form onSubmit={submit}>
      <div className="field">
        <label htmlFor="username">用户名</label>
        <input id="username" value={username} onChange={(event) => setUsername(event.target.value)} required />
      </div>
      <div className="field">
        <label htmlFor="phone">手机号</label>
        <input id="phone" inputMode="numeric" value={phone} onChange={(event) => setPhone(event.target.value)} required />
      </div>
      <div className="field">
        <label htmlFor="nickname">昵称</label>
        <input id="nickname" value={nickname} onChange={(event) => setNickname(event.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="password">密码</label>
        <input id="password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} required />
      </div>
      <div className="field">
        <label htmlFor="invite">邀请码（选填，仅绑定直接邀请人）</label>
        <input id="invite" value={inviteCode} onChange={(event) => setInviteCode(event.target.value)} />
      </div>
      <p className="help">{message}</p>
      <button className="btn btn-primary btn-block" disabled={pending} type="submit">注册并登录</button>
    </form>
  )
}

export function WechatMockForm(props: { state: string }) {
  const [nickname, setNickname] = useState('微信访客')
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState(false)

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setPending(true)
    try {
      await api('/api/auth/wechat/mock', { method: 'POST', body: { state: props.state, nickname } })
      location.href = '/'
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '登录失败')
      setPending(false)
    }
  }

  return (
    <form onSubmit={submit}>
      <p className="note">当前是模拟微信授权，不会连接微信服务器。配置 AppID 后将走官方 OAuth。</p>
      <div className="field" style={{ marginTop: 12 }}>
        <label htmlFor="nickname">微信昵称</label>
        <input id="nickname" value={nickname} onChange={(event) => setNickname(event.target.value)} required />
      </div>
      <p className="help">{message}</p>
      <button className="btn btn-primary btn-block" disabled={pending} type="submit">使用该微信身份进入</button>
    </form>
  )
}

export function LogoutButton() {
  return (
    <button
      className="btn btn-ghost btn-block"
      type="button"
      onClick={async () => {
        await api('/api/auth/logout', { method: 'POST', body: {} })
        location.href = '/'
      }}
    >
      退出登录
    </button>
  )
}
