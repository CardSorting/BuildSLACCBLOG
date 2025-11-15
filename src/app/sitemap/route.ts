import { NextRequest, NextResponse } from 'next/server'
import { payload } from '@/lib/payload/client'

// Sitemap configuration
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://your-domain.com'

interface SitemapUrl {
  loc: string
  lastmod?: string
  changefreq?: string
  priority?: number
}

export async function GET(request: NextRequest) {
  try {
    // Fetch all published posts for sitemap
    const postsResult = await payload.posts.findAllPublished({
      limit: 1000, // Include up to 1000 posts
      depth: 0, // Minimal depth for sitemap
      sort: '-publishedAt',
    }) as { docs: Array<{ slug: string; updatedAt?: string; publishedAt: string }> }

    // Fetch categories and tags for sitemap
    const [categoriesResult, tagsResult] = await Promise.all([
      payload.categories.find({ limit: 100 }) as Promise<{ docs: Array<{ slug: string; updatedAt?: string }> }>,
      payload.tags.find({ limit: 100 }) as Promise<{ docs: Array<{ slug: string; updatedAt?: string }> }>,
    ])

    const posts = postsResult.docs || []
    const categories = categoriesResult.docs || []
    const tags = tagsResult.docs || []

    // Build sitemap URLs
    const sitemapUrls: SitemapUrl[] = [
      // Homepage
      {
        loc: SITE_URL,
        lastmod: new Date().toISOString(),
        changefreq: 'daily',
        priority: 1.0,
      },
      // Blog index
      {
        loc: `${SITE_URL}/blog`,
        lastmod: posts[0]?.publishedAt || new Date().toISOString(),
        changefreq: 'daily',
        priority: 0.9,
      },
      // Individual posts
      ...posts.map((post) => ({
        loc: `${SITE_URL}/blog/${post.slug}`,
        lastmod: post.updatedAt || post.publishedAt,
        changefreq: 'weekly' as const,
        priority: 0.8,
      })),
      // Categories
      ...categories.map((category) => ({
        loc: `${SITE_URL}/blog/category/${category.slug}`,
        lastmod: category.updatedAt || new Date().toISOString(),
        changefreq: 'weekly' as const,
        priority: 0.7,
      })),
      // Tags
      ...tags.map((tag) => ({
        loc: `${SITE_URL}/blog/tag/${tag.slug}`,
        lastmod: tag.updatedAt || new Date().toISOString(),
        changefreq: 'monthly' as const,
        priority: 0.6,
      })),
    ]

    // Generate XML sitemap
    const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapUrls.map((url) => `  <url>
    <loc>${url.loc}</loc>
    ${url.lastmod ? `<lastmod>${url.lastmod}</lastmod>` : ''}
    ${url.changefreq ? `<changefreq>${url.changefreq}</changefreq>` : ''}
    ${url.priority ? `<priority>${url.priority}</priority>` : ''}
  </url>`).join('\n')}
</urlset>`

    return new NextResponse(sitemapXml, {
      headers: {
        'Content-Type': 'application/xml; charset=utf-8',
        'Cache-Control': 'public, max-age=3600, s-maxage=3600', // Cache for 1 hour
      },
    })
  } catch (error) {
    console.error('Sitemap generation error:', error)
    return new NextResponse('Sitemap generation failed', { status: 500 })
  }
}
