# Optimized multi-stage build for Next.js + Payload CMS on Fly.io
# Dramatically reduced image size using standalone build and minimal copying

# 1. Minimal base image (Debian for prebuilt native modules like sharp)
FROM node:20-bookworm-slim AS base
ENV NODE_ENV=production
WORKDIR /app

# Install only essential runtime packages
RUN apt-get update && \
    apt-get install -y --no-install-recommends dumb-init python3 ca-certificates && \
    rm -rf /var/lib/apt/lists/* && \
    corepack enable && corepack prepare pnpm@9 --activate

# 2. Dependencies installation stage
FROM base AS deps
WORKDIR /app

# Copy package files for dependency installation
COPY package.json pnpm-lock.yaml ./

# Install all dependencies (dev + prod) once; reuse in later stages
# Override NODE_ENV so devDependencies (e.g. tailwindcss) are installed for build
ENV NODE_ENV=development
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm \
    pnpm install --frozen-lockfile

# 3. Build stage - optimized for standalone output
FROM base AS builder
ENV NODE_ENV=production
WORKDIR /app

# Install build dependencies only (no extra build tools in final image)
RUN apt-get update && \
    apt-get install -y --no-install-recommends git build-essential && \
    rm -rf /var/lib/apt/lists/*

# Reuse dependencies installed in deps stage to avoid duplicate installs
COPY --from=deps /app/node_modules ./node_modules

# Copy package files and source code for build
COPY package.json pnpm-lock.yaml ./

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
    # Remove node_modules after build to keep image small; .next/cache is not copied into final image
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
