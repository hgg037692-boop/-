import { headers } from 'next/headers'

export async function pageOrigin(): Promise<string> {
  const headerList = await headers()
  const host = headerList.get('x-forwarded-host')?.split(',')[0]?.trim() || headerList.get('host') || 'localhost'
  const proto = headerList.get('x-forwarded-proto')?.split(',')[0]?.trim() || 'http'
  return `${proto}://${host}`
}
