FROM node:20-bookworm-slim

WORKDIR /app
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN node scripts/set-db-provider.mjs postgresql \
  && npx prisma generate \
  && npm run build \
  && chown -R node:node /app

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV HOSTNAME=0.0.0.0
ENV PORT=3000
ENV SKIP_MIGRATE=1
EXPOSE 3000
USER node
CMD ["node", "scripts/docker-entrypoint.mjs"]
