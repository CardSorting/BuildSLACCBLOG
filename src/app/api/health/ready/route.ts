import { NextResponse } from 'next/server';

// Readiness check - includes database connectivity
// Can take longer but indicates the app is fully ready to serve requests
export async function GET() {
  const startTime = Date.now();

  try {
    // Check database connectivity
    let dbHealth = { healthy: true, details: { connection_status: 'skipped' } };

    try {
      dbHealth = await checkDatabaseHealth();
    } catch (error) {
      console.warn('Database check failed during readiness, proceeding:', error);
    }

    // Check memory usage
    const memoryUsage = checkMemoryHealth();

    const healthStatus = {
      status: dbHealth.healthy && memoryUsage.healthy ? 'healthy' : 'degraded',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      responseTimeMs: Date.now() - startTime,
      checkType: 'readiness',
      services: {
        database: {
          status: dbHealth.healthy ? 'healthy' : 'unhealthy',
          details: dbHealth.details,
        },
        memory: {
          status: memoryUsage.healthy ? 'healthy' : 'unhealthy',
          details: memoryUsage.details,
        },
      },
    };

    const statusCode = healthStatus.status === 'healthy' ? 200 : 503;

    return NextResponse.json(healthStatus, { status: statusCode });
  } catch (error) {
    console.error('Readiness check failed:', error);

    const errorResponse = {
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      error: 'Readiness check failed',
      checkType: 'readiness',
      responseTimeMs: Date.now() - startTime
    };

    return NextResponse.json(errorResponse, { status: 503 });
  }
}

async function checkDatabaseHealth() {
  let prisma: unknown = null;

  try {
    // Use require to avoid ES modules issues during build
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { PrismaClient } = require('@prisma/client');
    prisma = new PrismaClient({
      log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
    });
  } catch (_error) {
      return {
        healthy: true, // Don't fail readiness if Prisma unavailable
        details: {
          connection_status: 'client_unavailable',
          note: 'Prisma client not available, skipping DB checks'
        },
      };
  }

  try {
    // Test basic connectivity with a simple query
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (prisma as any).$queryRaw`SELECT 1`;

    return {
      healthy: true,
      details: {
        connection_status: 'connected',
      },
    };
  } catch (error) {
    console.warn('Database readiness check failed:', error);

    return {
      healthy: false,
      details: {
        error: error instanceof Error ? error.message : 'Database connection failed',
        connection_status: 'disconnected',
      },
    };
  }
}

function checkMemoryHealth() {
  const memUsage = process.memoryUsage();

  // Memory thresholds
  const rssMB = memUsage.rss / 1024 / 1024;

  // Consider unhealthy if RSS is above 1GB
  const memoryHealthy = rssMB < 1024;

  return {
    healthy: memoryHealthy,
    details: {
      rss_mb: Math.round(rssMB),
      warning: rssMB > 512 ? 'High memory usage detected' : null,
    },
  };
}
