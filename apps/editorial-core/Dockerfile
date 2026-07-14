# syntax=docker/dockerfile:1
FROM node:20-alpine AS deps
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@9.15.9 --activate
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml .npmrc* ./
COPY apps/editorial-core/package.json ./apps/editorial-core/
COPY packages/contracts/package.json ./packages/contracts/
COPY packages/config/package.json ./packages/config/
RUN pnpm install --frozen-lockfile --filter @newsroom/editorial-core...

FROM deps AS build
COPY . .
RUN pnpm --filter @newsroom/editorial-core build

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
RUN corepack enable && corepack prepare pnpm@9.15.9 --activate
COPY --from=build /app /app
WORKDIR /app/apps/editorial-core
EXPOSE 4000
CMD ["node", "dist/main.js"]
