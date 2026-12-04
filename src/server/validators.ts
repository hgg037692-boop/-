import { z } from 'zod'
import { AppError } from './errors'

export const registerSchema = z.object({
  username: z.string().regex(/^[a-zA-Z0-9_]{4,20}$/, '用户名需为 4-20 位字母、数字或下划线'),
  phone: z.string().regex(/^1\d{10}$/, '请输入 11 位手机号'),
  password: z.string().min(8, '密码至少 8 位').max(64, '密码过长'),
  nickname: z.string().trim().min(1).max(20).optional(),
  inviteCode: z.string().trim().max(16).optional(),
})

export const loginSchema = z.object({
  account: z.string().trim().min(1, '请输入账号').max(32),
  password: z.string().min(1, '请输入密码').max(64),
  next: z.string().max(200).optional(),
})

export const addressSchema = z.object({
  name: z.string().trim().min(1, '请填写收货人').max(20),
  phone: z.string().regex(/^1\d{10}$/, '请输入 11 位手机号'),
  detail: z.string().trim().min(5, '地址至少 5 个字').max(120),
})

export const createOrderSchema = z.object({
  fromCart: z.boolean().optional(),
  items: z
    .array(
      z.object({
        skuId: z.string().min(1).max(64),
        quantity: z.number().int().positive().max(99),
      }),
    )
    .max(20)
    .optional(),
  address: addressSchema,
  remark: z.string().trim().max(100).optional(),
})

export const cartAddSchema = z.object({
  skuId: z.string().min(1).max(64),
  quantity: z.number().int().positive().max(99),
})

export const cartPatchSchema = z.object({
  quantity: z.number().int().min(0).max(99),
})

export const payCreateSchema = z.object({
  orderId: z.string().min(1),
  channel: z.enum(['jsapi', 'h5', 'native', 'alipay']),
})

export const orderActionSchema = z.object({
  action: z.enum(['cancel', 'complete']),
})

export const adminOrderSchema = z.object({
  action: z.enum(['ship', 'refund']),
  trackingNo: z.string().trim().max(40).optional(),
  reason: z.string().trim().max(100).optional(),
})

export const withdrawalSchema = z.object({
  amountFen: z.number().int().positive(),
  accountName: z.string().trim().min(2, '请填写收款人').max(40),
  accountNo: z.string().trim().min(4, '请填写收款账号').max(40),
})

export const withdrawalReviewSchema = z.object({
  action: z.enum(['approve', 'reject', 'pay']),
  note: z.string().trim().max(100).optional(),
})

export const roleSchema = z.object({
  role: z.enum(['USER', 'OPERATOR', 'FINANCE', 'ADMIN']),
})

export const productCreateSchema = z.object({
  zone: z.enum(['collect', 'essential', 'brand']),
  categoryId: z.string().min(1).max(40),
  name: z.string().trim().min(1).max(60),
  subtitle: z.string().trim().max(80).optional(),
  description: z.string().trim().max(2000).optional(),
  coverImage: z.string().trim().max(200).optional(),
  skuName: z.string().trim().min(1).max(40),
  priceFen: z.number().int().positive().max(100_000_000),
  stock: z.number().int().min(0).max(1_000_000),
})

export const productPatchSchema = z.object({
  name: z.string().trim().min(1).max(60).optional(),
  subtitle: z.string().trim().max(80).optional(),
  description: z.string().trim().max(2000).optional(),
  status: z.enum(['ON', 'OFF']).optional(),
  coverImage: z.string().trim().max(200).optional(),
  skus: z
    .array(
      z.object({
        id: z.string().min(1),
        name: z.string().trim().min(1).max(40).optional(),
        priceFen: z.number().int().positive().max(100_000_000).optional(),
        stock: z.number().int().min(0).max(1_000_000).optional(),
        status: z.enum(['ON', 'OFF']).optional(),
      }),
    )
    .max(30)
    .optional(),
  newSku: z
    .object({
      name: z.string().trim().min(1).max(40),
      priceFen: z.number().int().positive().max(100_000_000),
      stock: z.number().int().min(0).max(1_000_000),
    })
    .optional(),
})

export const wechatMockSchema = z.object({
  state: z.string().min(8).max(200),
  nickname: z.string().trim().min(1).max(20).optional(),
})

export async function readJson<T>(req: Request, schema: z.ZodType<T>): Promise<T> {
  let raw: unknown
  try {
    raw = await req.json()
  } catch {
    throw new AppError(400, '请求体不是合法 JSON')
  }
  const parsed = schema.safeParse(raw)
  if (!parsed.success) {
    throw new AppError(400, parsed.error.issues[0]?.message ?? '参数不正确')
  }
  return parsed.data
}
