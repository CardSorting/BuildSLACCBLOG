# Enterprise-grade multi-stage build for Next.js + Payload CMS on Fly.io
# Optimized for production performance, security, and minimal attack surface

# 1. Security-focused base image
FROM node:20-alpine AS base
ENV NODE_ENV=production
WORKDIR /app

# Install security updates and required packages
RUN apk update && apk upgrade && \
    apk add --no-cache \
    libc6-compat \
    dumb-init \
    su-exec \
    curl \
    && rm -rf /var/cache/apk/* && \
    corepack enable && \
    corepack prepare pnpm@9 --activate

# Create non-root user early for better layer caching
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nextjs -u 1001 -G nodejs

# 2. Dependency installation with security audit
FROM base AS deps
COPY package.json pnpm-lock.yaml ./

# Install dependencies with security audit
RUN pnpm install --frozen-lockfile --prod=false && \
    pnpm audit --audit-level moderate --prod && \
    pnpm store prune

# 3. Build stage with optimization
FROM base AS builder
ENV NODE_ENV=production
WORKDIR /app

# Copy dependencies with correct permissions
COPY --from=deps --chown=nextjs:nodejs /app/node_modules ./node_modules
COPY --chown=nextjs:nodejs . .

# Build with Next.js optimizations
USER nextjs
RUN pnpm build && \
    # Clean up build artifacts
    rm -rf .next/cache && \
    rm -rf node_modules/.cache

# 4. Runtime optimization stage
FROM base AS runner
WORKDIR /app

# Install runtime security packages
RUN apk add --no-cache \
    ca-certificates \
    tzdata \
    && rm -rf /var/cache/apk/*

# Create necessary directories with proper permissions
RUN mkdir -p /app/.next /app/public /app/uploads && \
    chown -R nextjs:nodejs /app

# Copy only essential files for runtime
COPY --from=builder --chown=nextjs:nodejs /app/next.config.ts ./
COPY --from=builder --chown=nextjs:nodejs /app/package.json ./
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

# Copy Payload CMS configuration
COPY --from=builder --chown=nextjs:nodejs /app/src/payload ./src/payload
COPY --from=builder --chown=nextjs:nodejs /app/prisma ./prisma

# Install production dependencies only
COPY --from=deps /app/node_modules ./node_modules
RUN pnpm install --prod --frozen-lockfile && \
    pnpm store prune

# Security hardening
RUN chmod -R 755 /app && \
    chmod 644 /app/package.json /app/next.config.ts && \
    # Remove dangerous binaries
    find /app -type f \( -name "*.sh" -o -name "*.exe" -o -name "*.bat" \) -exec chmod 000 {} \; 2>/dev/null || true

# Environment variables
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

# Health check for containers
HEALTHCHECK --interval=30s --timeout=10s --start-period=30s --retries=3 \
    CMD curl -f http://localhost:3000/api/health || exit 1

# Switch to non-root user
USER nextjs

EXPOSE 3000

# Use dumb-init for proper signal handling
ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "server.js"]

# Labels for container management
LABEL org.opencontainers.image.title="BuildSLACC Blog" \
      org.opencontainers.image.description="Enterprise-grade blog platform with Payload CMS" \
      org.opencontainers.image.vendor="BuildSLACC" \
      org.opencontainers.image.version="1.0.0" \
      org.opencontainers.image.created="" \
      org.opencontainers.image.source="https://github.com/buildslacc/blog" \
      maintainer="dev@buildslacc.com"
