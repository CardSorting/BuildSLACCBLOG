import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'

// Enhanced revalidation with Payload webhook integration
export async function POST(request: NextRequest) {
  try {
    // Verify the request is from a trusted source (Payload webhook)
    const authHeader = request.headers.get('authorization')
    const payloadSecret = process.env.PAYLOAD_SECRET

    // Basic authentication check - in production, use webhook secrets
    if (!authHeader || authHeader !== `Bearer ${payloadSecret}`) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const body = await request.json()
    const { paths, collections, docs } = body

    // Handle specific paths revalidation
    if (paths && Array.isArray(paths)) {
      paths.forEach((path: string) => {
        revalidatePath(path, 'page')
      })
    }

    // Handle collections-based revalidation (Payload webhooks)
    if (collections && Array.isArray(collections)) {
      collections.forEach((collectionType: string) => {
        switch (collectionType) {
          case 'posts':
            revalidatePath('/blog', 'page')
            break
          case 'categories':
            revalidatePath('/blog', 'page') // Categories affect blog list
            break
          case 'tags':
            revalidatePath('/blog', 'page') // Tags affect blog list
            break
          case 'pages':
            revalidatePath('/', 'page')
            break
        }
      })
    }

    // Handle specific document revalidation
    if (docs && Array.isArray(docs)) {
      docs.forEach((doc: { collection: string; slug?: string; id: string }) => {
        switch (doc.collection) {
          case 'posts':
            if (doc.slug) {
              revalidatePath(`/blog/${doc.slug}`, 'page')
              revalidatePath('/blog', 'page') // Update blog list
            }
            break
          case 'pages':
            if (doc.slug) {
              revalidatePath(`/${doc.slug}`, 'page')
            }
            break
        }
      })
    }

    // Always revalidate critical paths
    revalidatePath('/blog', 'page')
    revalidatePath('/', 'page')

    return NextResponse.json({
      success: true,
      message: 'Content revalidated successfully',
      revalidated: {
        paths: paths || [],
        collections: collections || [],
        docs: docs || [],
      },
      timestamp: new Date().toISOString(),
    })
  } catch (error) {
    console.error('Revalidation error:', error)

    return NextResponse.json(
      {
        error: 'Internal server error',
        message: 'Failed to revalidate content',
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    )
  }
}
