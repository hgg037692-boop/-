type Level = 'debug' | 'info' | 'warn' | 'error'

const order: Record<Level, number> = { debug: 10, info: 20, warn: 30, error: 40 }
const secretKey = /password|secret|token|authorization|private|apiV3|cert/i

function redact(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redact)
  if (value && typeof value === 'object') {
    const output: Record<string, unknown> = {}
    for (const [key, inner] of Object.entries(value as Record<string, unknown>)) {
      output[key] = secretKey.test(key) ? '[redacted]' : redact(inner)
    }
    return output
  }
  return value
}

export function log(level: Level, msg: string, fields?: Record<string, unknown>): void {
  const threshold = (process.env.LOG_LEVEL as Level) || 'info'
  if (order[level] < (order[threshold] ?? 20)) return
  const line = {
    time: new Date().toISOString(),
    level,
    msg,
    ...(fields ? (redact(fields) as Record<string, unknown>) : {}),
  }
  const text = JSON.stringify(line)
  if (level === 'error') console.error(text)
  else console.log(text)
}
