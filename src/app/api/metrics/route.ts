import { NextRequest, NextResponse } from 'next/server'
import { CMSMonitor, Logger, HealthMonitor } from '@/lib/monitoring'

// GET /api/metrics - Expose monitoring metrics
export async function GET(request: NextRequest) {
  try {
    const apiKey = request.headers.get('x-api-key')
    const expectedKey = process.env.METRICS_API_KEY || 'development-key'

    // Basic API key authentication for metrics endpoint
    if (process.env.NODE_ENV === 'production' && apiKey !== expectedKey) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const cmsMetrics = CMSMonitor.getMetrics()
    const healthStatus = HealthMonitor.getHealthStatus()
    const overallHealth = HealthMonitor.getOverallHealth()

    const metrics = {
      timestamp: new Date().toISOString(),
      environment: process.env.NODE_ENV,
      cms: cmsMetrics,
      health: {
        overall: overallHealth,
        services: healthStatus,
      },
      uptime: process.uptime ? Math.floor(process.uptime()) : undefined,
      memory: typeof process !== 'undefined' ? process.memoryUsage() : undefined,
    }

    Logger.info('Metrics endpoint accessed', {
      userAgent: request.headers.get('user-agent'),
      ip: request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip'),
    })

    return NextResponse.json(metrics)
  } catch (error) {
    Logger.error('Failed to generate metrics', error as Error)

    return NextResponse.json(
      {
        error: 'Failed to generate metrics',
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    )
  }
}

// POST /api/metrics/log - Log custom metrics/events
export async function POST(request: NextRequest) {
  try {
    const apiKey = request.headers.get('x-api-key')
    const expectedKey = process.env.METRICS_API_KEY || 'development-key'

    if (process.env.NODE_ENV === 'production' && apiKey !== expectedKey) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const body = await request.json()
    const { event, data, level = 'info' } = body

    if (!event || typeof event !== 'string') {
      return NextResponse.json(
        { error: 'Event name is required and must be a string' },
        { status: 400 }
      )
    }

    // Log the custom event
    Logger[level as 'info' | 'warn' | 'error' | 'debug'](`Custom event: ${event}`, data)

    return NextResponse.json({
      success: true,
      event,
      timestamp: new Date().toISOString(),
    })
  } catch (error) {
    Logger.error('Failed to log custom metric', error as Error)

    return NextResponse.json(
      {
        error: 'Failed to log metric',
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    )
  }
}
