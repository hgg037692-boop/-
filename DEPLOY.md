# 部署说明

战团趣买是一个 Node.js 进程。它监听 `PORT`（默认 3000），绑定 `0.0.0.0`，放在 Nginx、Caddy 或隧道后面即可。不要在代码里写死域名，登录回跳和支付通知地址都从当前请求的 `Host` / `X-Forwarded-Host` / `X-Forwarded-Proto` 推导。

## 用 Docker Compose 启动

需要 Docker 与 Docker Compose。在项目根目录：

```bash
docker compose up --build
```

这会启动：

- `db`：PostgreSQL 16，库名 `zhantuan`，用户和密码都是 `zhantuan`（只适合内网演示，上线请改掉）
- `app`：Node 20 镜像。构建时把 Prisma 的数据库提供者改成 PostgreSQL，启动时执行 `prisma db push` 同步表结构，并写入种子数据

应用地址：`http://服务器:3000` 。健康检查：`http://服务器:3000/healthz` ，返回 `{"ok":true,"service":"zhantuan-qumai"}` 表示数据库可用。

容器日志是 JSON，一行一条，字段包括 `time`、`level`、`msg`。密码、密钥和 token 会打成 `[redacted]`。

停止：

```bash
docker compose down
```

数据卷 `pgdata` 会保留。要连库一起删：`docker compose down -v`。

## 生产环境变量

在 `docker-compose.yml` 的 `app.environment` 里改，或用自己的编排覆盖。至少要改：

- `SESSION_SECRET`：至少 32 位随机字符串
- `POSTGRES_PASSWORD` 以及对应的 `DATABASE_URL`
- `PAYMENT_MOCK_SECRET`：如果暂时仍用模拟支付
- 真正收款时：`PAYMENT_PROVIDER=wechat`，并填入微信支付 API v3 的商户号、证书序列号、商户私钥、APIv3 密钥、平台证书
- 微信登录：`WECHAT_OAUTH_MOCK=false`，并填 `WECHAT_APP_ID`、`WECHAT_APP_SECRET`
- 站点走 HTTPS 时：`COOKIE_SECURE=true`，否则浏览器不会保存登录 Cookie

支付宝是可选的。`ALIPAY_ENABLED=true` 并提供应用私钥与支付宝公钥后，收银台才出现支付宝。未配置时不影响微信支付和模拟支付。

变量清单与示例值见 `.env.example`。

## 反向代理

Nginx 示例（证书路径按实际替换）：

```nginx
server {
  listen 443 ssl;
  server_name shop.example.com;

  location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Host $host;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
  }
}
```

微信支付和微信登录的回调必须是公网 HTTPS：

- 支付通知：`https://你的域名/api/pay/notify/wechat`
- 支付宝通知：`https://你的域名/api/pay/notify/alipay`
- 微信 OAuth 回调：`https://你的域名/api/auth/wechat/callback`

请在微信商户平台和公众号 / 开放平台里把这些地址配进白名单。应用自己会按当前访问域名拼回调，不需要再配一个写死的站点 URL。

`TRUST_PROXY` 默认为 true。请让反向代理覆盖 `X-Forwarded-*`，不要把客户端自行带来的值原样信任到多层代理之外。

## 数据库

- 本地开发与 `npm test` 使用 SQLite，迁移在 `prisma/migrations`，命令是 `npx prisma migrate deploy`。
- Docker 里的 PostgreSQL 用同一份 `schema.prisma`（构建时把 `provider` 换成 `postgresql`），启动时 `prisma db push` 按模型建表。SQLite 的迁移 SQL 不能直接在 Postgres 上执行。
- 上线后改表之前先备份。`db push` 可能删除不再出现在模型里的列。

备份示例：

```bash
docker compose exec db pg_dump -U zhantuan zhantuan > backup.sql
```

## 进程与日志

容器内入口是 `node scripts/docker-entrypoint.mjs`：先同步表结构，再按 `SEED_ON_START` 决定是否播种，然后 `next start -H 0.0.0.0 -p $PORT`。

佣金结算有进程内定时任务（约 10 分钟一次），后台也可以手动点「结算到期佣金」。多副本部署时，定时任务会在每个进程里跑；结算语句带状态条件，重复执行不会把同一笔佣金结算两次。限流是进程内存，多副本不共享。

## 支付与登录未配置时

默认 `PAYMENT_PROVIDER=mock`、`WECHAT_OAUTH_MOCK=true`。收银台可以点「模拟支付成功」，登录页可以走模拟微信身份。这只用于联调和演示。切到真实微信支付之后，模拟入账接口会拒绝请求。

金额全程用整数分。退款在模拟通道里立即完成并冲正佣金；真实微信支付若返回处理中，订单会停在「退款中」，等退款通知再冲正。
