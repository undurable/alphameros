# syntax=docker/dockerfile:1
# Two runtime images from one file:
#   --target api  Node + Hono + SQLite
#   --target web  Caddy serving the static Astro build and proxying /api

ARG NODE_IMAGE=node:26-alpine

FROM ${NODE_IMAGE} AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM deps AS web-build
COPY . .
RUN npm run build

FROM ${NODE_IMAGE} AS api-deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

FROM ${NODE_IMAGE} AS api
ENV NODE_ENV=production \
    PORT=8787 \
    DATABASE_PATH=/data/alphameros.db
WORKDIR /app
RUN mkdir -p /data && chown node:node /data
COPY --from=api-deps /app/node_modules ./node_modules
COPY package.json ./
COPY api ./api
COPY src/lib ./src/lib
COPY content ./content
USER node
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s \
  CMD wget -qO- http://127.0.0.1:8787/api/health || exit 1
CMD ["node", "api/index.ts"]

FROM caddy:2-alpine AS web
COPY deploy/Caddyfile /etc/caddy/Caddyfile
COPY --from=web-build /app/dist /srv
