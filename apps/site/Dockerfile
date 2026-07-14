# syntax=docker/dockerfile:1
FROM node:20-alpine AS deps
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@9.15.9 --activate
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/site/package.json ./apps/site/
COPY packages/config/package.json ./packages/config/
RUN pnpm install --frozen-lockfile --filter @newsroom/site...

FROM deps AS build
COPY . .
ARG NEXT_PUBLIC_DELIVERY_API_URL
ARG NEXT_PUBLIC_CORAL_URL
ARG NEXT_PUBLIC_SITE_URL
ENV NEXT_PUBLIC_DELIVERY_API_URL=$NEXT_PUBLIC_DELIVERY_API_URL \
    NEXT_PUBLIC_CORAL_URL=$NEXT_PUBLIC_CORAL_URL \
    NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL
RUN pnpm --filter @newsroom/site build

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/apps/site/.next ./apps/site/.next
COPY --from=build /app/apps/site/package.json ./apps/site/
COPY --from=build /app/apps/site/public ./apps/site/public
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/apps/site/node_modules ./apps/site/node_modules
WORKDIR /app/apps/site
EXPOSE 3001
CMD ["npx", "next", "start", "-p", "3001"]
