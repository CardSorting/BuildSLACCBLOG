# Optimized multi-stage build for Next.js + Payload CMS on Fly.io
# Dramatically reduced image size using standalone build and minimal copying

# 1. Minimal base image
FROM node:20-alpine AS base
ENV NODE_ENV=production
WORKDIR /app

# Install only essential runtime packages (no security bloat)
RUN apk add --no-cache libc6-compat dumb-init && \
    corepack enable && corepack prepare pnpm@9 --activate

# Create non-root user early
RUN addgroup -g 1001 -S nodejs && adduser -S nextjs -u 1001 -G nodejs

# 2. Dependencies installation stage
FROM base AS deps
WORKDIR /app

# Copy package files for dependency installation
COPY package.json pnpm-lock.yaml ./

# Install only production dependencies with frozen lockfile for consistency
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm \
    pnpm install --prod --frozen-lockfile && \
    pnpm store prune

# 3. Build stage - optimized for standalone output
FROM base AS builder
ENV NODE_ENV=production
WORKDIR /app

# Install build dependencies only (no dev dependencies in final image)
RUN apk add --no-cache git

# Copy packages and install all dependencies (including dev deps for build)
COPY package.json pnpm-lock.yaml ./
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm \
    pnpm install --frozen-lockfile

# Copy source code
COPY . .

# Build with telemetry and source maps disabled for faster builds
ENV NEXT_TELEMETRY_DISABLED=1 \
    ENABLE_SOURCE_MAPS=false \
    TURBOPACK_FORCE=false \
    NODE_OPTIONS="--max-old-space-size=4096"

RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm \
    --mount=type=cache,id=next,target=/app/.next/cache \
    pnpm build && \
    # Keep only the standalone build output
    rm -rf .next/cache && \
    rm -rf node_modules

# 4. Production runtime stage - ultra-minimal distroless for Fly.io
FROM gcr.io/distroless/nodejs20-debian12:nonroot AS runner
WORKDIR /app

# Copy production dependencies from deps stage
COPY --from=deps --chown=nonroot:nonroot /app/node_modules ./node_modules

# Copy only the standalone build output (dramatically smaller than full .next)
COPY --from=builder --chown=nonroot:nonroot /app/.next/standalone ./

# Copy only essential static assets
COPY --from=builder --chown=nonroot:nonroot /app/.next/static ./.next/static
COPY --from=builder --chown=nonroot:nonroot /app/public ./public

# Copy only necessary scripts and config
COPY --from=builder --chown=nonroot:nonroot /app/scripts/migrate.sh ./scripts/migrate.sh
COPY --from=builder --chown=nonroot:nonroot /app/prisma/schema.prisma ./prisma/schema.prisma

# Environment variables optimized for production
ENV PORT=3000 \
    HOSTNAME=0.0.0.0 \
    NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1

# Health check removed - Fly.io handles this via fly.toml
# Distroless images have no shell for exec-based health checks

EXPOSE 3000

# Start directly with Node.js (distroless images don't have dumb-init)
CMD ["node", "--max-old-space-size=256", "server.js"]

# Labels for container management
LABEL org.opencontainers.image.title="BuildSLACC Blog" \
      org.opencontainers.image.description="Enterprise-grade blog platform with Payload CMS" \
      org.opencontainers.image.vendor="BuildSLACC" \
      org.opencontainers.image.version="1.0.0" \
      org.opencontainers.image.created="" \
      org.opencontainers.image.source="https://github.com/buildslacc/blog" \
      maintainer="dev@buildslacc.com"
