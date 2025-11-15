import { Metadata } from 'next'
import { notFound } from 'next/navigation'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowLeft, Calendar, User, Tag, Folder, Clock } from 'lucide-react'
import { BlogLayout } from '@/components/blog/blog-layout'
import { getPayloadClient } from '@/lib/payload/client'

// Type definitions for payload data
interface CategoryData {
  id: string
  name: string
  slug?: string
  description?: string
}

interface TagData {
  id: string
  name: string
  slug?: string
  description?: string
}

interface MediaData {
  id: string
  url: string
  alt?: string
}

interface UserData {
  id: string
  name: string
}

interface PostMeta {
  title?: string
  description?: string
  keywords?: string
}

interface RichTextBlock {
  type: string
  children?: Array<{
    text: string
    bold?: boolean
    italic?: boolean
  }>
}



// Server-side data fetching for ISR
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function getPost(slug: string): Promise<any> {
  const payload = await getPayloadClient()

  const result = await payload.find({
    collection: 'posts',
    where: {
      slug: { equals: slug },
      status: { equals: 'published' },
      publishedAt: { less_than_equal: new Date().toISOString() },
    },
    limit: 1,
    depth: 3, // Deep relationships for full post details
  })

  if (result.docs.length === 0) {
    return null
  }

  return result.docs[0]
}

async function getRelatedPosts(currentPostId: string, categories: string[] = [], limit = 4) {
  const payload = await getPayloadClient()

  return await payload.find({
    collection: 'posts',
    where: {
      id: { not_equals: currentPostId },
      status: { equals: 'published' },
      publishedAt: { less_than_equal: new Date().toISOString() },
      ...(categories.length > 0 && {
        categories: { in: categories },
      }),
    },
    limit,
    sort: '-publishedAt',
    depth: 2,
  })
}

type PageProps = {
  params: Promise<{ slug: string }>
}

// Generate metadata for SEO
export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params
  const post = await getPost(slug)

  if (!post) {
    return {
      title: 'Post Not Found',
    }
  }

  const title = post.meta?.title || post.title
  const description = post.meta?.description || post.excerpt
  const keywords = post.meta?.keywords || post.tags?.map((tag: TagData) => tag.name).join(', ') || ''

  return {
    title,
    description,
    keywords,
    openGraph: {
      title,
      description,
      type: 'article',
      publishedTime: post.publishedAt,
      modifiedTime: post.updatedAt?.toString() || post.publishedAt,
      authors: [post.author?.name].filter(Boolean),
      tags: post.tags?.map((tag: TagData) => tag.name),
      images: post.featuredImage ? [
        {
          url: post.featuredImage.url,
          width: 1200,
          height: 630,
          alt: post.featuredImage.alt || post.title,
        },
      ] : [],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: post.featuredImage ? [post.featuredImage.url] : [],
    },
  }
}

// ISR configuration - revalidate every hour
export const revalidate = 3600

export default async function BlogPostPage({ params }: PageProps) {
  const { slug } = await params
  const post = await getPost(slug)

  if (!post) {
    notFound()
  }

  // Fetch related posts
  const categoryIds = post.categories?.map((cat: CategoryData) => cat.id) || []
  const relatedPosts = await getRelatedPosts(post.id, categoryIds)

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    })
  }

  const getReadingTime = () => {
    // Calculate reading time based on content
    const textContent = (typeof post.content === 'string' ? post.content :
      post.content?.map((block: RichTextBlock) =>
        block.children?.map((child) => child.text).join('') || ''
      ).join(' ') || '')

    const wordCount = textContent.split(/\s+/).length
    const wordsPerMinute = 200
    return Math.ceil(wordCount / wordsPerMinute)
  }

  return (
    <BlogLayout
      breadcrumbs={[
        { label: 'Blog', href: '/blog' },
        { label: post.title, href: `/blog/${post.slug}` },
      ]}
    >
      <article className="max-w-4xl mx-auto">
        {/* Back Link */}
        <div className="mb-8">
          <Link
            href="/blog"
            className="inline-flex items-center gap-2 text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Blog
          </Link>
        </div>

        {/* Featured Image */}
        {post.featuredImage && (
          <div className="relative h-64 md:h-96 lg:h-[500px] mb-8 rounded-lg overflow-hidden">
            <Image
              src={post.featuredImage.url}
              alt={post.featuredImage.alt || post.title}
              fill
              className="object-cover"
              priority
              sizes="(max-width: 768px) 100vw, (max-width: 1024px) 100vw, 100vw"
            />
          </div>
        )}

        {/* Categories */}
        {post.categories && post.categories.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-4">
            {post.categories.map((category: CategoryData) => (
              <Link
                key={category.slug}
                href={`/blog/category/${category.slug}`}
                className="inline-flex items-center gap-1 text-sm font-medium text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 transition-colors"
              >
                <Folder className="w-3 h-3" />
                {category.name}
              </Link>
            ))}
          </div>
        )}

        {/* Title */}
        <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold text-gray-900 dark:text-gray-100 mb-6 leading-tight">
          {post.title}
        </h1>

        {/* Meta Information */}
        <div className="flex flex-wrap items-center gap-6 text-sm text-gray-600 dark:text-gray-400 mb-8 pb-8 border-b border-gray-200 dark:border-gray-700">
          {post.author && (
            <div className="flex items-center gap-2">
              <User className="w-4 h-4" />
              <span>{post.author.name}</span>
            </div>
          )}

          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4" />
            <time dateTime={post.publishedAt}>
              {formatDate(post.publishedAt)}
            </time>
          </div>

          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4" />
            <span>{getReadingTime()} min read</span>
          </div>
        </div>

        {/* Excerpt */}
        {post.excerpt && (
          <div className="text-xl text-gray-600 dark:text-gray-300 mb-8 font-medium leading-relaxed border-l-4 border-blue-500 pl-6">
            {post.excerpt}
          </div>
        )}

        {/* Content */}
        <div className="prose prose-lg dark:prose-invert max-w-none mb-12">
          {/* Render rich text content - this should be replaced with proper rich text renderer */}
          <div className="space-y-4">
            {typeof post.content === 'string' ? (
              <p className="text-gray-800 dark:text-gray-200 leading-relaxed">
                {post.content}
              </p>
            ) : post.content?.map((block: RichTextBlock, index: number) => (
              <div key={index}>
                {block.type === 'paragraph' && (
                  <p className="text-gray-800 dark:text-gray-200 leading-relaxed">
                    {block.children?.map((child, childIndex: number) => (
                      <span
                        key={childIndex}
                        className={child.bold ? 'font-bold' : child.italic ? 'italic' : ''}
                      >
                        {child.text}
                      </span>
                    ))}
                  </p>
                )}
                {block.type === 'heading' && (
                  <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mt-8 mb-4">
                    {block.children?.map((child) => child.text).join('')}
                  </h2>
                )}
                {/* Add more rich text block types as needed */}
              </div>
            )) || (
              <p className="text-gray-800 dark:text-gray-200 leading-relaxed">
                No content available.
              </p>
            )}
          </div>
        </div>

        {/* Tags */}
        {post.tags && post.tags.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-12 pt-8 border-t border-gray-200 dark:border-gray-700">
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300 mr-2">Tags:</span>
            {post.tags.map((tag: TagData) => (
              <Link
                key={tag.slug}
                href={`/blog/tag/${tag.slug}`}
                className="inline-flex items-center gap-1 text-sm px-3 py-1 bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 rounded-full hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
              >
                <Tag className="w-3 h-3" />
                {tag.name}
              </Link>
            ))}
          </div>
        )}

        {/* Related Posts */}
        {relatedPosts.docs.length > 0 && (
          <div className="border-t border-gray-200 dark:border-gray-700 pt-12">
            <h3 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-8">
              Related Articles
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              {relatedPosts.docs.map((relatedPost: any) => (
                <div key={relatedPost.id} className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6 hover:shadow-md transition-shadow">
                  <h4 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-2 line-clamp-2">
                    <Link
                      href={`/blog/${relatedPost.slug}`}
                      className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                    >
                      {relatedPost.title}
                    </Link>
                  </h4>
                  <p className="text-gray-600 dark:text-gray-300 text-sm mb-3 line-clamp-2">
                    {relatedPost.excerpt}
                  </p>
                  <div className="text-xs text-gray-500 dark:text-gray-400">
                    {formatDate(relatedPost.publishedAt)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </article>
    </BlogLayout>
  )
}
