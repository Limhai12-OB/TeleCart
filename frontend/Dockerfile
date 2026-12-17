# TeleCart frontends for the local Compose "full" profile: builds the three apps and serves them
# with Caddy on ports 3000/3001/3002, proxying /api to the backend. Not a production deployment.
FROM node:24.24.0-alpine AS build
WORKDIR /src
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc tsconfig.base.json ./
COPY apps/customer-miniapp/package.json apps/customer-miniapp/
COPY apps/seller-dashboard/package.json apps/seller-dashboard/
COPY apps/admin-dashboard/package.json apps/admin-dashboard/
COPY packages/ui/package.json packages/ui/
COPY packages/api-client/package.json packages/api-client/
COPY packages/i18n/package.json packages/i18n/
COPY packages/telegram/package.json packages/telegram/
RUN --mount=type=cache,target=/root/.local/share/pnpm/store pnpm install --frozen-lockfile
COPY . .
RUN pnpm build

FROM caddy:2.10-alpine
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=build /src/apps/customer-miniapp/dist /srv/customer
COPY --from=build /src/apps/seller-dashboard/dist /srv/seller
COPY --from=build /src/apps/admin-dashboard/dist /srv/admin
EXPOSE 3000 3001 3002
