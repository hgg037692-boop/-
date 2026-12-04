import { Prisma } from '@prisma/client'
import { log } from './logger'

export class AppError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'AppError'
    this.status = status
  }
}

export function toErrorResponse(error: unknown): Response {
  if (error instanceof AppError) {
    return Response.json({ error: error.message }, { status: error.status })
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    return Response.json({ error: '数据已存在或冲突' }, { status: 409 })
  }
  log('error', 'unhandled', {
    message: error instanceof Error ? error.message : String(error),
    stack: error instanceof Error ? error.stack : undefined,
  })
  return Response.json({ error: '服务器内部错误' }, { status: 500 })
}
