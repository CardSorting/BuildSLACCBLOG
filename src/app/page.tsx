import Link from "next/link";
import Image from "next/image";
import { ArrowRight, BookOpen, Users, Zap, Shield } from "lucide-react";

// Type definitions for payload data
interface CategoryData {
  id: string
  name: string
}

interface MediaData {
  url: string
  alt?: string
}

interface PostData {
  id: string
  title: string
  slug: string
  publishedAt: string
  featuredImage?: MediaData
  categories?: CategoryData[]
}

// Server-side data fetching for featured posts
async function getFeaturedPosts() {
  try {
    const { getPayloadClient } = await import('@/lib/payload/client')
    const payload = await getPayloadClient()

    const result = await payload.find({
      collection: 'posts',
      where: {
        status: { equals: 'published' },
        publishedAt: { less_than_equal: new Date().toISOString() },
      },
      limit: 3,
      sort: '-publishedAt',
      depth: 2,
    })

    return result.docs
  } catch (error) {
    console.error('Error fetching featured posts:', error)
    return []
  }
}

export default async function Home() {
  const featuredPosts = await getFeaturedPosts()

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
      {/* Hero Section */}
      <div className="relative px-6 pt-14 pb-16 sm:px-6 sm:pt-20 sm:pb-24 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h1 className="text-4xl font-bold tracking-tight text-gray-900 dark:text-white sm:text-6xl">
            Welcome to Our{' '}
            <span className="text-blue-600 dark:text-blue-400">Blog</span>
          </h1>
          <p className="mt-6 text-lg leading-8 text-gray-600 dark:text-gray-300">
            Discover insights, tutorials, and stories from our team. Built with Payload CMS and Next.js for optimal performance and developer experience.
          </p>
          <div className="mt-10 flex items-center justify-center gap-x-6">
            <Link
              href="/blog"
              className="rounded-md bg-blue-600 px-3.5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 transition-colors"
            >
              Start Reading
            </Link>
            <Link
              href="/admin"
              className="text-sm font-semibold leading-6 text-gray-900 dark:text-gray-100 hover:text-gray-700 dark:hover:text-gray-300 transition-colors"
            >
              Admin Panel <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Features Section */}
      <div className="py-16 sm:py-20 lg:py-24">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <div className="mx-auto max-w-2xl lg:text-center">
            <h2 className="text-base font-semibold leading-7 text-blue-600 dark:text-blue-400">
              Modern Blog Platform
            </h2>
            <p className="mt-2 text-3xl font-bold tracking-tight text-gray-900 dark:text-white sm:text-4xl">
              Everything you need for content management
            </p>
          </div>
          <div className="mx-auto mt-16 max-w-2xl sm:mt-20 lg:mt-24 lg:max-w-none">
            <dl className="grid max-w-xl grid-cols-1 gap-x-8 gap-y-16 lg:max-w-none lg:grid-cols-4">
              <div className="flex flex-col">
                <dt className="flex items-center gap-x-3 text-base font-semibold leading-7 text-gray-900 dark:text-white">
                  <Zap className="h-5 w-5 flex-none text-blue-600 dark:text-blue-400" />
                  Performance
                </dt>
                <dd className="mt-4 flex flex-auto flex-col text-base leading-7 text-gray-600 dark:text-gray-300">
                  <p className="flex-auto">
                    Lightning-fast page loads with server-side rendering, ISR, and optimized images.
                  </p>
                </dd>
              </div>
              <div className="flex flex-col">
                <dt className="flex items-center gap-x-3 text-base font-semibold leading-7 text-gray-900 dark:text-white">
                  <Shield className="h-5 w-5 flex-none text-blue-600 dark:text-blue-400" />
                  Security
                </dt>
                <dd className="mt-4 flex flex-auto flex-col text-base leading-7 text-gray-600 dark:text-gray-300">
                  <p className="flex-auto">
                    Built-in security with Payload CMS role-based access control and content policies.
                  </p>
                </dd>
              </div>
              <div className="flex flex-col">
                <dt className="flex items-center gap-x-3 text-base font-semibold leading-7 text-gray-900 dark:text-white">
                  <Users className="h-5 w-5 flex-none text-blue-600 dark:text-blue-400" />
                  Collaboration
                </dt>
                <dd className="mt-4 flex flex-auto flex-col text-base leading-7 text-gray-600 dark:text-gray-300">
                  <p className="flex-auto">
                    Multi-user editing with draft versions, scheduled publishing, and user management.
                  </p>
                </dd>
              </div>
              <div className="flex flex-col">
                <dt className="flex items-center gap-x-3 text-base font-semibold leading-7 text-gray-900 dark:text-white">
                  <BookOpen className="h-5 w-5 flex-none text-blue-600 dark:text-blue-400" />
                  Rich Content
                </dt>
                <dd className="mt-4 flex flex-auto flex-col text-base leading-7 text-gray-600 dark:text-gray-300">
                  <p className="flex-auto">
                    Rich text editor with SEO fields, categories, tags, and media management.
                  </p>
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </div>

      {/* Featured Posts Section */}
      {featuredPosts.length > 0 && (
        <div className="py-16 sm:py-20 lg:py-24 bg-white dark:bg-gray-800">
          <div className="mx-auto max-w-7xl px-6 lg:px-8">
            <div className="mx-auto max-w-2xl lg:text-center">
              <h2 className="text-3xl font-bold tracking-tight text-gray-900 dark:text-white sm:text-4xl">
                Latest Articles
              </h2>
              <p className="mt-4 text-lg leading-8 text-gray-600 dark:text-gray-300">
                Stay updated with our latest posts and insights.
              </p>
            </div>
            <div className="mx-auto mt-16 grid max-w-2xl auto-rows-fr grid-cols-1 gap-8 sm:mt-20 lg:mx-0 lg:max-w-none lg:grid-cols-3">
              {featuredPosts.slice(0, 3).map((post: unknown) => {
                const typedPost = post as PostData
                return (
                  <article
                    key={typedPost.id}
                    className="relative isolate flex flex-col justify-end overflow-hidden rounded-2xl bg-gray-900 dark:bg-gray-700 px-8 pb-8 pt-80 sm:pt-48 lg:pt-80"
                  >
                    {typedPost.featuredImage && (
                      <Image
                        src={typedPost.featuredImage.url}
                        alt={typedPost.featuredImage.alt || typedPost.title}
                        fill
                        className="absolute inset-0 -z-10 h-full w-full object-cover"
                      />
                    )}
                    <div className="absolute inset-0 -z-10 bg-gradient-to-t from-gray-900 via-gray-900/40" />
                    <div className="absolute inset-0 -z-10 rounded-2xl ring-1 ring-inset ring-gray-900/10" />

                    <div className="flex flex-wrap items-center gap-y-1 overflow-hidden text-sm leading-6 text-gray-300">
                      {typedPost.categories?.slice(0, 1).map((category: CategoryData) => (
                        <span key={category.id} className="mr-2">
                          {category.name}
                        </span>
                      ))}
                      <time dateTime={typedPost.publishedAt} className="mr-8">
                        {new Date(typedPost.publishedAt).toLocaleDateString('en-US', {
                          month: 'long',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </time>
                    </div>
                    <h3 className="mt-3 text-lg font-semibold leading-6 text-white">
                      <Link href={`/blog/${typedPost.slug}`}>
                        <span className="absolute inset-0" />
                        {typedPost.title}
                      </Link>
                    </h3>
                  </article>
                )
              })}
            </div>
            <div className="mt-12 text-center">
              <Link
                href="/blog"
                className="inline-flex items-center gap-x-2 rounded-md bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 transition-colors"
              >
                View All Posts
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* CTA Section */}
      <div className="relative isolate px-6 py-16 sm:py-20 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-bold tracking-tight text-gray-900 dark:text-white sm:text-4xl">
            Ready to start publishing?
          </h2>
          <p className="mx-auto mt-6 max-w-xl text-lg leading-8 text-gray-600 dark:text-gray-300">
            Access the admin panel to create and manage your content with our intuitive CMS.
          </p>
          <div className="mt-10 flex items-center justify-center gap-x-6">
            <Link
              href="/admin"
              className="rounded-md bg-blue-600 px-3.5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 transition-colors"
            >
              Go to Admin
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
