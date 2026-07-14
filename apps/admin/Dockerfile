# syntax=docker/dockerfile:1
FROM node:20-alpine AS deps
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@9.15.9 --activate
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/admin/package.json ./apps/admin/
COPY packages/config/package.json ./packages/config/
RUN pnpm install --frozen-lockfile --filter @newsroom/admin...

FROM deps AS build
COPY . .
ARG VITE_API_URL
ARG VITE_DELIVERY_URL
ENV VITE_API_URL=$VITE_API_URL VITE_DELIVERY_URL=$VITE_DELIVERY_URL
RUN pnpm --filter @newsroom/admin build

FROM nginx:1.27-alpine AS runner
COPY --from=build /app/apps/admin/dist /usr/share/nginx/html
COPY apps/admin/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
