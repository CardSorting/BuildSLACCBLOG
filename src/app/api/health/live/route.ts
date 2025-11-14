import { NextResponse } from 'next/server';

// Lightweight liveness check - no database required
// Should respond quickly if the app is running
export async function GET() {
  const startTime = Date.now();

  try {
    const healthStatus = {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      responseTimeMs: Date.now() - startTime,
      checkType: 'liveness'
    };

    return NextResponse.json(healthStatus);
  } catch (error) {
    console.error('Liveness check failed:', error);

    const errorResponse = {
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      error: 'Liveness check failed',
      checkType: 'liveness',
      responseTimeMs: Date.now() - startTime
    };

    return NextResponse.json(errorResponse, { status: 503 });
  }
}
