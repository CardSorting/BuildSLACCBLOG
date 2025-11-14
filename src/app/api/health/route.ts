import { NextRequest, NextResponse } from 'next/server';

// Make Prisma optional - if it's not available, the health check will still work
let prisma: unknown = null;

try {
  // Use require to avoid ES modules issues during build
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { PrismaClient } = require('@prisma/client');
  prisma = new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
  });
} catch (_error) {
  console.warn('Prisma client not available, database checks will be skipped');
}

export async function GET(_request: NextRequest) {
  const startTime = Date.now();

  try {
    // Check database connectivity
    const dbHealth = await checkDatabaseHealth();

    // Check memory usage
    const memoryUsage = checkMemoryHealth();

    // Calculate response time
    const responseTime = Date.now() - startTime;

    const healthStatus = {
      status: dbHealth.healthy && memoryUsage.healthy ? 'healthy' : 'unhealthy',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      response_time_ms: responseTime,
      services: {
        database: {
          status: dbHealth.healthy ? 'healthy' : 'unhealthy',
          details: dbHealth.details,
          response_time_ms: dbHealth.responseTime,
        },
        memory: {
          status: memoryUsage.healthy ? 'healthy' : 'unhealthy',
          details: memoryUsage.details,
        },
      },
      environment: {
        node_version: process.version,
        platform: process.platform,
        arch: process.arch,
        memory_rss: Math.round(process.memoryUsage.rss() / 1024 / 1024), // MB
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        memory_heap_used: Math.round(((process.memoryUsage() as any).heapUsed || 0) / 1024 / 1024), // MB
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        memory_heap_total: Math.round(((process.memoryUsage() as any).heapTotal || 0) / 1024 / 1024), // MB
      },
    };

    const statusCode = healthStatus.status === 'healthy' ? 200 : 503;

    return NextResponse.json(healthStatus, { status: statusCode });
  } catch (error) {
    console.error('Health check failed:', error);

    const errorResponse = {
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      error: 'Health check failed',
      details: error instanceof Error ? error.message : 'Unknown error',
      response_time_ms: Date.now() - startTime,
    };

    return NextResponse.json(errorResponse, { status: 503 });
  }
}

async function checkDatabaseHealth() {
  const dbStartTime = Date.now();

  // Check if Prisma is available
  if (!prisma || typeof prisma !== 'object' || !('$queryRaw' in prisma)) {
    return {
      healthy: false,
      details: {
        error: 'Database client not available',
        connection_status: 'client_unavailable',
      },
      responseTime: Date.now() - dbStartTime,
    };
  }

  try {
    // Test basic connectivity with a simple query
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (prisma as any).$queryRaw`SELECT 1`;

    // Test that our main tables exist and are accessible
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const userCount = await (prisma as any).user.count();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const postCount = await (prisma as any).post.count();

    const responseTime = Date.now() - dbStartTime;

    return {
      healthy: true,
      details: {
        user_count: userCount,
        post_count: postCount,
        connection_status: 'connected',
      },
      responseTime,
    };
  } catch (error) {
    console.error('Database health check failed:', error);

    return {
      healthy: false,
      details: {
        error: error instanceof Error ? error.message : 'Database connection failed',
        connection_status: 'disconnected',
      },
      responseTime: Date.now() - dbStartTime,
    };
  }
}

function checkMemoryHealth() {
  const memUsage = process.memoryUsage();

  // Memory thresholds (adjust based on your deployment)
  const rssMB = memUsage.rss / 1024 / 1024;

  // Consider unhealthy if RSS is above 1GB (indicating potential memory leaks)
  const memoryHealthy = rssMB < 1024;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const externalMB = (memUsage as any).external ? (memUsage as any).external / 1024 / 1024 : 0;

  return {
    healthy: memoryHealthy,
    details: {
      rss_mb: Math.round(rssMB),
      external_mb: Math.round(externalMB),
      warning: rssMB > 512 ? 'High memory usage detected' : null,
    },
  };
}
