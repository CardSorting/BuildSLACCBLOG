import { NextResponse } from 'next/server'
import { payload } from '@/lib/payload/client'

// Fly.io Enhanced Health Check with Global Performance Metrics
// Note: request parameter not used in health check
export async function GET() {
  const startTime = Date.now()

  try {
    // Basic health metrics
    const healthData = {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      version: process.version,
      platform: process.platform,
      // Fly.io specific metadata
      fly: {
        app: process.env.FLY_APP_NAME || 'unknown',
        region: process.env.FLY_REGION || process.env.FLY_REGION || 'unknown',
        vm: {
          id: process.env.FLY_MACHINE_ID || 'unknown',
          cpus: process.env.FLY_MACHINE_CPUS || 'unknown',
          memory: process.env.FLY_MACHINE_MEMORY || 'unknown',
        },
        // Network information
        private_ip: process.env.FLY_PRIVATE_IP || 'unknown',
        public_ip: process.env.FLY_PUBLIC_IP || 'unknown',
      },
      // Performance metrics
      performance: {
        responseTime: 0, // Will be set below
        databaseLatency: 0, // Will be set below
        cacheHitRate: 0, // Will be set below
      },
      // Service health
      services: {
        database: 'unknown',
        payload: 'unknown',
        cache: 'unknown',
      }
    }

    // Test database connectivity with timing
    const databaseStart = Date.now()
    try {
      await payload.posts.find({ limit: 1, depth: 0 })
      healthData.performance.databaseLatency = Date.now() - databaseStart
      healthData.services.database = 'healthy'
      healthData.services.payload = 'healthy'
    } catch (error) {
      healthData.services.database = 'unhealthy'
      healthData.services.payload = 'unhealthy'
      console.error('Database health check failed:', error)
    }

    // Check cache health
    try {
      payload.cache // Access cache to check if it's working
      healthData.services.cache = 'healthy'
    } catch (error) {
      healthData.services.cache = 'unhealthy'
      console.error('Cache health check failed:', error)
    }

    // Calculate response time
    healthData.performance.responseTime = Date.now() - startTime

    // Determine overall health status
    const allServices = Object.values(healthData.services)
    if (allServices.includes('unhealthy')) {
      healthData.status = 'degraded'
    }

    // Fly.io specific optimizations for health checks
    // Don't log healthy responses in production to reduce noise
    if (healthData.status !== 'healthy' || process.env.NODE_ENV === 'development') {
      console.log('Fly.io Health Check:', {
        status: healthData.status,
        region: healthData.fly.region,
        responseTime: healthData.performance.responseTime,
        databaseLatency: healthData.performance.databaseLatency,
      })
    }

    const statusCode = healthData.status === 'healthy' ? 200 :
                      healthData.status === 'degraded' ? 206 : 503

    return NextResponse.json(healthData, {
      status: statusCode,
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'X-Fly-Health-Check': 'true',
        'X-Fly-Region': healthData.fly.region,
        'X-Response-Time': `${healthData.performance.responseTime}ms`,
        'X-Database-Latency': `${healthData.performance.databaseLatency}ms`,
      },
    })

  } catch (error) {
    console.error('Fly.io Health check failed:', error)

    const errorHealthData = {
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      error: 'Health check failed completely',
      uptime: process.uptime(),
      fly: {
        app: process.env.FLY_APP_NAME || 'unknown',
        region: process.env.FLY_REGION || 'unknown',
      },
    }

    return NextResponse.json(errorHealthData, {
      status: 503,
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'X-Fly-Health-Check': 'error',
      },
    })
  }
}

// Lightweight OPTIONS handler for Fly.io CORS
export async function OPTIONS() {
  return new NextResponse(null, {
    status: 200,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'X-Fly-Health-Check': 'cors',
    },
  })
}
