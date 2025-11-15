'use client'

import { useState, useEffect, useCallback } from 'react'
import { payload } from './client'

// Types for our hooks
type UsePostsOptions = {
  limit?: number
  page?: number
  category?: string
  tag?: string
  search?: string
}

type Post = {
  id: string | number
  title: string
  slug: string
  excerpt?: string
  publishedAt: string
  status: string
  content?: RichTextBlock[] | string
  categories?: Array<{ id: string | number; name: string; slug: string }>
  tags?: Array<{ id: string | number; name: string; slug: string }>
  featuredImage?: { url: string; alt?: string }
  author?: { id: string | number; name: string; email?: string }
  createdAt: string
  updatedAt: string
}

interface RichTextBlock {
  type: string
  children?: Array<{
    text: string
    bold?: boolean
    italic?: boolean
  }>
}

type UsePostsReturn = {
  posts: Post[]
  totalDocs: number
  totalPages: number
  page: number
  limit: number
  isLoading: boolean
  error: string | null
  refetch: () => void
}

type UsePostReturn = {
  post: Post | null
  isLoading: boolean
  error: string | null
  refetch: () => void
}

// Hook for fetching posts with caching and ISR support
export function usePosts(options: UsePostsOptions = {}): UsePostsReturn {
  const [data, setData] = useState<{
    docs: Post[]
    totalDocs: number
    totalPages: number
    page: number
    limit: number
  } | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchPosts = useCallback(async () => {
    try {
      setIsLoading(true)
      setError(null)

      const where: Record<string, unknown> = {
        status: { equals: 'published' },
        publishedAt: { less_than_equal: new Date().toISOString() },
      }

      // Add filters
      if (options.category) {
        where.categories = { in: [options.category] }
      }

      if (options.tag) {
        where.tags = { in: [options.tag] }
      }

      if (options.search) {
        where.or = [
          { title: { like: options.search } },
          { excerpt: { like: options.search } },
          { content: { like: options.search } },
        ]
      }

      const result = await payload.posts.findAllPublished({
        where,
        limit: options.limit || 10,
        page: options.page || 1,
        sort: '-publishedAt',
        depth: 2, // Include relationships
      })

      setData(result as unknown as typeof data)
    } catch (err) {
      console.error('Error fetching posts:', err)
      setError(err instanceof Error ? err.message : 'Failed to fetch posts')
    } finally {
      setIsLoading(false)
    }
  }, [options.category, options.limit, options.page, options.search, options.tag])

  useEffect(() => {
    fetchPosts()
  }, [fetchPosts])

  return {
    posts: data?.docs || [],
    totalDocs: data?.totalDocs || 0,
    totalPages: data?.totalPages || 0,
    page: data?.page || 1,
    limit: data?.limit || 10,
    isLoading,
    error,
    refetch: fetchPosts,
  }
}

// Hook for fetching a single post
export function usePost(slug: string): UsePostReturn {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [post, setPost] = useState<any>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchPost = useCallback(async () => {
    if (!slug) return

    try {
      setIsLoading(true)
      setError(null)

      // First find by slug, then get by ID to include relationships
      const posts = await payload.posts.findAllPublished({
        where: { slug: { equals: slug } },
        limit: 1,
        depth: 3, // Deep relationships for post details
      })

      if (posts.docs.length > 0) {
        setPost(posts.docs[0])
      } else {
        setError('Post not found')
      }
    } catch (err) {
      console.error('Error fetching post:', err)
      setError(err instanceof Error ? err.message : 'Failed to fetch post')
    } finally {
      setIsLoading(false)
    }
  }, [slug])

  useEffect(() => {
    fetchPost()
  }, [fetchPost])

  return {
    post,
    isLoading,
    error,
    refetch: fetchPost,
  }
}

// Hook for categories
export function useCategories() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [categories, setCategories] = useState<any[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchCategories = async () => {
    try {
      setIsLoading(true)
      setError(null)

      const result = await payload.categories.find({
        sort: 'name',
      })

      setCategories(result.docs || [])
    } catch (err) {
      console.error('Error fetching categories:', err)
      setError(err instanceof Error ? err.message : 'Failed to fetch categories')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchCategories()
  }, [])

  return {
    categories,
    isLoading,
    error,
    refetch: fetchCategories,
  }
}

// Hook for tags
export function useTags() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [tags, setTags] = useState<any[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchTags = async () => {
    try {
      setIsLoading(true)
      setError(null)

      const result = await payload.tags.find({
        sort: 'name',
      })

      setTags(result.docs || [])
    } catch (err) {
      console.error('Error fetching tags:', err)
      setError(err instanceof Error ? err.message : 'Failed to fetch tags')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchTags()
  }, [])

  return {
    tags,
    isLoading,
    error,
    refetch: fetchTags,
  }
}

// ISR revalidation helper
export async function revalidateContent() {
  try {
    const response = await fetch('/api/revalidate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
    })

    if (!response.ok) {
      throw new Error('Failed to revalidate')
    }

    return { success: true }
  } catch (error) {
    console.error('Error revalidating content:', error)
    return { success: false, error: error instanceof Error ? error.message : 'Revalidation failed' }
  }
}
