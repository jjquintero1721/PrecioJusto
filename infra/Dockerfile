# Imagen multietapa del monorepo (ADR-0017). Destinos: «api» (API y worker) y «web» (Caddy + PWA).
FROM node:24-alpine AS base
RUN npm install -g pnpm@12.14.0
WORKDIR /app

FROM base AS construccion
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY src/domain/package.json src/domain/
COPY src/contracts/package.json src/contracts/
COPY src/api/package.json src/api/
COPY src/web/package.json src/web/
COPY tools/package.json tools/
RUN pnpm install --frozen-lockfile --filter "@pj/api..." --filter "@pj/web..."
COPY src ./src
RUN pnpm --filter @pj/domain run build \
 && pnpm --filter @pj/contracts run build \
 && pnpm --filter @pj/api run build \
 && pnpm --filter @pj/web exec vite build

FROM node:24-alpine AS api
ENV NODE_ENV=production
WORKDIR /app
COPY --from=construccion --chown=node:node /app /app
USER node
WORKDIR /app/src/api
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s --retries=6 CMD wget -qO- http://127.0.0.1:3000/api/v1/salud || exit 1
CMD ["node", "dist/main.js"]

FROM caddy:2.10-alpine AS web
COPY infra/Caddyfile /etc/caddy/Caddyfile
COPY --from=construccion /app/src/web/dist /srv
