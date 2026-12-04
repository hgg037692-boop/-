# 战团趣买

手机优先的商城。三个专区：商品采集区、单项刚需区、自营品牌区（箱包）。会员等级按累计实付计算，邀请只结算一级。

界面文字为简体中文。本地默认使用 SQLite、模拟微信支付和模拟微信登录，不需要商户号就能走完下单、支付、发货、确认收货、佣金和退款。

## 环境

- Node.js 20 或更高（本仓库用 Node 20 镜像部署）
- npm 10
- 可选：Docker，用于 Postgres 部署

Windows、macOS、Linux 都用下面同一组命令。请在项目根目录打开终端。

## 本地运行

```bash
npm install
npm run dev
```

`npm run dev` 会生成 Prisma Client、执行迁移、写入种子数据，然后在 `0.0.0.0` 上监听。端口读环境变量 `PORT`，默认 `3000`。

浏览器打开 [http://localhost:3000](http://localhost:3000) 。健康检查是 [http://localhost:3000/healthz](http://localhost:3000/healthz)。

第一次启动时终端会打印种子账号。需要改配置时：

```bash
cp .env.example .env
```

Windows PowerShell 可以用 `Copy-Item .env.example .env`。

生产模式：

```bash
npm install
npm run build
npm start
```

`npm start` 同样监听 `PORT`（默认 3000）和 `0.0.0.0`。它会执行迁移。只有设置 `SEED_ON_START=true` 时才会再次写入种子。

## 种子账号

| 身份 | 用户名 | 密码 | 说明 |
| --- | --- | --- | --- |
| 管理员 | admin | Admin@12345 | 后台全部权限，入口 `/admin` |
| 演示会员 | demo | Demo@12345 | 黄金卡，手机 13800138000，邀请码 `DEMO8888` |
| 被邀请用户 | buyer | Buyer@12345 | 手机 13900139000，推荐人是 demo |

演示会员有一笔种子里的历史消费，所以档案上是黄金卡（9.8 折，佣金加成 1%）。buyer 有一笔已完成的抽纸订单，demo 因此有一笔待结算佣金。

## 会员与分销规则

累计实付 = 已支付金额 − 已退款金额，单位在库里是「分」。

| 等级 | 累计实付 | 结算折扣 | 佣金加成 |
| --- | --- | --- | --- |
| 普通 | 不足 1 万元 | 无 | 无 |
| 黄金卡 | 满 1 万元 | 9.8 折 | +1% |
| 铂金卡 | 满 3 万元 | 9.5 折 | +1.2% |
| 至尊卡 | 满 10 万元 | 9 折 | +2% |

折扣在下单时按买家当前等级自动计算。佣金只在**直接**邀请的好友订单变为「已完成」后产生：实付 ×（5% + 推荐人当时的等级加成）。好友再邀请的人下单，上上级没有佣金，也没有团队奖或拉新奖。

佣金先是「待结算」。退款窗口（默认 7 天）结束后变为「已结算」，这时才能申请提现。订单退款会把佣金冲正，并从累计实付里扣回。提现由管理员审核，系统不会自动打款。

## 测试与构建

```bash
npm install
npm test
npm run build
```

测试使用独立的 SQLite 文件，覆盖等级门槛、折扣、一级佣金（间推为 0）、支付回调验签与幂等、退款冲正佣金。

## 环境变量

完整说明见 `.env.example`。常用项：

| 变量 | 作用 |
| --- | --- |
| `PORT` / `HOST` | 监听端口和地址，默认 `3000` / `0.0.0.0` |
| `DATABASE_URL` | 本地 `file:./dev.db`（相对 `prisma` 目录）。生产用 Postgres 连接串 |
| `SESSION_SECRET` | 会话密钥。生产至少 32 位 |
| `COOKIE_SECURE` | HTTPS 反代后设 `true`。本地 http 必须是 `false` |
| `TRUST_PROXY` | 默认 true，读取 `X-Forwarded-*` |
| `PAYMENT_PROVIDER` | `mock`（默认）或 `wechat` |
| `PAYMENT_MOCK_SECRET` | 模拟回调的 HMAC 密钥 |
| `WECHAT_APP_ID` / `WECHAT_APP_SECRET` | 微信 OAuth |
| `WECHAT_MCH_ID` / `WECHAT_MCH_SERIAL` / `WECHAT_PRIVATE_KEY` / `WECHAT_API_V3_KEY` / `WECHAT_PLATFORM_CERT` | 微信支付 API v3 |
| `WECHAT_OAUTH_MOCK` | 未配置 AppID 时默认模拟登录 |
| `ALIPAY_ENABLED` 及支付宝密钥 | 可选。不开启则结算页没有支付宝 |
| `REFUND_WINDOW_DAYS` | 佣金结算前的退款窗口，默认 7 |

私钥和证书里的换行写成 `\n`。不要把真实密钥提交到仓库。

## Docker

见 [DEPLOY.md](DEPLOY.md)。一条命令：

```bash
docker compose up --build
```

## 目录

- `src/app` 页面和 API
- `src/domain` 等级、折扣、佣金的纯计算
- `src/server` 订单状态机、支付、会话
- `prisma` 数据模型和种子
- `tests` 单元测试和集成测试
