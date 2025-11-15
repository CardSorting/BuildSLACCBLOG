import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

// Simple rate limiting with in-memory storage
// In production, consider using Redis or similar
const rateLimiting = new Map<string, { count: number; resetTime: number }>()

const RATE_LIMIT_REQUESTS = 100 // requests per window
const RATE_LIMIT_WINDOW = 60 * 1000 // 1 minute in milliseconds
const BLOCK_DURATION = 15 * 60 * 1000 // 15 minutes

// Enhanced security middleware
export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl
  const userAgent = request.headers.get('user-agent') || ''
  const ip = request.headers.get('x-forwarded-for') ||
             request.headers.get('x-real-ip') ||
             'unknown'

  // Skip rate limiting for static assets
  if (pathname.startsWith('/_next/') ||
      pathname.startsWith('/public/') ||
      pathname.endsWith('.ico') ||
      pathname.endsWith('.png') ||
      pathname.endsWith('.jpg') ||
      pathname.endsWith('.jpeg') ||
      pathname.endsWith('.gif') ||
      pathname.endsWith('.svg') ||
      pathname.endsWith('.webp')) {
    return NextResponse.next()
  }

  // Enhanced bot detection
  const suspiciousPatterns = [
    /(bot|crawler|spider|scraper)/i,
    /python/i,
    /curl/i,
    /wget/i,
    /(sqlmap|nikto|nmap)/i,
    /masscan/i,
    /dirbuster/i,
    /gobuster/i,
    /burpsuite/i,
    /postman/i,
  ]

  const isSuspicious = suspiciousPatterns.some(pattern => pattern.test(userAgent))

  // Rate limiting for API routes and suspicious requests
  if (pathname.startsWith('/api/') || isSuspicious) {
    const now = Date.now()
    const rateLimitKey = `${ip}:${pathname}`

    // Clean up expired entries occasionally
    if (Math.random() < 0.01) { // 1% chance to cleanup
      for (const [key, data] of rateLimiting.entries()) {
        if (data.resetTime < now) {
          rateLimiting.delete(key)
        }
      }
    }

    const userLimit = rateLimiting.get(rateLimitKey)
    const isBlocked = userLimit && now < userLimit.resetTime

    if (isBlocked) {
      // Return rate limit exceeded response
      return new NextResponse(
        JSON.stringify({
          error: 'Too many requests',
          message: isSuspicious
            ? 'Suspicious activity detected. Access temporarily blocked.'
            : 'Rate limit exceeded. Please try again later.',
          retryAfter: Math.ceil((userLimit!.resetTime - now) / 1000)
        }),
        {
          status: 429,
          headers: {
            'Content-Type': 'application/json',
            'Retry-After': Math.ceil((userLimit!.resetTime - now) / 1000).toString(),
            'X-RateLimit-Limit': RATE_LIMIT_REQUESTS.toString(),
            'X-RateLimit-Remaining': '0',
            'X-RateLimit-Reset': userLimit!.resetTime.toString(),
          },
        }
      )
    }

    // Update rate limit counter
    if (userLimit) {
      userLimit.count++
      if (userLimit.count > RATE_LIMIT_REQUESTS && userLimit.resetTime < now) {
        // Reset counter and set block time
        userLimit.count = 1
        userLimit.resetTime = now + BLOCK_DURATION
      }
    } else {
      rateLimiting.set(rateLimitKey, {
        count: 1,
        resetTime: now + RATE_LIMIT_WINDOW
      })
    }

    // Add rate limiting headers to response
    const response = NextResponse.next()
    const currentLimit = rateLimiting.get(rateLimitKey)
    if (currentLimit) {
      const remaining = Math.max(0, RATE_LIMIT_REQUESTS - currentLimit.count)
      response.headers.set('X-RateLimit-Limit', RATE_LIMIT_REQUESTS.toString())
      response.headers.set('X-RateLimit-Remaining', remaining.toString())
      response.headers.set('X-RateLimit-Reset', currentLimit.resetTime.toString())
    }
  }

  // Security headers for all requests
  const response = NextResponse.next()

  // Additional security headers
  response.headers.set('X-Content-Type-Options', 'nosniff')
  response.headers.set('X-Frame-Options', 'DENY')
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')
  response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), interest-cohort=()')

  // Prevent common attacks
  if (pathname.startsWith('/admin')) {
    response.headers.set('X-Frame-Options', 'DENY')
    response.headers.set('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:;")
  }

  // SEO improvements
  if (pathname === '/' || pathname.startsWith('/blog')) {
    response.headers.set('X-Robots-Tag', 'index, follow')
  }

  return response
}

// Configure middleware to run on specific paths
export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public folder
     */
    '/((?!_next/static|_next/image|favicon.ico|public/).*)',
  ],
}
