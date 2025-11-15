import { NextResponse } from 'next/server'

// Dynamic robots.txt generation for SEO
export async function GET() {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://your-domain.com'

  // Allow all content in production, restrict in development/staging
  const isProduction = process.env.NODE_ENV === 'production'
  const isStaging = process.env.VERCEL_ENV === 'preview' || process.env.FLY_APP_NAME?.includes('staging')

  let robotsTxt = ''

  if (isProduction) {
    // Production: Allow all major search engines
    robotsTxt = `User-agent: *
Allow: /

# Sitemap
Sitemap: ${baseUrl}/sitemap.xml

# Crawl-delay for polite crawling
Crawl-delay: 1

# Disallow admin and API routes from indexing
Disallow: /admin/
Disallow: /api/

# Allow important dynamic routes
Allow: /blog/
Allow: /blog/rss
Allow: /
`
  } else if (isStaging) {
    // Staging: Restrict search engines
    robotsTxt = `User-agent: *
Disallow: /

# Allow specific testing tools
User-agent: Googlebot
Disallow:

# Sitemap for testing
Sitemap: ${baseUrl}/sitemap.xml
`
  } else {
    // Development: Block all crawlers
    robotsTxt = `User-agent: *
Disallow: /

# Block all content during development
`
  }

  return new NextResponse(robotsTxt, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, s-maxage=3600', // Cache for 1 hour
    },
  })
}
