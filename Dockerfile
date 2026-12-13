# syntax=docker/dockerfile:1.7
#
# Production image for Company Hub (Next.js standalone + Prisma 7).
# Build targets:
#   runner   — the web server (default)
#   migrator — one-shot `prisma migrate deploy`, used by docker-compose
#
# The Flutter app in ./mobile is excluded through .dockerignore.

FROM node:22-bookworm-slim AS base
ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /app
RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl ca-certificates \
 && rm -rf /var/lib/apt/lists/*

# ---- dependencies -----------------------------------------------------------
FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci

# ---- build ------------------------------------------------------------------
FROM base AS builder
ENV NODE_ENV=production
# `next build` imports route modules, and the Prisma client throws when
# DATABASE_URL is missing. These placeholders are never used to connect; the
# real values are injected by docker-compose at runtime.
ARG BUILD_DATABASE_URL="postgresql://build:build@localhost:5432/build?schema=public"
ARG BUILD_AUTH_SECRET="build-only-placeholder-0000000000000000"
ENV DATABASE_URL=${BUILD_DATABASE_URL}
ENV AUTH_SECRET=${BUILD_AUTH_SECRET}
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# @prisma/client is generated against prisma/schema.prisma; no DB connection
# is needed for generation.
RUN npx prisma generate
RUN npm run build

# ---- migrations (one-shot) --------------------------------------------------
FROM builder AS migrator
CMD ["npx", "prisma", "migrate", "deploy"]

# ---- runtime ----------------------------------------------------------------
FROM base AS runner
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

RUN groupadd --system --gid 1001 nodejs \
 && useradd --system --uid 1001 --gid nodejs nextjs

# Standalone server + static assets + public files.
COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
# Prisma schema/migrations are useful for debugging; the client is traced in.
COPY --from=builder --chown=nextjs:nodejs /app/prisma ./prisma
# The generated Prisma client is loaded through a native require; keep both
# locations even if tracing already included them.
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/@prisma ./node_modules/@prisma
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/.prisma ./node_modules/.prisma
# firebase-admin is listed in serverExternalPackages; keep it available even
# if the tracer missed it (push degrades gracefully when absent).
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/firebase-admin ./node_modules/firebase-admin

# Private uploads. Creating the directory here makes the named volume inherit
# ownership on first mount, so the non-root user can write.
RUN mkdir -p /app/storage/private && chown -R nextjs:nodejs /app/storage

USER nextjs
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server.js"]
