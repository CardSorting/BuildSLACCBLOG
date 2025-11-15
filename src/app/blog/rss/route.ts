import { NextRequest, NextResponse } from 'next/server'
import { payload } from '@/lib/payload/client'

// RSS feed configuration
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://your-domain.com'
const SITE_NAME = 'Your Blog Name'
const SITE_DESCRIPTION = 'Your blog description'

// Type definitions for RSS generation
interface PostData {
  id: string
  title: string
  slug: string
  excerpt?: string
  content?: unknown
  publishedAt: string
  author?: { id: string; name: string; email?: string }
  categories?: Array<{ id: string; name: string }>
  tags?: Array<{ id: string; name: string }>
  featuredImage?: { id: string; url: string; alt?: string }
}

interface RichTextBlock {
  type: string
  children?: Array<{ text: string }>
}

export async function GET(request: NextRequest) {
  try {
    // Fetch published posts with full content for RSS
    const result = await payload.posts.findAllPublished({
      limit: 50, // Include last 50 posts
      depth: 3, // Full depth for RSS content
      sort: '-publishedAt',
    }) as { docs: PostData[] }

    const posts = result.docs || []

    // Generate RSS XML
    const rssItems = posts.map((post: PostData) => {
      const postUrl = `${SITE_URL}/blog/${post.slug}`
      const publishedDate = new Date(post.publishedAt).toUTCString()

      // Extract plain text from rich text content
      const extractTextContent = (content: unknown): string => {
        if (!content) return post.excerpt || ''

        if (typeof content === 'string') return content

        if (Array.isArray(content)) {
          return content.map((block: unknown) => {
            const richBlock = block as RichTextBlock
            if (richBlock.children) {
              return richBlock.children.map((child) => child.text).join('')
            }
            return ''
          }).join('\n')
        }

        return post.excerpt || ''
      }

      const content = `<![CDATA[
        ${extractTextContent(post.content)}
        ${post.featuredImage ? `<p><img src="${post.featuredImage.url}" alt="${post.featuredImage.alt || post.title}" /></p>` : ''}
      ]]>`

      return `
    <item>
      <title><![CDATA[${post.title}]]></title>
      <description>${content}</description>
      <link>${postUrl}</link>
      <guid>${postUrl}</guid>
      <pubDate>${publishedDate}</pubDate>
      ${post.author ? `<author><![CDATA[${post.author.name}]]></author>` : ''}
      <category><![CDATA[Blog]]></category>
      ${post.categories?.map((cat) => `<category><![CDATA[${cat.name}]]></category>`).join('') || ''}
      ${post.tags?.map((tag) => `<category><![CDATA[${tag.name}]]></category>`).join('') || ''}
    </item>`
    }).join('')

    const rssXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title><![CDATA[${SITE_NAME}]]></title>
    <description><![CDATA[${SITE_DESCRIPTION}]]></description>
    <link>${SITE_URL}</link>
    <atom:link href="${SITE_URL}/blog/rss" rel="self" type="application/rss+xml" />
    <language>en-us</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
    <generator>Payload CMS + Next.js</generator>
    <managingEditor>editor@your-domain.com</managingEditor>
    <webMaster>webmaster@your-domain.com</webMaster>
    ${rssItems}
  </channel>
</rss>`

    return new NextResponse(rssXml, {
      headers: {
        'Content-Type': 'application/xml; charset=utf-8',
        'Cache-Control': 'public, max-age=3600, s-maxage=3600', // Cache for 1 hour
      },
    })
  } catch (error) {
    console.error('RSS generation error:', error)
    return new NextResponse('RSS feed generation failed', { status: 500 })
  }
}
