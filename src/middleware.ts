import { NextRequest, NextResponse } from 'next/server'
import type { NextFetchEvent } from 'next/server'

// Fly.io Global Edge Optimizations Middleware
export function middleware(request: NextRequest, event: NextFetchEvent) {
  const response = NextResponse.next()

  // Get user region from Fly.io headers
  const userRegion = request.headers.get('fly-client-ip') ||
                    request.headers.get('x-forwarded-for') ||
                    request.headers.get('cf-ray') ||
                    'unknown'

  // Fly.io specific security headers optimized for global deployment
  const securityHeaders = {
    'X-Frame-Options': 'DENY',
    'X-Content-Type-Options': 'nosniff',
    'X-XSS-Protection': '1; mode=block',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    // Fly.io specific headers for global edge optimization
    'X-Fly-Region': userRegion,
    'X-Fly-App': process.env.FLY_APP_NAME || 'unknown',
    'Vary': 'Accept-Encoding, User-Agent',
    // HSTS for Fly.io HTTPS
    'Strict-Transport-Security': 'max-age=31536000; includeSubDomains; preload',
  }

  // Apply security headers
  Object.entries(securityHeaders).forEach(([key, value]) => {
    response.headers.set(key, value)
  })

  // Enhanced caching for Fly.io global CDN
  const { pathname } = request.nextUrl

  // Blog posts - cache heavily on Fly.io edge
  if (pathname.startsWith('/blog/') && pathname !== '/blog') {
    response.headers.set(
      'Cache-Control',
      'public, s-maxage=3600, stale-while-revalidate=7200, max-age=1800'
    )
    response.headers.set('CDN-Cache-Control', 'max-age=3600')
    response.headers.set('Vercel-CDN-Cache-Control', 'max-age=3600')
  }

  // Static assets - very long cache
  if (pathname.startsWith('/_next/static/') || pathname.match(/\.(css|js|ico|png|jpg|jpeg|gif|svg|woff|woff2)$/)) {
    response.headers.set(
      'Cache-Control',
      'public, max-age=31536000, s-maxage=31536000, immutable'
    )
    response.headers.set('CDN-Cache-Control', 'max-age=31536000')
  }

  // API routes - shorter cache for dynamic content
  if (pathname.startsWith('/api/')) {
    // Don't cache API routes that shouldn't be cached
    if (!pathname.includes('/revalidate') && !pathname.includes('/preview') && !pathname.includes('/health')) {
      response.headers.set(
        'Cache-Control',
        'public, s-maxage=300, stale-while-revalidate=600, max-age=60'
      )
    }
  }

  // RSS and sitemap - cache but allow revalidation
  if (pathname === '/sitemap.xml' || pathname === '/blog/rss') {
    response.headers.set(
      'Cache-Control',
      'public, s-maxage=3600, stale-while-revalidate=7200, max-age=1800'
    )
  }

  // Add performance hints for Fly.io
  response.headers.set('Server-Timing', `region;desc="${userRegion}"`)

  return response
}

// Only run middleware on specific paths for performance
export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     */
    '/((?!api|_next/static|_next/image|favicon.ico).*)',
  ],
}
