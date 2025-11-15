import { NextRequest, NextResponse } from 'next/server'

// Fly.io Performance Metrics and Analytics
export async function GET(request: NextRequest) {
  const startTime = Date.now()

  try {
    const metrics = {
      timestamp: new Date().toISOString(),
      fly: {
        app: process.env.FLY_APP_NAME || 'unknown',
        region: process.env.FLY_REGION || 'unknown',
        machine: {
          id: process.env.FLY_MACHINE_ID || 'unknown',
          cpus: process.env.FLY_MACHINE_CPUS || 'unknown',
          memory: process.env.FLY_MACHINE_MEMORY || 'unknown',
        },
        network: {
          private_ip: process.env.FLY_PRIVATE_IP || 'unknown',
          public_ip: process.env.FLY_PUBLIC_IP || 'unknown',
        }
      },
      node: {
        version: process.version,
        platform: process.platform,
        architecture: process.arch,
        uptime: process.uptime(),
        memory: process.memoryUsage(),
        cpuUsage: process.cpuUsage(),
      },
      performance: {
        responseTime: 0, // Will be calculated
        heapUsage: process.memoryUsage().heapUsed / 1024 / 1024, // MB
        heapTotal: process.memoryUsage().heapTotal / 1024 / 1024, // MB
        external: process.memoryUsage().external / 1024 / 1024, // MB
        rss: process.memoryUsage().rss / 1024 / 1024, // MB
      },
      blog: {
        staticPages: 'unknown', // Would be populated with actual static page count
        isrRevalidationRate: 'unknown', // ISR metrics
        cacheHitRate: 'unknown', // Application cache metrics
      }
    }

    // Calculate response time
    metrics.performance.responseTime = Date.now() - startTime

    // Add performance insights for Fly.io monitoring
    const performanceInsights = {
      recommendations: [] as string[],
    }

    // Memory usage recommendations
    const memoryUsagePercent = (metrics.node.memory.heapUsed / metrics.node.memory.heapTotal) * 100
    if (memoryUsagePercent > 80) {
      performanceInsights.recommendations.push('High memory usage detected - consider optimizing cache size')
    }

    // Long response times
    if (metrics.performance.responseTime > 1000) {
      performanceInsights.recommendations.push('Slow response time - investigate database queries or cache performance')
    }

    // Add insights to metrics
    const finalMetrics = { ...metrics, insights: performanceInsights }

    return NextResponse.json(finalMetrics, {
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'X-Fly-Metrics': 'true',
        'X-Fly-Region': metrics.fly.region,
        'X-Response-Time': `${metrics.performance.responseTime}ms`,
        'Server-Timing': `metrics;desc="generated in ${metrics.performance.responseTime}ms"`,
      },
    })

  } catch (error) {
    console.error('Metrics endpoint error:', error)

    return NextResponse.json({
      error: 'Failed to generate metrics',
      timestamp: new Date().toISOString(),
      fly: {
        app: process.env.FLY_APP_NAME || 'unknown',
        region: process.env.FLY_REGION || 'unknown',
      }
    }, {
      status: 500,
      headers: {
        'Cache-Control': 'no-cache',
        'X-Fly-Metrics-Error': 'true',
      }
    })
  }
}

// CORS support for monitoring tools
export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, {
    status: 200,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Max-Age': '86400',
      'X-Fly-Metrics-CORS': 'enabled',
    },
  })
}
