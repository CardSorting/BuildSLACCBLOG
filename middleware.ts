import { NextRequest, NextResponse } from 'next/server';

// Rate limiting configuration
const RATE_LIMIT_WINDOW = 60 * 1000; // 1 minute
const RATE_LIMIT_MAX_REQUESTS = 100; // Max requests per window

// In-memory rate limiting store (production should use Redis/external store)
const rateLimitStore = new Map<string, { count: number; resetTime: number }>();

// Bot protection patterns
const BOT_PATTERNS = [
  /bot|spider|crawl|scrape|curl|wget|python-requests|scrapy|selenium/i,
  /ahrefsbot|semrushbot|mj12bot|morpheus|dotbot|rogerbot/i,
];

// Paths that need stricter rate limiting
const SENSITIVE_PATHS = [
  '/api/',
  '/admin',
  '/payload-api',
];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const userAgent = request.headers.get('user-agent') || '';

  // Skip middleware for static assets and health checks
  if (
    pathname.startsWith('/_next/') ||
    pathname.startsWith('/public/') ||
    pathname.includes('/api/health') ||
    pathname.includes('.')
  ) {
    return NextResponse.next();
  }

  // Enhanced security headers
  const response = NextResponse.next();
  addSecurityHeaders(response);

  // Rate limiting
  if (isRateLimited(request)) {
    return new NextResponse('Too Many Requests', {
      status: 429,
      headers: {
        'Retry-After': '60',
        'X-RateLimit-Limit': RATE_LIMIT_MAX_REQUESTS.toString(),
        'X-RateLimit-Remaining': '0',
        'X-RateLimit-Reset': getResetTime().toString(),
      },
    });
  }

  // Bot protection
  if (isBotRequest(userAgent)) {
    return new NextResponse('Access Denied', {
      status: 403,
      headers: {
        'X-Blocked-Reason': 'bot-detection',
      },
    });
  }

  // SQL injection protection
  if (hasSQLInjection(request)) {
    return new NextResponse('Bad Request', {
      status: 400,
      headers: {
        'X-Blocked-Reason': 'suspicious-pattern',
      },
    });
  }

  // Request size limiting for API routes
  if (pathname.startsWith('/api/') && request.method === 'POST') {
    const contentLength = request.headers.get('content-length');
    if (contentLength && parseInt(contentLength) > 10 * 1024 * 1024) { // 10MB
      return new NextResponse('Payload Too Large', { status: 413 });
    }
  }

  return response;
}

function addSecurityHeaders(response: NextResponse) {
  // Basic security headers
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-XSS-Protection', '1; mode=block');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');

  // Content Security Policy
  response.headers.set(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' *.google-analytics.com *.googletagmanager.com",
      "style-src 'self' 'unsafe-inline' fonts.googleapis.com",
      "font-src 'self' fonts.gstatic.com",
      "img-src 'self' data: https: *.imgix.net *.cloudinary.com",
      "connect-src 'self' *.sentry.io *.vercel-analytics.com",
      "media-src 'self'",
      "object-src 'none'",
      "frame-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join('; ')
  );

  // Permission policy
  response.headers.set(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=(), payment=(), usb=()'
  );

  // Cache control for different routes
  if (response.url.includes('/api/')) {
    response.headers.set('Cache-Control', 'no-cache, no-store, must-revalidate');
  } else if (response.url.includes('/_next/static/')) {
    response.headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  } else {
    response.headers.set('Cache-Control', 'public, max-age=300, s-maxage=86400');
  }
}

function getClientIP(request: NextRequest): string {
  // Get client IP from various headers (for reverse proxy/load balancer scenarios)
  return (
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip') ||
    request.headers.get('cf-connecting-ip') ||
    'unknown'
  );
}

function isRateLimited(request: NextRequest): boolean {
  const { pathname } = request.nextUrl;
  const ip = getClientIP(request);
  const now = Date.now();

  // Determine rate limit based on path sensitivity
  const isSensitivePath = SENSITIVE_PATHS.some(path => pathname.startsWith(path));
  const maxRequests = isSensitivePath ? 20 : RATE_LIMIT_MAX_REQUESTS;

  const key = `${ip}:${pathname}`;
  const record = rateLimitStore.get(key);

  if (!record || now > record.resetTime) {
    // New window
    rateLimitStore.set(key, {
      count: 1,
      resetTime: now + RATE_LIMIT_WINDOW,
    });
    return false;
  }

  if (record.count >= maxRequests) {
    return true;
  }

  record.count++;
  return false;
}

function getResetTime(): number {
  return Math.ceil((Date.now() + RATE_LIMIT_WINDOW) / 1000);
}

function isBotRequest(userAgent: string): boolean {
  return BOT_PATTERNS.some(pattern => pattern.test(userAgent));
}

function hasSQLInjection(request: NextRequest): boolean {
  const patterns = [
    /(\b(union|select|insert|update|delete|drop|create|alter|exec|execute)\b)/i,
    /['";]|--/,
    /(\bor\b\s+\d+\s*=\s*\d+)/i,
    /(<script|>|<|\/script>)/i,
  ];

  const url = request.url;
  const body = request.body?.toString() || '';

  return patterns.some(pattern => pattern.test(url) || pattern.test(body));
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public files with extensions
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)',
  ],
};
