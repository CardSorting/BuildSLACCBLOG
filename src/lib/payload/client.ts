import { getPayload } from 'payload'
import config from '../../payload/payload.config'

// GraphQL query utilities for optimized data fetching
class GraphQLClient {
  private baseUrl: string

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl
  }

  async query(query: string, variables?: Record<string, unknown>) {
    const response = await fetch(`${this.baseUrl}/api/graphql`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        query,
        variables,
      }),
    })

    if (!response.ok) {
      throw new Error(`GraphQL query failed: ${response.statusText}`)
    }

    return response.json()
  }
}

// GraphQL queries for optimized data fetching
const GRAPHQL_QUERIES = {
  // Optimized query for blog post with all related data
  GET_POST_WITH_RELATIONS: `
    query GetPost($slug: String!) {
      Posts(where: { slug: { equals: $slug } }, limit: 1) {
        docs {
          id
          title
          slug
          excerpt
          content
          publishedAt
          createdAt
          updatedAt
          featuredImage {
            id
            url
            alt
          }
          author {
            id
            name
            email
          }
          categories {
            id
            name
            slug
            description
          }
          tags {
            id
            name
            slug
            description
          }
          meta {
            title
            description
            keywords
          }
          status
        }
      }
    }
  `,

  // Optimized query for blog posts with basic relations
  GET_POSTS_LIST: `
    query GetPosts($limit: Int, $page: Int, $where: JSONObject) {
      Posts(limit: $limit, page: $page, where: $where) {
        docs {
          id
          title
          slug
          excerpt
          publishedAt
          author {
            id
            name
          }
          featuredImage {
            url
            alt
          }
          categories {
            id
            name
            slug
          }
          tags {
            id
            name
            slug
          }
        }
        totalDocs
        totalPages
        page
        limit
        hasNextPage
        hasPrevPage
      }
    }
  `,

  // Get categories and tags for navigation
  GET_CATEGORIES_AND_TAGS: `
    query GetCategoriesAndTags {
      Categories(sort: "name") {
        docs {
          id
          name
          slug
          description
        }
      }
      Tags(sort: "name") {
        docs {
          id
          name
          slug
          description
        }
      }
    }
  `,
}

// Simple memory cache for frequently accessed data
interface CacheItem<T = unknown> {
  data: T
  timestamp: number
  ttl: number
}

class Cache {
  private cache = new Map<string, CacheItem>()

  get<T>(key: string): T | null {
    const item = this.cache.get(key)
    if (!item) return null

    if (Date.now() - item.timestamp > item.ttl) {
      this.cache.delete(key)
      return null
    }

    return item.data as T
  }

  set<T>(key: string, data: T, ttl: number = 5 * 60 * 1000): void { // 5 minutes default TTL
    this.cache.set(key, {
      data,
      timestamp: Date.now(),
      ttl,
    })
  }

  delete(pattern: string): void {
    const keysToDelete = Array.from(this.cache.keys()).filter(key =>
      key.startsWith(pattern)
    )
    keysToDelete.forEach(key => this.cache.delete(key))
  }

  clear(): void {
    this.cache.clear()
  }
}

const cache = new Cache()

// Retry utility with exponential backoff
async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  maxRetries: number = 3,
  baseDelay: number = 1000
): Promise<T> {
  let lastError: Error

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn()
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error))

      if (attempt === maxRetries) {
        break
      }

      const delay = baseDelay * Math.pow(2, attempt) + Math.random() * 1000
      await new Promise(resolve => setTimeout(resolve, delay))
    }
  }

  throw lastError!
}

let payloadClient: Awaited<ReturnType<typeof getPayload>> | null = null
let clientPromise: Promise<Awaited<ReturnType<typeof getPayload>>> | null = null

export const getPayloadClient = async () => {
  if (payloadClient) {
    return payloadClient
  }

  if (clientPromise) {
    return clientPromise
  }

  clientPromise = retryWithBackoff(async () => {
    try {
      payloadClient = await getPayload({ config })
      return payloadClient
    } catch (error) {
      // Reset promise on failure so next call can retry
      clientPromise = null
      throw error
    }
  })

  return clientPromise
}

// Enhanced error handling wrapper
async function withErrorHandling<T>(
  operation: () => Promise<T>,
  operationName: string
): Promise<T> {
  try {
    return await operation()
  } catch (error) {
    console.error(`[Payload Client] Error in ${operationName}:`, error)

    // Enhanced error logging for debugging
    if (process.env.NODE_ENV === 'development') {
      console.error(`[Payload Client] Full error:`, {
        error,
        stack: error instanceof Error ? error.stack : undefined,
        operation: operationName,
      })
    }

    throw error instanceof Error
      ? error
      : new Error(`Unknown error in ${operationName}: ${String(error)}`)
  }
}

// Create default paginated response
function createDefaultPaginatedResponse() {
  return {
    docs: [],
    totalDocs: 0,
    totalPages: 0,
    page: 1,
    limit: 10,
    hasNextPage: false,
    hasPrevPage: false,
    pagingCounter: 1,
  }
}

// Type-safe payload client for components with caching
export const payload = {
  // Cache management
  cache: {
    clear: () => cache.clear(),
    clearPosts: () => cache.delete('posts:'),
    clearCategories: () => cache.delete('categories:'),
    clearTags: () => cache.delete('tags:'),
    clearPages: () => cache.delete('pages:'),
  },

  // Posts operations with enhanced caching and error handling
  posts: {
    find: async (params: Record<string, unknown> = {}, useCache: boolean = true) => {
      const cacheKey = `posts:find:${JSON.stringify(params)}`
      const ttl = params.limit === 1 ? 10 * 60 * 1000 : 5 * 60 * 1000 // 10 min for single, 5 min for lists

      if (useCache) {
        const cached = cache.get(cacheKey)
        if (cached) return cached
      }

      const result = await withErrorHandling(async () => {
        const client = await getPayloadClient()
        return client.find({
          collection: 'posts',
          ...params,
        })
      }, 'posts.find')

      if (useCache) {
        cache.set(cacheKey, result, ttl)
      }

      return result
    },

    findByID: async (id: string | number, params: Record<string, unknown> = {}, useCache: boolean = true) => {
      const cacheKey = `posts:findByID:${id}:${JSON.stringify(params)}`
      const ttl = 15 * 60 * 1000 // 15 minutes for individual posts

      if (useCache) {
        const cached = cache.get(cacheKey)
        if (cached) return cached
      }

      const result = await withErrorHandling(async () => {
        const client = await getPayloadClient()
        return client.findByID({
          collection: 'posts',
          id,
          ...params,
        })
      }, `posts.findByID(${id})`)

      if (useCache) {
        cache.set(cacheKey, result, ttl)
      }

      return result
    },

    // Static generation helpers with optimized queries
    findAllPublished: async (params: Record<string, unknown> = {}, useCache: boolean = true) => {
      const cacheKey = `posts:published:${JSON.stringify(params)}`
      const ttl = 10 * 60 * 1000 // 10 minutes for published content

      if (useCache) {
        const cached = cache.get(cacheKey)
        if (cached) return cached
      }

      const result = await withErrorHandling(async () => {
        const client = await getPayloadClient()
        return client.find({
          collection: 'posts',
          where: {
            status: {
              equals: 'published',
            },
            publishedAt: {
              less_than_equal: new Date().toISOString(),
            },
          },
          sort: '-publishedAt',
          ...params,
        })
      }, 'posts.findAllPublished')

      if (useCache) {
        cache.set(cacheKey, result, ttl)
      }

      return result
    },

    // Optimized queries for specific use cases
    findBySlug: async (slug: string, depth: number = 2) => {
      return payload.posts.findAllPublished({
        where: {
          slug: { equals: slug },
        },
        limit: 1,
        depth,
      })
    },

    findRelated: async (currentPostId: string, categories: string[] = [], tags: string[] = [], limit = 6) => {
      const where: Record<string, unknown> = {
        id: { not_equals: currentPostId },
      }

      if (categories.length > 0 || tags.length > 0) {
        const orConditions: Record<string, unknown>[] = []
        if (categories.length > 0) {
          orConditions.push({ categories: { in: categories } })
        }
        if (tags.length > 0) {
          orConditions.push({ tags: { in: tags } })
        }
        where.or = orConditions
      }

      return payload.posts.findAllPublished({
        where,
        limit,
        depth: 1, // Minimal depth for related posts
      })
    },

    // Search with optimized query
    search: async (query: string, limit = 20) => {
      return payload.posts.findAllPublished({
        where: {
          or: [
            { title: { like: query } },
            { excerpt: { like: query } },
            { content: { like: query } },
          ],
        },
        limit,
        depth: 1,
      })
    },
  },

  // Categories with caching
  categories: {
    find: async (params: Record<string, unknown> = {}, useCache: boolean = true) => {
      const cacheKey = `categories:find:${JSON.stringify(params)}`
      const ttl = 30 * 60 * 1000 // 30 minutes for categories (less frequently changing)

      if (useCache) {
        const cached = cache.get(cacheKey)
        if (cached) return cached
      }

      const result = await withErrorHandling(async () => {
        const client = await getPayloadClient()
        return client.find({
          collection: 'categories',
          ...params,
        })
      }, 'categories.find')

      if (useCache) {
        cache.set(cacheKey, result, ttl)
      }

      return result
    },

    findBySlug: async (slug: string) => {
      return payload.categories.find({
        where: { slug: { equals: slug } },
        limit: 1,
      })
    },
  },

  // Tags with caching
  tags: {
    find: async (params: Record<string, unknown> = {}, useCache: boolean = true) => {
      const cacheKey = `tags:find:${JSON.stringify(params)}`
      const ttl = 30 * 60 * 1000 // 30 minutes for tags

      if (useCache) {
        const cached = cache.get(cacheKey)
        if (cached) return cached
      }

      const result = await withErrorHandling(async () => {
        const client = await getPayloadClient()
        return client.find({
          collection: 'tags',
          ...params,
        })
      }, 'tags.find')

      if (useCache) {
        cache.set(cacheKey, result, ttl)
      }

      return result
    },

    findBySlug: async (slug: string) => {
      return payload.tags.find({
        where: { slug: { equals: slug } },
        limit: 1,
      })
    },
  },

  // Pages operations
  pages: {
    findBySlug: async (slug: string, params: Record<string, unknown> = {}, useCache: boolean = true) => {
      const cacheKey = `pages:findBySlug:${slug}:${JSON.stringify(params)}`
      const ttl = 15 * 60 * 1000 // 15 minutes for pages

      if (useCache) {
        const cached = cache.get(cacheKey)
        if (cached) return cached
      }

      const result = await withErrorHandling(async () => {
        const client = await getPayloadClient()
        return client.find({
          collection: 'pages',
          where: {
            slug: {
              equals: slug,
            },
          },
          limit: 1,
          ...params,
        })
      }, `pages.findBySlug(${slug})`)

      if (useCache) {
        cache.set(cacheKey, result, ttl)
      }

      return result
    },
  },

  // GraphQL client for optimized queries (future enhancement)
  graphql: new GraphQLClient(process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000'),
}

// Export GraphQL queries and client for future use
export const graphqlClient = new GraphQLClient(process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000')
export { GRAPHQL_QUERIES }

export default payload
