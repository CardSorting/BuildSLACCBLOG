import { Suspense } from 'react'
import { Metadata } from 'next'
import { PostCard } from '@/components/blog/post-card'
import { BlogLayout } from '@/components/blog/blog-layout'
import { BlogIndexClient } from '@/components/blog/blog-index-client'
import { getPayloadClient } from '@/lib/payload/client'
import { Pagination } from '@/components/blog/pagination'

// Type definitions for payload data
interface CategoryData {
  id: string
  name: string
  slug: string
}

interface TagData {
  id: string
  name: string
  slug: string
}

interface UserData {
  id: string
  name: string
}

interface MediaData {
  id: string
  url: string
  alt?: string
}

interface PostData {
  id: string
  title: string
  slug: string
  author: UserData
  publishedAt: string
  excerpt: string
  featuredImage?: MediaData
  categories?: CategoryData[]
  tags?: TagData[]
}

// Server-side data fetching for ISR with optimized queries
async function getPosts(limit = 12, page = 1, category?: string, tag?: string, search?: string) {
  const payload = await import('@/lib/payload/client').then(m => m.payload)

  if (category) {
    return payload.posts.findAllPublished({
      where: {
        categories: { in: [category] }
      },
      limit,
      page,
      depth: 1, // Reduced depth for list views
    }) as Promise<{ docs: PostData[], totalDocs: number, totalPages: number, page: number, limit: number }>
  }

  if (tag) {
    return payload.posts.findAllPublished({
      where: {
        tags: { in: [tag] }
      },
      limit,
      page,
      depth: 1,
    }) as Promise<{ docs: PostData[], totalDocs: number, totalPages: number, page: number, limit: number }>
  }

  if (search) {
    return payload.posts.search(search, limit) as Promise<{ docs: PostData[], totalDocs: number, totalPages: number, page: number, limit: number }>
  }

  return payload.posts.findAllPublished({
    limit,
    page,
    depth: 1, // Reduced depth for list views
  }) as Promise<{ docs: PostData[], totalDocs: number, totalPages: number, page: number, limit: number }>
}

async function getCategories() {
  const payload = await import('@/lib/payload/client').then(m => m.payload)
  return payload.categories.find({
    sort: 'name',
  }) as Promise<{ docs: CategoryData[], totalDocs: number, totalPages: number, page: number, limit: number }>
}

async function getTags() {
  const payload = await import('@/lib/payload/client').then(m => m.payload)
  return payload.tags.find({
    sort: 'name',
  }) as Promise<{ docs: TagData[], totalDocs: number, totalPages: number, page: number, limit: number }>
}

export const metadata: Metadata = {
  title: 'Blog | Latest Articles',
  description: 'Discover our latest blog posts, articles, and insights.',
  openGraph: {
    title: 'Blog | Latest Articles',
    description: 'Discover our latest blog posts, articles, and insights.',
    type: 'website',
  },
}

// Advanced ISR configuration with time-based revalidation
export const revalidate = 1800 // Revalidate blog index every 30 minutes for fresh content

// Implement fallback rendering for new content not yet statically generated
export const dynamicParams = true

interface BlogPageProps {
  searchParams: { [key: string]: string | string[] | undefined }
}

export default async function BlogPage({ searchParams }: BlogPageProps) {
  const page = parseInt((searchParams.page as string) || '1')
  const category = searchParams.category as string
  const tag = searchParams.tag as string
  const search = searchParams.search as string

  // Server-side data fetching with ISR
  const [postsResult, categoriesResult, tagsResult] = await Promise.all([
    getPosts(12, page, category, tag, search),
    getCategories(),
    getTags(),
  ])

  const posts = postsResult.docs as PostData[]
  const totalPages = Math.ceil(postsResult.totalDocs / postsResult.limit)
  const categories = categoriesResult.docs as CategoryData[]
  const tags = tagsResult.docs as TagData[]

  return (
    <BlogLayout>
      <div className="space-y-8">
        {/* Search and Filter Header */}
        <div className="bg-white dark:bg-gray-800 rounded-lg p-6 shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
                Blog Posts
              </h1>
              <p className="text-gray-600 dark:text-gray-300 mt-1">
                {postsResult.totalDocs} articles available
              </p>
            </div>

            {/* Client-side search and filters */}
            <Suspense fallback={<div className="w-full lg:w-96 h-10 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />}>
              <BlogIndexClient
                initialCategories={categories}
                initialTags={tags}
                currentCategory={category}
                currentTag={tag}
                currentSearch={search}
              />
            </Suspense>
          </div>
        </div>

        {/* Posts Grid */}
        {posts.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {posts.map((post: unknown) => {
              const typedPost = post as PostData
              return <PostCard key={typedPost.id} post={typedPost} />
            })}
          </div>
        ) : (
          <div className="text-center py-12">
            <div className="text-gray-500 dark:text-gray-400">
              {category || tag || search ? (
                <div>
                  <p className="text-lg font-medium">No posts found</p>
                  <p className="mt-1">Try adjusting your filters or search query.</p>
                </div>
              ) : (
                <div>
                  <p className="text-lg font-medium">No published posts yet</p>
                  <p className="mt-1">Check back soon for new content!</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex justify-center">
            <Pagination
              currentPage={page}
              totalPages={totalPages}
              baseUrl="/blog"
              searchParams={searchParams}
            />
          </div>
        )}
      </div>
    </BlogLayout>
  )
}
