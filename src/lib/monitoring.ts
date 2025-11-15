// Initialize enhanced monitoring for Payload CMS integration
export function initMonitoring() {
  // Log initialization in production
  if (process.env.NODE_ENV === 'production') {
    console.log('[MONITORING] Payload CMS monitoring initialized');
  }
}

// Enhanced CMS performance monitoring
export class CMSMonitor {
  private static metrics = new Map<string, {
    operation: string
    totalCalls: number
    totalDuration: number
    successfulCalls: number
    failedCalls: number
    averageDuration: number
    lastCall: Date | null
  }>()

  static trackOperation(operation: string, duration: number, success: boolean, context?: Record<string, unknown>) {
    const key = `cms:${operation}`
    const existing = this.metrics.get(key) || {
      operation,
      totalCalls: 0,
      totalDuration: 0,
      successfulCalls: 0,
      failedCalls: 0,
      averageDuration: 0,
      lastCall: null,
    }

    existing.totalCalls++
    existing.totalDuration += duration
    existing.averageDuration = existing.totalDuration / existing.totalCalls
    existing.lastCall = new Date()

    if (success) {
      existing.successfulCalls++
    } else {
      existing.failedCalls++

      // Log CMS errors with enhanced context
      Logger.error(`CMS operation failed: ${operation}`, undefined, {
        operation,
        duration,
        context,
        failureRate: (existing.failedCalls / existing.totalCalls) * 100,
      })
    }

    this.metrics.set(key, existing)
  }

  static getMetrics() {
    const result: Record<string, unknown> = {}

    for (const [key, metric] of this.metrics) {
      result[key] = {
        ...metric,
        successRate: metric.totalCalls > 0 ? (metric.successfulCalls / metric.totalCalls) * 100 : 0,
        lastCall: metric.lastCall?.toISOString(),
      }
    }

    return result
  }
}

// Performance timing wrapper for CMS operations
export async function measureCMSOperation<T>(
  operation: string,
  fn: () => Promise<T>,
  context?: Record<string, unknown>
): Promise<T> {
  const startTime = performance.now()

  try {
    const result = await fn()
    const duration = performance.now() - startTime

    CMSMonitor.trackOperation(operation, duration, true, context)

    // Log slow operations
    if (duration > 1000) {
      Logger.warn(`Slow CMS operation: ${operation}`, {
        duration,
        context,
        operation,
      })
    }

    return result
  } catch (error) {
    const duration = performance.now() - startTime

    CMSMonitor.trackOperation(operation, duration, false, context)
    Logger.error(`CMS operation error: ${operation}`, error as Error, {
      operation,
      duration,
      context,
    })

    throw error
  }
}

// Structured logging utility
export class Logger {
  private static formatMessage(level: string, message: string, meta?: Record<string, unknown>): string {
    const timestamp = new Date().toISOString();
    const baseMessage = `[${timestamp}] ${level.toUpperCase()}: ${message}`;

    if (meta) {
      return `${baseMessage}\n${JSON.stringify(meta, null, 2)}`;
    }

    return baseMessage;
  }

  static info(message: string, meta?: Record<string, unknown>) {
    const formattedMessage = this.formatMessage('info', message, meta);
    console.log(formattedMessage);
  }

  static warn(message: string, meta?: Record<string, unknown>) {
    const formattedMessage = this.formatMessage('warn', message, meta);
    console.warn(formattedMessage);
  }

  static error(message: string, error?: Error, meta?: Record<string, unknown>) {
    const formattedMessage = this.formatMessage('error', message, meta);
    console.error(formattedMessage);
    if (error) {
      console.error(error.stack);
    }
  }

  static debug(message: string, meta?: Record<string, unknown>) {
    if (process.env.NODE_ENV !== 'production') {
      const formattedMessage = this.formatMessage('debug', message, meta);
      console.debug(formattedMessage);
    }
  }

  static performance(operation: string, duration: number, meta?: Record<string, unknown>) {
    const message = `${operation} completed in ${duration}ms`;
    logPerformance(message, duration, meta);
  }
}

// Performance monitoring utilities
export function startPerformanceTimer(operation: string): () => void {
  const startTime = Date.now();

  return () => {
    const duration = Date.now() - startTime;
    logPerformance(operation, duration);
  };
}

export function logPerformance(operation: string, duration: number, meta?: Record<string, unknown>) {
  Logger.info(`Performance: ${operation}`, { duration, ...meta });
}

// Database query monitoring
export class DatabaseMonitor {
  static logQuery(query: string, duration: number, params?: Record<string, unknown>) {
    if (duration > 1000) { // Log slow queries (> 1 second)
      Logger.warn('Slow database query detected', {
        query: query.substring(0, 200),
        duration,
        params,
      });
    }

    Logger.debug('Database query executed', {
      query: query.substring(0, 100),
      duration,
      hasParams: !!params,
    });
  }

  static logConnectionError(error: Error, retryCount: number) {
    Logger.error('Database connection error', error, {
      retryCount,
      timestamp: new Date().toISOString(),
    });
  }

  static logPoolStats(stats: {
    totalConnections: number;
    idleConnections: number;
    waitingClients: number;
  }) {
    Logger.info('Database connection pool stats', stats);

    // Alert on concerning pool stats
    if (stats.totalConnections > 15) {
      Logger.warn('High database connection count', stats);
    }

    if (stats.waitingClients > 5) {
      Logger.warn('High number of waiting database clients', stats);
    }
  }
}

// API monitoring utilities
export class APIMonitor {
  static logRequest(req: Request, startTime: number) {
    const duration = Date.now() - startTime;
    const url = new URL(req.url);

    // Log API performance
    if (duration > 2000) { // Log slow API calls (> 2 seconds)
      Logger.warn('Slow API response detected', {
        method: req.method,
        path: url.pathname,
        duration,
        userAgent: req.headers.get('user-agent'),
      });
    }

    Logger.info('API request completed', {
      method: req.method,
      path: url.pathname,
      status: 200, // Would need to be passed from response
      duration,
      timestamp: new Date(startTime).toISOString(),
    });
  }

  static logError(error: Error, req: Request, statusCode?: number) {
    Logger.error('API request failed', error, {
      method: req.method,
      url: req.url,
      statusCode,
      userAgent: req.headers.get('user-agent'),
      timestamp: new Date().toISOString(),
    });
  }
}

// Health monitoring utilities
export class HealthMonitor {
  private static healthChecks: Map<string, { lastCheck: number; status: 'healthy' | 'unhealthy' }> = new Map();

  static recordHealthCheck(service: string, isHealthy: boolean) {
    this.healthChecks.set(service, {
      lastCheck: Date.now(),
      status: isHealthy ? 'healthy' : 'unhealthy',
    });

    if (!isHealthy) {
      Logger.error(`Health check failed for service: ${service}`);
    }
  }

  static getHealthStatus(): { service: string; status: 'healthy' | 'unhealthy'; lastCheck: number }[] {
    return Array.from(this.healthChecks.entries()).map(([service, data]) => ({
      service,
      status: data.status,
      lastCheck: data.lastCheck,
    }));
  }

  static getOverallHealth(): 'healthy' | 'unhealthy' {
    const unhealthyServices = Array.from(this.healthChecks.values())
      .filter(check => check.status === 'unhealthy');

    return unhealthyServices.length === 0 ? 'healthy' : 'unhealthy';
  }
}

// Memory monitoring utilities
export class MemoryMonitor {
  static logMemoryUsage() {
    const memUsage = process.memoryUsage();
    // Type assertion for extended memory properties that might not exist in all Node.js versions
    const extendedMemUsage = memUsage as typeof memUsage & { external?: number };
    const usage = {
      rss: Math.round(memUsage.rss / 1024 / 1024), // MB
      heapUsed: Math.round((extendedMemUsage.heapUsed || 0) / 1024 / 1024), // MB
      heapTotal: Math.round((extendedMemUsage.heapTotal || 0) / 1024 / 1024), // MB
      external: Math.round((extendedMemUsage.external || 0) / 1024 / 1024), // MB
    };

    Logger.debug('Memory usage stats', usage);

    // Alert on high memory usage
    const heapUsagePercent = ((extendedMemUsage.heapUsed || 0) / (extendedMemUsage.heapTotal || 1)) * 100;
    if (heapUsagePercent > 80) {
      Logger.warn('High heap memory usage detected', {
        ...usage,
        heapUsagePercent: Math.round(heapUsagePercent),
      });
    }

    if (usage.rss > 1024) { // > 1GB RSS
      Logger.warn('High RSS memory usage detected', usage);
    }

    return usage;
  }

  static startMemoryMonitoring(intervalMs: number = 300000) { // 5 minutes default
    setInterval(() => {
      this.logMemoryUsage();
    }, intervalMs);
  }
}

// Export for global error handling
export function handleGlobalError(error: Error, context?: string) {
  Logger.error(`Global error caught: ${context || 'unknown'}`, error, {
    stack: error.stack,
    context,
    timestamp: new Date().toISOString(),
  });
}

export function handleUnhandledRejection(reason: unknown, promise: Promise<unknown>) {
  Logger.error('Unhandled promise rejection', new Error(String(reason)), {
    reason: String(reason),
    promise: String(promise),
    timestamp: new Date().toISOString(),
  });
}

// Initialize monitoring on module load
if (typeof window === 'undefined') {
  // Server-side only
  process.on('unhandledRejection', handleUnhandledRejection);
  process.on('uncaughtException', (error) => {
    handleGlobalError(error, 'uncaught exception');
    // Allow some time for logging before exit
    setTimeout(() => process.exit(1), 1000);
  });

  // Start memory monitoring in production
  if (process.env.NODE_ENV === 'production') {
    MemoryMonitor.startMemoryMonitoring();
  }
}
