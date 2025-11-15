'use client'

import Image from 'next/image'
import Link from 'next/link'
import { Calendar, User, Tag, Folder } from 'lucide-react'

type Post = {
  id: string
  title: string
  slug: string
  excerpt?: string
  publishedAt: string
  author: {
    name: string
  }
  content?: RichTextBlock[] | string
  categories?: Array<{
    name: string
    slug: string
  }>
  tags?: Array<{
    name: string
    slug: string
  }>
  featuredImage?: {
    url: string
    alt?: string
  }
  meta?: {
    readingTime?: number
  }
}

export interface RichTextBlock {
  type: string
  children?: Array<{
    text: string
    bold?: boolean
    italic?: boolean
    [key: string]: unknown
  }>
}

interface PostCardProps {
  post: Post
  className?: string
}

export function PostCard({ post, className = '' }: PostCardProps) {
  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    })
  }

  const getReadingTime = () => {
    // Simple reading time calculation (roughly 200 words per minute)
    if (post.meta?.readingTime) return post.meta.readingTime
    return Math.ceil((post.excerpt?.split(' ').length || 0) / 200) + Math.ceil((post.content?.toString().length || 0) / 1000)
  }

  return (
    <article className={`bg-white dark:bg-gray-900 rounded-lg shadow-md overflow-hidden border border-gray-200 dark:border-gray-800 hover:shadow-lg transition-shadow duration-300 ${className}`}>
      {post.featuredImage && (
        <div className="relative h-48 sm:h-64">
          <Image
            src={post.featuredImage.url}
            alt={post.featuredImage.alt || post.title}
            fill
            className="object-cover"
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
          />
        </div>
      )}

      <div className="p-6">
        {/* Categories */}
        {post.categories && post.categories.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-3">
            {post.categories.slice(0, 2).map((category) => (
              <Link
                key={category.slug}
                href={`/blog/category/${category.slug}`}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 transition-colors"
              >
                <Folder className="w-3 h-3" />
                {category.name}
              </Link>
            ))}
          </div>
        )}

        {/* Title */}
        <h2 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-gray-100 mb-3 line-clamp-2">
          <Link
            href={`/blog/${post.slug}`}
            className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
          >
            {post.title}
          </Link>
        </h2>

        {/* Excerpt */}
        {post.excerpt && (
          <p className="text-gray-600 dark:text-gray-300 mb-4 line-clamp-3">
            {post.excerpt}
          </p>
        )}

        {/* Meta information */}
        <div className="flex flex-wrap items-center gap-4 text-sm text-gray-500 dark:text-gray-400">
          {post.author && (
            <div className="flex items-center gap-1">
              <User className="w-4 h-4" />
              <span>{post.author.name}</span>
            </div>
          )}

          <div className="flex items-center gap-1">
            <Calendar className="w-4 h-4" />
            <time dateTime={post.publishedAt}>
              {formatDate(post.publishedAt)}
            </time>
          </div>

          <span>{getReadingTime()} min read</span>
        </div>

        {/* Tags */}
        {post.tags && post.tags.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-4">
            {post.tags.slice(0, 3).map((tag) => (
              <Link
                key={tag.slug}
                href={`/blog/tag/${tag.slug}`}
                className="inline-flex items-center gap-1 text-xs px-2 py-1 bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 rounded-full hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
              >
                <Tag className="w-3 h-3" />
                {tag.name}
              </Link>
            ))}
          </div>
        )}
      </div>
    </article>
  )
}
