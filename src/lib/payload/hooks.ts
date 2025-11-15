'use client'

import { useQuery } from '@tanstack/react-query'
import { payload } from './client'

// Types for our hooks - using Payload's generated types for better type safety
export type Content = any // Using any for RichText content as it's complex with lexical

export type Post = {
  id: string | number
  title: string
  slug: string
  excerpt?: string
  publishedAt: string
  status: string
  content?: Content
  categories?: Array<{ id: string | number; name: string; slug: string }>
  tags?: Array<{ id: string | number; name: string; slug: string }>
  featuredImage?: { url: string; alt?: string }
  author?: { id: string | number; name: string; email?: string }
  createdAt: string
  updatedAt: string
}

export type Category = {
  id: string | number
  name: string
  slug: string
  description?: string
}

export type Tag = {
  id: string | number
  name: string
  slug: string
  description?: string
}

type UsePostsOptions = {
  limit?: number
  page?: number
  category?: string
  tag?: string
  search?: string
  enabled?: boolean
}

type PaginatedResponse<T> = {
  docs: T[]
  totalDocs: number
  totalPages: number
  page: number
  limit: number
  hasNextPage: boolean
  hasPrevPage: boolean
  pagingCounter: number
}

type UsePostsReturn = {
  posts: Post[]
  totalDocs: number
  totalPages: number
  page: number
  limit: number
  hasNextPage: boolean
  hasPrevPage: boolean
  isLoading: boolean
  isFetching: boolean
  error: Error | null
  refetch: () => Promise<any>
}

type UsePostReturn = {
  post: Post | null
  isLoading: boolean
  isFetching: boolean
  error: Error | null
  refetch: () => Promise<any>
}

type UseCategoriesReturn = {
  categories: Category[]
  isLoading: boolean
  isFetching: boolean
  error: Error | null
  refetch: () => Promise<any>
}

type UseTagsReturn = {
  tags: Tag[]
  isLoading: boolean
  isFetching: boolean
  error: Error | null
  refetch: () => Promise<any>
}

// Hook for fetching posts with React Query caching and optimization
export function usePosts(options: UsePostsOptions = {}): UsePostsReturn {
  const {
    limit = 10,
    page = 1,
    category,
    tag,
    search,
    enabled = true,
  } = options

  const query = useQuery({
    queryKey: ['posts', { limit, page, category, tag, search }],
    queryFn: async (): Promise<PaginatedResponse<Post>> => {
      if (category) {
        return payload.posts.findAllPublished({
          where: { categories: { in: [category] } },
          limit,
          page,
          depth: 1,
        })
      }

      if (tag) {
        return payload.posts.findAllPublished({
          where: { tags: { in: [tag] } },
          limit,
          page,
          depth: 1,
        })
      }

      if (search) {
        return payload.posts.search(search, limit)
      }

      return payload.posts.findAllPublished({ limit, page, depth: 1 })
    },
    enabled,
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
  })

  const data = query.data || {
    docs: [],
    totalDocs: 0,
    totalPages: 0,
    page: 1,
    limit: 10,
    hasNextPage: false,
    hasPrevPage: false,
    pagingCounter: 1,
  }

  return {
    posts: data.docs,
    totalDocs: data.totalDocs,
    totalPages: data.totalPages,
    page: data.page,
    limit: data.limit,
    hasNextPage: data.hasNextPage ?? false,
    hasPrevPage: data.hasPrevPage ?? false,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    error: query.error,
    refetch: query.refetch,
  }
}

// Hook for fetching a single post
export function usePost(slug: string, enabled = true): UsePostReturn {
  const query = useQuery({
    queryKey: ['post', slug],
    queryFn: async (): Promise<Post | null> => {
      if (!slug) throw new Error('Slug is required')

      const result = await payload.posts.findBySlug(slug, 3) // Full depth for individual posts

      return result.docs?.length > 0 ? result.docs[0] : null
    },
    enabled: enabled && !!slug,
    staleTime: 10 * 60 * 1000, // 10 minutes
    gcTime: 15 * 60 * 1000, // 15 minutes
    retry: (failureCount, error) => {
      // Don't retry 404s
      if (error instanceof Error && error.message.includes('not found')) {
        return false
      }
      return failureCount < 2
    },
  })

  return {
    post: query.data || null,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    error: query.error,
    refetch: query.refetch,
  }
}

// Hook for categories
export function useCategories(): UseCategoriesReturn {
  const query = useQuery({
    queryKey: ['categories'],
    queryFn: async (): Promise<PaginatedResponse<Category>> => {
      return payload.categories.find({
        sort: 'name',
      })
    },
    staleTime: 30 * 60 * 1000, // 30 minutes (categories change less frequently)
    gcTime: 60 * 60 * 1000, // 1 hour
  })

  const data = query.data || {
    docs: [],
    totalDocs: 0,
    totalPages: 0,
    page: 1,
    limit: 10,
    hasNextPage: false,
    hasPrevPage: false,
    pagingCounter: 1,
  }

  return {
    categories: data.docs,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    error: query.error,
    refetch: query.refetch,
  }
}

// Hook for tags
export function useTags(): UseTagsReturn {
  const query = useQuery({
    queryKey: ['tags'],
    queryFn: async (): Promise<PaginatedResponse<Tag>> => {
      return payload.tags.find({
        sort: 'name',
      })
    },
    staleTime: 30 * 60 * 1000, // 30 minutes (tags change less frequently)
    gcTime: 60 * 60 * 1000, // 1 hour
  })

  const data = query.data || {
    docs: [],
    totalDocs: 0,
    totalPages: 0,
    page: 1,
    limit: 10,
    hasNextPage: false,
    hasPrevPage: false,
    pagingCounter: 1,
  }

  return {
    tags: data.docs,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    error: query.error,
    refetch: query.refetch,
  }
}

// Hook for related posts
export function useRelatedPosts(currentPostId: string, categories: string[] = [], tags: string[] = [], limit = 6) {
  return useQuery({
    queryKey: ['related-posts', currentPostId, categories, tags, limit],
    queryFn: async (): Promise<Post[]> => {
      if (!currentPostId || (categories.length === 0 && tags.length === 0)) {
        return []
      }

      const result = await payload.posts.findRelated(currentPostId, categories, tags, limit)
      return result.docs || []
    },
    enabled: !!currentPostId && (categories.length > 0 || tags.length > 0),
    staleTime: 10 * 60 * 1000, // 10 minutes
    gcTime: 15 * 60 * 1000, // 15 minutes
  })
}

// Hook for post by ID (useful for admin or editing)
export function usePostById(id: string | number, enabled = true) {
  return useQuery({
    queryKey: ['post-by-id', id],
    queryFn: async (): Promise<Post | null> => {
      const result = await payload.posts.findByID(id, {}, false)
      return result || null
    },
    enabled: enabled && !!id,
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
  })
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
