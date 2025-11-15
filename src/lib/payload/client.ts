import { getPayload } from 'payload'
import config from '../../payload/payload.config'

let payloadClient: Awaited<ReturnType<typeof getPayload>> | null = null

export const getPayloadClient = async () => {
  if (!payloadClient) {
    payloadClient = await getPayload({ config })
  }
  return payloadClient
}

// Type-safe payload client for components
export const payload = {
  // Posts operations
  posts: {
    find: async (params: Record<string, unknown> = {}) => {
      const client = await getPayloadClient()
      return client.find({
        collection: 'posts',
        ...params,
      })
    },
    findByID: async (id: string | number, params: Record<string, unknown> = {}) => {
      const client = await getPayloadClient()
      return client.findByID({
        collection: 'posts',
        id,
        ...params,
      })
    },
    // Static generation helpers
    findAllPublished: async (params: Record<string, unknown> = {}) => {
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
    },
  },

  // Categories operations
  categories: {
    find: async (params: Record<string, unknown> = {}) => {
      const client = await getPayloadClient()
      return client.find({
        collection: 'categories',
        ...params,
      })
    },
  },

  // Tags operations
  tags: {
    find: async (params: Record<string, unknown> = {}) => {
      const client = await getPayloadClient()
      return client.find({
        collection: 'tags',
        ...params,
      })
    },
  },

  // Pages operations (if using dynamic pages)
  pages: {
    findBySlug: async (slug: string, params: Record<string, unknown> = {}) => {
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
    },
  },
}

export default payload
