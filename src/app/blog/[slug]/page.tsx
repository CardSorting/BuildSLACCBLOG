import { notFound } from 'next/navigation'
import { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { Calendar, User, Tag, Folder, Clock, Share2, ArrowLeft } from 'lucide-react'
import { BlogLayout } from '@/components/blog/blog-layout'
import { PostCard } from '@/components/blog/post-card'
import { ReadingProgress } from '@/components/reading-progress'
import { payload } from '@/lib/payload/client'
import type { RichTextBlock } from '@/components/blog/post-card'

// Enhanced type definitions with structured data support
interface PostData {
  id: string
  title: string
  slug: string
  excerpt?: string
  content?: RichTextBlock[]
  publishedAt: string
  updatedAt?: string
  author?: { id: string; name: string; email?: string; avatar?: string }
  categories?: Array<{ id: string; name: string; slug: string }>
  tags?: Array<{ id: string; name: string; slug: string }>
  featuredImage?: { id: string; url: string; alt?: string; width?: number; height?: number }
  meta?: { title?: string; description?: string; keywords?: string }
}

// Generate static params for ISR optimization
export async function generateStaticParams() {
  try {
    // Pre-generate the most recent and popular posts
    const result = await payload.posts.findAllPublished({
      limit: 100, // Generate static pages for first 100 posts
      sort: '-publishedAt',
      depth: 0, // Minimal depth for generation
    }) as { docs?: PostData[] }

    if (!result.docs || result.docs.length === 0) {
      return []
    }

    return result.docs.map((post: PostData) => ({
      slug: post.slug,
    }))
  } catch (error) {
    console.error('Error generating static params:', error)
    // Return empty array if generation fails - fallback to dynamic rendering
    return []
  }
}

// Advanced ISR configuration for individual posts
export const revalidate = 3600 // Revalidate individual posts every hour

// Dynamic params for future posts not statically generated
export const dynamicParams = true

// Generate comprehensive metadata with SEO optimization
export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  try {
    const post = await payload.posts.findBySlug(params.slug, 3) as PostData | null

    if (!post) {
      return {
        title: 'Post Not Found',
        description: 'The requested blog post could not be found.',
      }
    }

    const baseUrl = process.env.NEXT_PUBLIC_SERVER_URL || 'https://localhost:3000'
    const postUrl = `${baseUrl}/blog/${post.slug}`

    // Enhanced meta title with length optimization for SEO
    const metaTitle = post.meta?.title || `${post.title} | Our Blog`
    const metaDescription = post.meta?.description || post.excerpt || post.title
    const metaKeywords = post.meta?.keywords || post.tags?.map(tag => tag.name).join(', ')
    const publishedTime = new Date(post.publishedAt).toISOString()
    const modifiedTime = post.updatedAt ? new Date(post.updatedAt).toISOString() : publishedTime

    return {
      title: metaTitle,
      description: metaDescription,
      keywords: metaKeywords,
      authors: post.author ? [{ name: post.author.name }] : [],
      openGraph: {
        title: metaTitle,
        description: metaDescription,
        url: postUrl,
        siteName: 'Our Blog',
        images: post.featuredImage ? [
          {
            url: post.featuredImage.url,
            width: post.featuredImage.width || 1200,
            height: post.featuredImage.height || 630,
            alt: post.featuredImage.alt || post.title,
          },
        ] : [],
        locale: 'en_US',
        type: 'article',
        publishedTime,
        modifiedTime,
        authors: post.author ? [post.author.name] : [],
        tags: post.tags?.map(tag => tag.name),
        section: post.categories?.[0]?.name,
      },
      twitter: {
        card: 'summary_large_image',
        title: metaTitle,
        description: metaDescription,
        images: post.featuredImage ? [post.featuredImage.url] : [],
        creator: '@ourblog',
        site: '@ourblog',
      },
      alternates: {
        canonical: postUrl,
      },
      robots: {
        index: true,
        follow: true,
        googleBot: {
          index: true,
          follow: true,
          'max-video-preview': -1,
          'max-image-preview': 'large',
          'max-snippet': -1,
        },
      },
    }
  } catch (error) {
    console.error('Error generating metadata:', error)
    return {
      title: 'Blog Post',
      description: 'Read our latest blog content.',
    }
  }
}

// Utility functions for post analysis
function calculateReadingTime(content?: RichTextBlock[], excerpt?: string): number {
  // Estimate based on average reading speed of 200 words per minute
  let totalWords = 0

  // Count words in excerpt
  if (excerpt) {
    totalWords += excerpt.split(/\s+/).length
  }

  // Count words in content (simplified)
  if (content) {
    const contentText = JSON.stringify(content).replace(/<[^>]*>/g, '').replace(/[^\w\s]/g, '')
    totalWords += contentText.split(/\s+/).length
  }

  // Minimum 1 minute reading time
  return Math.max(1, Math.ceil(totalWords / 200))
}

function extractPlainText(content?: RichTextBlock[]): string {
  if (!content) return ''

  return content
    .map(block => {
      if (block.type === 'paragraph' && block.children) {
        return block.children
          .map((child: unknown) => {
            if (typeof child === 'object' && child !== null && 'text' in child) {
              return String(child.text || '')
            }
            return ''
          })
          .join('')
      }
      return ''
    })
    .join('\n')
    .trim()
}

// Fetch related posts based on categories and tags
async function getRelatedPosts(currentPostId: string, categories: string[], tags: string[], limit = 4) {
  try {
    // Find posts that share categories or tags, excluding current post
    const relatedPosts = await payload.posts.findAllPublished({
      where: {
        and: [
          {
            id: {
              not_equals: currentPostId
            }
          },
          {
            or: [
              {
                categories: {
                  in: categories
                }
              },
              {
                tags: {
                  in: tags
                }
              }
            ]
          },
          {
            status: {
              equals: 'published'
            }
          },
          {
            publishedAt: {
              less_than_equal: new Date().toISOString()
            }
          }
        ]
      },
      limit,
      sort: '-publishedAt',
      depth: 1,
    }) as { docs: PostData[] }

    return relatedPosts.docs
  } catch (error) {
    console.error('Error fetching related posts:', error)
    return []
  }
}

interface PostPageProps {
  params: {
    slug: string
  }
}

export default async function PostPage({ params }: PostPageProps) {
  const post = await payload.posts.findBySlug(params.slug, 3) as PostData | null

  if (!post) {
    notFound()
  }

  // Calculate reading time and prepare related posts
  const readingTime = calculateReadingTime(post.content as RichTextBlock[], post.excerpt)
  const categoryIds = post.categories?.map(cat => cat.id) || []
  const tagIds = post.tags?.map(tag => tag.id) || []
  const relatedPosts = await getRelatedPosts(post.id, categoryIds, tagIds)

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    })
  }

  const baseUrl = process.env.NEXT_PUBLIC_SERVER_URL || 'https://localhost:3000'
  const postUrl = `${baseUrl}/blog/${post.slug}`

  // Structured data for SEO
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    description: post.excerpt || post.title,
    image: post.featuredImage ? [post.featuredImage.url] : [],
    datePublished: post.publishedAt,
    dateModified: post.updatedAt || post.publishedAt,
    author: post.author ? {
      '@type': 'Person',
      name: post.author.name,
      ...(post.author.email && { email: post.author.email }),
    } : undefined,
    publisher: {
      '@type': 'Organization',
      name: 'Our Blog',
      logo: {
        '@type': 'ImageObject',
        url: `${baseUrl}/logo.png`, // Update with actual logo URL
      },
    },
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': postUrl,
    },
    keywords: post.tags?.map(tag => tag.name).join(', '),
    articleSection: post.categories?.[0]?.name,
    wordCount: calculateReadingTime(post.content as RichTextBlock[], post.excerpt) * 200,
    timeRequired: `PT${readingTime}M`,
    ...(post.categories && {
      about: post.categories.map(cat => ({
        '@type': 'Thing',
        name: cat.name,
      })),
    }),
  }

  // Breadcrumb data for navigation
  const breadcrumbs = [
    { label: 'Home', href: '/' },
    { label: 'Blog', href: '/blog' },
    ...(post.categories?.[0] ? [
      { label: post.categories[0].name, href: `/blog?category=${post.categories[0].slug}` },
    ] : []),
    { label: post.title, href: `/blog/${post.slug}` },
  ]

  return (
    <>
      <ReadingProgress />
      <BlogLayout title={post.title} breadcrumbs={breadcrumbs}>
        <article className="max-w-4xl mx-auto">
        {/* Structured Data */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(structuredData),
          }}
        />

        {/* Article Header */}
        <header className="mb-8">
          {/* Back to Blog Link */}
          <Link
            href="/blog"
            className="inline-flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 mb-6 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Blog
          </Link>

          {/* Categories */}
          {post.categories && post.categories.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-4">
              {post.categories.map((category) => (
                <Link
                  key={category.id}
                  href={`/blog?category=${category.slug}`}
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 transition-colors px-2 py-1 bg-blue-50 dark:bg-blue-900/20 rounded-full"
                >
                  <Folder className="w-3 h-3" />
                  {category.name}
                </Link>
              ))}
            </div>
          )}

          {/* Title */}
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-gray-900 dark:text-gray-100 mb-6 leading-tight">
            {post.title}
          </h1>

          {/* Excerpt */}
          {post.excerpt && (
            <p className="text-lg text-gray-600 dark:text-gray-300 mb-6 leading-relaxed">
              {post.excerpt}
            </p>
          )}

          {/* Article Meta */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 py-4 border-t border-b border-gray-200 dark:border-gray-700">
            <div className="flex flex-wrap items-center gap-4 text-sm text-gray-500 dark:text-gray-400">
              {/* Author */}
              {post.author && (
                <div className="flex items-center gap-2">
                  {post.author.avatar && (
                    <Image
                      src={post.author.avatar}
                      alt={post.author.name}
                      width={32}
                      height={32}
                      className="rounded-full"
                    />
                  )}
                  <div className="flex items-center gap-1">
                    <User className="w-4 h-4" />
                    <span>By {post.author.name}</span>
                  </div>
                </div>
              )}

              {/* Published Date */}
              <div className="flex items-center gap-1">
                <Calendar className="w-4 h-4" />
                <time dateTime={post.publishedAt}>
                  {formatDate(post.publishedAt)}
                </time>
              </div>

              {/* Reading Time */}
              <div className="flex items-center gap-1">
                <Clock className="w-4 h-4" />
                <span>{readingTime} min read</span>
              </div>

              {/* Updated Date */}
              {post.updatedAt && post.updatedAt !== post.publishedAt && (
                <div className="text-xs text-gray-400">
                  Updated {formatDate(post.updatedAt)}
                </div>
              )}
            </div>

            {/* Share Button */}
            <button
              onClick={() => {
                if (navigator.share) {
                  navigator.share({
                    title: post.title,
                    text: post.excerpt,
                    url: postUrl,
                  })
                } else {
                  navigator.clipboard.writeText(postUrl)
                  // You could add a toast notification here
                }
              }}
              className="inline-flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 transition-colors"
              aria-label="Share this article"
            >
              <Share2 className="w-4 h-4" />
              Share
            </button>
          </div>
        </header>

        {/* Featured Image */}
        {post.featuredImage && (
          <div className="mb-8">
            <div className="relative aspect-video rounded-lg overflow-hidden">
              <Image
                src={post.featuredImage.url}
                alt={post.featuredImage.alt || post.title}
                fill
                className="object-cover"
                priority
                sizes="(max-width: 1024px) 100vw, 1024px"
              />
            </div>
            {post.featuredImage.alt && (
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-2 italic">
                {post.featuredImage.alt}
              </p>
            )}
          </div>
        )}

        {/* Article Content */}
        <div className="prose prose-lg dark:prose-invert max-w-none mb-12">
          {/* This would be replaced with proper Rich Text rendering */}
          {post.content ? (
            <div className="text-gray-800 dark:text-gray-200 leading-relaxed">
              {extractPlainText(post.content as RichTextBlock[]).split('\n').map((paragraph, index) => (
                <p key={index} className="mb-4">
                  {paragraph}
                </p>
              ))}
            </div>
          ) : (
            <p className="text-gray-600 dark:text-gray-400 italic">
              Content coming soon...
            </p>
          )}
        </div>

        {/* Article Footer */}
        <footer className="border-t border-gray-200 dark:border-gray-700 pt-8">
          {/* Tags */}
          {post.tags && post.tags.length > 0 && (
            <div className="mb-8">
              <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100 mb-3">
                Tags
              </h3>
              <div className="flex flex-wrap gap-2">
                {post.tags.map((tag) => (
                  <Link
                    key={tag.id}
                    href={`/blog?tag=${tag.slug}`}
                    className="inline-flex items-center gap-1 text-sm px-3 py-1 bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 rounded-full hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
                  >
                    <Tag className="w-3 h-3" />
                    {tag.name}
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Social Share Buttons */}
          <div className="mb-8">
            <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100 mb-3">
              Share this article
            </h3>
            <div className="flex gap-2">
              <button
                onClick={() => {
                  const url = `https://twitter.com/intent/tweet?text=${encodeURIComponent(post.title)}&url=${encodeURIComponent(postUrl)}`
                  window.open(url, '_blank', 'noopener,noreferrer,width=600,height=400')
                }}
                className="inline-flex items-center gap-2 px-4 py-2 bg-blue-500 text-white rounded-md hover:bg-blue-600 transition-colors"
                aria-label="Share on Twitter"
              >
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M23.953 4.57a10 10 0 01-2.825.775 4.958 4.958 0 002.163-2.723c-.951.555-2.005.959-3.127 1.184a4.92 4.92 0 00-8.384 4.482C7.69 8.095 4.067 6.13 1.64 3.162a4.822 4.822 0 00-.666 2.475c0 1.71.87 3.213 2.188 4.096a4.904 4.904 0 01-2.228-.616v.06a4.923 4.923 0 003.946 4.827 4.996 4.996 0 01-2.212.085 4.936 4.936 0 004.604 3.417 9.867 9.867 0 01-6.102 2.105c-.39 0-.779-.023-1.17-.067a13.995 13.995 0 007.557 2.209c9.053 0 13.998-7.496 13.998-13.985 0-.21 0-.42-.015-.63A9.935 9.935 0 0024 4.59z"/>
                </svg>
                Twitter
              </button>

              <button
                onClick={() => {
                  const url = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(postUrl)}`
                  window.open(url, '_blank', 'noopener,noreferrer,width=600,height=600')
                }}
                className="inline-flex items-center gap-2 px-4 py-2 bg-blue-700 text-white rounded-md hover:bg-blue-800 transition-colors"
                aria-label="Share on LinkedIn"
              >
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
                </svg>
                LinkedIn
              </button>
            </div>
          </div>
        </footer>

        {/* Related Posts */}
        {relatedPosts.length > 0 && (
          <section className="border-t border-gray-200 dark:border-gray-700 pt-8">
            <h3 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-6">
              Related Articles
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {relatedPosts.slice(0, 4).map((relatedPost) => (
                <PostCard
                  key={relatedPost.id}
                  post={{
                    ...relatedPost,
                    author: relatedPost.author || { name: 'Unknown Author' },
                    meta: { readingTime: calculateReadingTime(relatedPost.content as RichTextBlock[], relatedPost.excerpt) }
                  }}
                />
              ))}
            </div>
          </section>
        )}

        {/* Navigation */}
        <nav className="border-t border-gray-200 dark:border-gray-700 pt-8 mt-8">
          <Link
            href="/blog"
            className="inline-flex items-center gap-2 text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 font-medium"
          >
            <ArrowLeft className="w-4 h-4" />
            View all articles
          </Link>
        </nav>
      </article>
    </BlogLayout>
    </>
  )
}
