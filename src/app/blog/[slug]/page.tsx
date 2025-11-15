// ISR configuration - revalidate every hour
export const revalidate = 3600

// Generate static paths for all published posts at build time
export async function generateStaticParams() {
  try {
    const payload = await import('@/lib/payload/client').then(m => m.payload)

    // Generate static params for all published posts
    // Limit to reasonable number for build performance
    const result = await payload.posts.findAllPublished({
      limit: 1000, // Generate static pages for up to 1000 posts
      depth: 0, // No depth needed for slug extraction
    }) as { docs: { slug: string }[] }

    return result.docs.map((post) => ({
      slug: post.slug,
    }))
  } catch (error) {
    console.error('Error generating static params for posts:', error)
    return []
  }
}
