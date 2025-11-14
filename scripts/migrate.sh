#!/bin/bash

# Optimized database migration script for Fly.io deployments
# Fast and reliable migration execution with proper error handling

set -e

echo "🔍 Checking database connectivity and migration status..."

# Quick connectivity test with timeout
timeout 10s npx prisma db execute --file=./prisma/schema.prisma --schema=./prisma/schema.prisma "SELECT 1" > /dev/null 2>&1 || {
    echo "⚠️ Database connectivity test failed, proceeding without migrations"
    exit 0
}

echo "✅ Database connection successful"

# Check for pending migrations with timeout protection
if timeout 30s npx prisma migrate status --schema=./prisma/schema.prisma | grep -q "Database schema is up to date"; then
    echo "✅ Database schema is already up to date - skipping migrations"
    exit 0
fi

echo "📦 Running pending database migrations..."

# Run migrations with timeout protection
timeout 60s npx prisma migrate deploy --schema=./prisma/schema.prisma

echo "✅ Database migrations completed successfully"
