'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { yuanToFen } from '@/domain/commerce'
import { api } from './api-client'

export function CopyLink(props: { value: string }) {
  const [message, setMessage] = useState('长按或复制')
  return (
    <div>
      <p className="mono">{props.value}</p>
      <button
        className="btn btn-ghost btn-block"
        style={{ marginTop: 8 }}
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(props.value)
            setMessage('已复制')
          } catch {
            setMessage('请长按上方链接复制')
          }
        }}
      >
        {message}
      </button>
    </div>
  )
}

export function WithdrawForm(props: { availableFen: number }) {
  const router = useRouter()
  const [amount, setAmount] = useState('')
  const [accountName, setAccountName] = useState('')
  const [accountNo, setAccountNo] = useState('')
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState(false)

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    const amountFen = yuanToFen(amount)
    if (!amountFen) {
      setMessage('请输入正确金额，最低 1 元')
      return
    }
    setPending(true)
    setMessage('')
    try {
      await api('/api/me/withdrawals', { method: 'POST', body: { amountFen, accountName, accountNo } })
      setAmount('')
      setMessage('已提交，等待人工审核')
      router.refresh()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '提交失败')
    } finally {
      setPending(false)
    }
  }

  return (
    <form onSubmit={submit}>
      <div className="field">
        <label htmlFor="amount">提现金额（元）</label>
        <input id="amount" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="1.00" />
      </div>
      <div className="field">
        <label htmlFor="accountName">收款人</label>
        <input id="accountName" value={accountName} onChange={(event) => setAccountName(event.target.value)} required />
      </div>
      <div className="field">
        <label htmlFor="accountNo">收款账号</label>
        <input id="accountNo" value={accountNo} onChange={(event) => setAccountNo(event.target.value)} required />
      </div>
      <p className="muted">可提现以已结算佣金为准。提交后由管理员人工打款，系统不会自动出款。当前可提现上限已在上方显示。</p>
      <p className="help">{message}</p>
      <button className="btn btn-primary btn-block" type="submit" disabled={pending || props.availableFen < 100}>申请提现</button>
    </form>
  )
}
