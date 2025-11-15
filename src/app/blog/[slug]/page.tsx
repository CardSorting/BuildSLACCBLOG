import { Metadata } from 'next'
import { notFound } from 'next/navigation'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowLeft, Calendar, User, Tag, Folder, Clock } from 'lucide-react'
import { BlogLayout } from '@/components/blog/blog-layout'
import { getPayloadClient } from '@/lib/payload/client'
import Script from 'next/script'

// Type definitions
interface PostData {
  id: string
  title: string
  slug: string
  excerpt?: string
  content?: unknown
  publishedAt: string
  updatedAt?: string
  author?: { id: string; name: string; email?: string }
  categories?: Array<{ id: string; name: string }>
  tags?: Array<{ id: string; name: string }>
  featuredImage?: { id: string; url: string; alt?: string }
  meta?: { title?: string; description?: string; keywords?: string }
}

// Structured Data component for SEO
function StructuredData({ post, url }: { post: PostData, url: string }) {
  const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://your-domain.com'

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    description: post.excerpt || post.meta?.description,
    image: post.featuredImage
      ? `${SITE_URL}${post.featuredImage.url}`
      : undefined,
    author: {
      '@type': 'Person',
      name: post.author?.name || 'Anonymous'
    },
    publisher: {
      '@type': 'Organization',
      name: 'Your Blog Name',
      logo: {
        '@type': 'ImageObject',
        url: `${SITE_URL}/logo.png`
      }
    },
    datePublished: post.publishedAt,
    dateModified: post.updatedAt || post.publishedAt,
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': url
    },
    articleSection: post.categories?.[0]?.name || 'Blog',
    keywords: post.tags?.map((tag) => tag.name).join(', ') || '',
    url: url,
    ...(post.categories && {
      about: post.categories.map((cat) => ({
        '@type': 'Thing',
        name: cat.name
      }))
    })
  }

  return (
    <Script
      id="structured-data"
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(jsonLd, null, 2),
      }}
    />
  )
}
