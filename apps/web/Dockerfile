# One image for all four sites. SITE_ID at run time picks which site a container serves.
# Build from the repo root:
#   docker build -f apps/web/Dockerfile \
#     --build-arg ORIGIN_SCOUT=https://... --build-arg ORIGIN_NORTHWIND=https://... \
#     --build-arg ORIGIN_KESTREL=https://... --build-arg ORIGIN_BRIGHTLINE=https://... \
#     --build-arg API_ORIGIN=https://... -t openroles-web .
# The origins are baked into the published agent files, which name exact origins.

FROM node:22-alpine AS build
WORKDIR /repo
RUN corepack enable && corepack prepare pnpm@12.25.1 --activate
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/package.json
RUN pnpm install --frozen-lockfile --filter web...
COPY scripts scripts
COPY vendor vendor
COPY apps/web apps/web

ARG ORIGIN_SCOUT
ARG ORIGIN_NORTHWIND
ARG ORIGIN_KESTREL
ARG ORIGIN_BRIGHTLINE
ARG API_ORIGIN
ARG BYOK_ROUTER_URL=https://api.otari.ai/api/v1
ARG BYOK_MODEL_NAME=alibaba/qwen3.8-flash
ENV ORIGIN_SCOUT=$ORIGIN_SCOUT ORIGIN_NORTHWIND=$ORIGIN_NORTHWIND \
    ORIGIN_KESTREL=$ORIGIN_KESTREL ORIGIN_BRIGHTLINE=$ORIGIN_BRIGHTLINE \
    API_ORIGIN=$API_ORIGIN BYOK_ROUTER_URL=$BYOK_ROUTER_URL BYOK_MODEL_NAME=$BYOK_MODEL_NAME \
    NEXT_TELEMETRY_DISABLED=1

# Agent files for all four sites, checked by the upstream build, then the Next.js build.
RUN node scripts/build-agents.mjs --check
RUN SITE_ID=scout pnpm --filter web build

FROM node:22-alpine AS run
WORKDIR /repo
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
RUN corepack enable && corepack prepare pnpm@12.25.1 --activate \
    && addgroup -S app && adduser -S app -G app
COPY --from=build --chown=app:app /repo /repo
USER app
WORKDIR /repo/apps/web
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:3000/agent-manifest.json || exit 1
# Baked origins are the defaults; the same values must be set at run time for the CSP.
ARG ORIGIN_SCOUT
ARG ORIGIN_NORTHWIND
ARG ORIGIN_KESTREL
ARG ORIGIN_BRIGHTLINE
ARG API_ORIGIN
ENV ORIGIN_SCOUT=$ORIGIN_SCOUT ORIGIN_NORTHWIND=$ORIGIN_NORTHWIND \
    ORIGIN_KESTREL=$ORIGIN_KESTREL ORIGIN_BRIGHTLINE=$ORIGIN_BRIGHTLINE API_ORIGIN=$API_ORIGIN
CMD ["node_modules/.bin/next", "start", "--hostname", "0.0.0.0", "--port", "3000"]
