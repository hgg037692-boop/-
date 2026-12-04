import { prisma } from '../src/server/db'
import { hashPassword } from '../src/server/password'
import { createOrder, shipOrder, completeOrder } from '../src/server/orders'
import { buildMockPayNotify, handlePaymentNotify } from '../src/server/payments'

const categories = [
  { id: 'cat-tea', zone: 'collect', name: '茶饮茗品', sort: 1 },
  { id: 'cat-grain', zone: 'collect', name: '粮油干货', sort: 2 },
  { id: 'cat-local', zone: 'collect', name: '地方特产', sort: 3 },
  { id: 'cat-paper', zone: 'essential', name: '纸品清洁', sort: 1 },
  { id: 'cat-daily', zone: 'essential', name: '日用百货', sort: 2 },
  { id: 'cat-pack', zone: 'brand', name: '双肩与旅行', sort: 1 },
  { id: 'cat-tote', zone: 'brand', name: '托特手提', sort: 2 },
  { id: 'cat-small', zone: 'brand', name: '通勤小包', sort: 3 },
]

const products: {
  id: string
  categoryId: string
  zone: string
  name: string
  subtitle: string
  description: string
  coverImage: string
  sort: number
  skus: { id: string; name: string; priceFen: number; stock: number }[]
}[] = [
  {
    id: 'p-puer',
    categoryId: 'cat-tea',
    zone: 'collect',
    name: '易武正山古树普洱',
    subtitle: '357 克饼茶，当年春采',
    description: '采集自易武产区的晒青毛茶，石磨压制。适合日常冲泡，也适合放着慢慢醒。\n单饼与三饼提装共用同一批原料。',
    coverImage: '/products/puer.svg',
    sort: 2,
    skus: [
      { id: 's-puer-1', name: '单饼', priceFen: 16800, stock: 40 },
      { id: 's-puer-3', name: '三饼提装', priceFen: 46800, stock: 16 },
    ],
  },
  {
    id: 'p-dianhong',
    categoryId: 'cat-tea',
    zone: 'collect',
    name: '凤庆滇红金芽',
    subtitle: '200 克罐装',
    description: '凤庆高山金芽，蜜香明显。早起一杯，不需要复杂的茶具。',
    coverImage: '/products/dianhong.svg',
    sort: 8,
    skus: [{ id: 's-dianhong', name: '200 克', priceFen: 8600, stock: 80 }],
  },
  {
    id: 'p-rice',
    categoryId: 'cat-grain',
    zone: 'collect',
    name: '五常稻花香大米',
    subtitle: '当季新米，真空装',
    description: '五常产区稻花香二号，颗粒完整。适合电饭煲日常煮饭。',
    coverImage: '/products/rice.svg',
    sort: 9,
    skus: [
      { id: 's-rice-5', name: '5 千克', priceFen: 7900, stock: 60 },
      { id: 's-rice-10', name: '10 千克', priceFen: 14900, stock: 30 },
    ],
  },
  {
    id: 'p-oil',
    categoryId: 'cat-grain',
    zone: 'collect',
    name: '冷榨亚麻籽油',
    subtitle: '500 毫升深色玻璃瓶',
    description: '低温冷榨，适合凉拌和淋在米饭上。开封后请放冰箱。',
    coverImage: '/products/oil.svg',
    sort: 10,
    skus: [{ id: 's-oil', name: '500 毫升', priceFen: 6900, stock: 70 }],
  },
  {
    id: 'p-walnut',
    categoryId: 'cat-local',
    zone: 'collect',
    name: '新疆纸皮核桃',
    subtitle: '1 千克原味',
    description: '阿克苏纸皮核桃，手剥即可。没有额外调味。',
    coverImage: '/products/walnut.svg',
    sort: 11,
    skus: [{ id: 's-walnut', name: '1 千克', priceFen: 5900, stock: 90 }],
  },
  {
    id: 'p-beef',
    categoryId: 'cat-local',
    zone: 'collect',
    name: '内蒙古手撕风干牛肉',
    subtitle: '200 克',
    description: '锡盟风干，咸香耐嚼。原味与香辣两袋分开包装。',
    coverImage: '/products/beef.svg',
    sort: 12,
    skus: [
      { id: 's-beef-plain', name: '原味', priceFen: 8900, stock: 50 },
      { id: 's-beef-spicy', name: '香辣', priceFen: 8900, stock: 50 },
    ],
  },
  {
    id: 'p-tissue',
    categoryId: 'cat-paper',
    zone: 'essential',
    name: '本色抽纸',
    subtitle: '24 包家庭装',
    description: '本色竹浆抽纸，一提放客厅，一提放卫生间。单项刚需，用完再来。',
    coverImage: '/products/tissue.svg',
    sort: 3,
    skus: [{ id: 's-tissue', name: '24 包', priceFen: 3990, stock: 200 }],
  },
  {
    id: 'p-laundry',
    categoryId: 'cat-paper',
    zone: 'essential',
    name: '浓缩洗衣液',
    subtitle: '2 升',
    description: '低泡浓缩，一件装够洗一段时间。香味淡，不盖过衣物本身。',
    coverImage: '/products/laundry.svg',
    sort: 13,
    skus: [{ id: 's-laundry', name: '2 升', priceFen: 4590, stock: 120 }],
  },
  {
    id: 'p-towel',
    categoryId: 'cat-daily',
    zone: 'essential',
    name: '战团纯棉面巾',
    subtitle: '3 条装',
    description: '新疆长绒棉，三条刚好换洗。不漂艳色，洗几次就更软。',
    coverImage: '/products/towel.svg',
    sort: 14,
    skus: [{ id: 's-towel', name: '3 条', priceFen: 4900, stock: 100 }],
  },
  {
    id: 'p-cup',
    categoryId: 'cat-daily',
    zone: 'essential',
    name: '316 不锈钢保温杯',
    subtitle: '500 毫升',
    description: '日常通勤水杯。杯盖可单手开，墨黑和米白两种。',
    coverImage: '/products/cup.svg',
    sort: 7,
    skus: [
      { id: 's-cup-black', name: '墨黑', priceFen: 9900, stock: 40 },
      { id: 's-cup-white', name: '米白', priceFen: 9900, stock: 40 },
    ],
  },
  {
    id: 'p-hiker',
    categoryId: 'cat-pack',
    zone: 'brand',
    name: '战团·行者双肩包',
    subtitle: '28 升，自营',
    description: '自营品牌的日常双肩包。背负能装下一天的电脑和外套，肩带可调节。\n墨黑、岩灰、赤陶三个颜色。',
    coverImage: '/products/hiker.svg',
    sort: 1,
    skus: [
      { id: 's-hiker-black', name: '墨黑', priceFen: 39900, stock: 25 },
      { id: 's-hiker-gray', name: '岩灰', priceFen: 39900, stock: 20 },
      { id: 's-hiker-clay', name: '赤陶', priceFen: 39900, stock: 15 },
    ],
  },
  {
    id: 'p-tote',
    categoryId: 'cat-tote',
    zone: 'brand',
    name: '战团·城野托特包',
    subtitle: '可装 14 寸电脑',
    description: '一只手提就能出门的托特。内侧有电脑隔层，外侧没有多余的标。',
    coverImage: '/products/tote.svg',
    sort: 4,
    skus: [
      { id: 's-tote-ivory', name: '米白', priceFen: 32900, stock: 22 },
      { id: 's-tote-black', name: '墨黑', priceFen: 32900, stock: 22 },
    ],
  },
  {
    id: 'p-messenger',
    categoryId: 'cat-small',
    zone: 'brand',
    name: '战团·邮差通勤包',
    subtitle: '斜挎，防泼水面料',
    description: '通勤邮差包，主袋能放下文件夹。扣具是哑光金属。',
    coverImage: '/products/messenger.svg',
    sort: 5,
    skus: [
      { id: 's-msg-black', name: '墨黑', priceFen: 45900, stock: 18 },
      { id: 's-msg-green', name: '森绿', priceFen: 45900, stock: 12 },
    ],
  },
  {
    id: 'p-duffel',
    categoryId: 'cat-pack',
    zone: 'brand',
    name: '战团·周末旅行袋',
    subtitle: '40 升',
    description: '两天一夜够用的旅行袋。可以手提，也可以斜挎。',
    coverImage: '/products/duffel.svg',
    sort: 6,
    skus: [{ id: 's-duffel', name: '岩灰', priceFen: 52900, stock: 14 }],
  },
  {
    id: 'p-sling',
    categoryId: 'cat-small',
    zone: 'brand',
    name: '战团·迷你斜挎包',
    subtitle: '装下手机和钥匙',
    description: '最小的一只自营包。出门买菜、散步的时候用。',
    coverImage: '/products/sling.svg',
    sort: 15,
    skus: [
      { id: 's-sling-clay', name: '赤陶', priceFen: 25900, stock: 30 },
      { id: 's-sling-ivory', name: '米白', priceFen: 25900, stock: 30 },
      { id: 's-sling-black', name: '墨黑', priceFen: 25900, stock: 30 },
    ],
  },
]

async function upsertUser(input: {
  username: string
  phone?: string
  password: string
  nickname: string
  role: string
  inviteCode: string
  referrerId?: string | null
}) {
  const passwordHash = await hashPassword(input.password)
  return prisma.user.upsert({
    where: { username: input.username },
    update: {
      passwordHash,
      phone: input.phone,
      nickname: input.nickname,
      role: input.role,
      inviteCode: input.inviteCode,
    },
    create: {
      username: input.username,
      phone: input.phone,
      passwordHash,
      nickname: input.nickname,
      role: input.role,
      inviteCode: input.inviteCode,
      referrerId: input.referrerId ?? null,
      paidSpendFen: 0,
    },
  })
}

async function main() {
  for (const category of categories) {
    await prisma.category.upsert({
      where: { id: category.id },
      update: category,
      create: category,
    })
  }

  for (const product of products) {
    const { skus, ...data } = product
    await prisma.product.upsert({
      where: { id: product.id },
      update: data,
      create: { ...data, status: 'ON' },
    })
    for (const sku of skus) {
      await prisma.sku.upsert({
        where: { id: sku.id },
        update: { ...sku, productId: product.id, status: 'ON' },
        create: { ...sku, productId: product.id, status: 'ON' },
      })
    }
  }

  const admin = await upsertUser({
    username: 'admin',
    phone: '13700000000',
    password: 'Admin@12345',
    nickname: '管理员',
    role: 'ADMIN',
    inviteCode: 'ZTADMIN1',
  })
  const demo = await upsertUser({
    username: 'demo',
    phone: '13800138000',
    password: 'Demo@12345',
    nickname: '陈可',
    role: 'USER',
    inviteCode: 'DEMO8888',
  })
  const buyer = await upsertUser({
    username: 'buyer',
    phone: '13900139000',
    password: 'Buyer@12345',
    nickname: '林晓',
    role: 'USER',
    inviteCode: 'BUYER888',
    referrerId: demo.id,
  })

  await ensureAddress(demo.id, '陈可', '13800138000', '浙江省杭州市西湖区龙井路 18 号')
  await ensureAddress(buyer.id, '林晓', '13900139000', '上海市徐汇区肇嘉浜路 100 号')

  const history = await prisma.order.findUnique({ where: { orderNo: 'ZTSEEDDEMO0001' } })
  if (!history) {
    await prisma.order.create({
      data: {
        orderNo: 'ZTSEEDDEMO0001',
        userId: demo.id,
        status: 'COMPLETED',
        goodsFen: 1_280_000,
        discountFen: 0,
        payFen: 1_280_000,
        tierId: 'NORMAL',
        discountBps: 10000,
        addressName: '陈可',
        addressPhone: '13800138000',
        addressDetail: '浙江省杭州市西湖区龙井路 18 号',
        remark: '种子数据：往期已完成消费',
        paidAt: new Date(),
        shippedAt: new Date(),
        completedAt: new Date(),
        trackingNo: 'SFSEED00001',
        items: {
          create: {
            skuId: 's-hiker-black',
            productId: 'p-hiker',
            productName: '往期已完成消费（种子）',
            skuName: '结转',
            image: '/products/hiker.svg',
            priceFen: 1_280_000,
            quantity: 1,
          },
        },
        payments: {
          create: {
            provider: 'mock',
            channel: 'native',
            outTradeNo: 'ZTSEEDDEMO0001',
            transactionId: 'mocktx_seed_demo',
            amountFen: 1_280_000,
            status: 'SUCCESS',
          },
        },
      },
    })
    await prisma.user.update({ where: { id: demo.id }, data: { paidSpendFen: 1_280_000 } })
    await prisma.auditLog.create({
      data: {
        actorId: demo.id,
        action: 'ORDER_PAID',
        targetType: 'Order',
        targetId: 'seed-demo',
        amountFen: 1_280_000,
        detail: JSON.stringify({ orderNo: 'ZTSEEDDEMO0001', seed: true }),
      },
    })
  }

  const buyerDone = await prisma.order.findFirst({ where: { remark: 'seed-buyer-order', status: 'COMPLETED' } })
  if (!buyerDone) {
    const order = await createOrder({
      userId: buyer.id,
      items: [{ skuId: 's-tissue', quantity: 1 }],
      address: { name: '林晓', phone: '13900139000', detail: '上海市徐汇区肇嘉浜路 100 号' },
      remark: 'seed-buyer-order',
    })
    await prisma.payment.create({
      data: {
        orderId: order.id,
        provider: 'mock',
        channel: 'native',
        outTradeNo: order.orderNo,
        amountFen: order.payFen,
        status: 'CREATED',
      },
    })
    const signed = await buildMockPayNotify({ outTradeNo: order.orderNo, amountFen: order.payFen })
    await handlePaymentNotify('mock', signed.headers, signed.raw)
    await shipOrder(order.id, admin.id, 'SFSEED10086')
    await completeOrder(order.id, { id: buyer.id, role: 'USER' })
  }

  console.log('种子数据已就绪')
  console.log('管理员 admin / Admin@12345')
  console.log('演示会员 demo / Demo@12345（黄金卡，邀请码 DEMO8888，手机 13800138000）')
  console.log('被邀请用户 buyer / Buyer@12345（手机 13900139000，邀请人 DEMO8888）')
}

async function ensureAddress(userId: string, name: string, phone: string, detail: string) {
  const existing = await prisma.address.findFirst({ where: { userId, isDefault: true } })
  if (existing) {
    await prisma.address.update({ where: { id: existing.id }, data: { name, phone, detail } })
    return
  }
  await prisma.address.create({ data: { userId, name, phone, detail, isDefault: true } })
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error)
    await prisma.$disconnect()
    process.exit(1)
  })
