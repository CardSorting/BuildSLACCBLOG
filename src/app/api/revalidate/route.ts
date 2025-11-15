import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'

// Enhanced revalidation with secure Payload webhook integration
export async function POST(request: NextRequest) {
  try {
    // Enhanced webhook verification using HMAC-SHA256
    const authHeader = request.headers.get('authorization')
    const payloadSecret = process.env.PAYLOAD_SECRET
    const webhookSecret = process.env.WEBHOOK_SECRET || 'fallback-webhook-secret'

    // Verify webhook signature if present, fallback to token-based auth
    const signature = request.headers.get('x-payload-signature-256')
    let isValidAuth = false

    if (signature && payloadSecret) {
      // Clone the request to read the body without consuming it
      const clonedRequest = request.clone()
      const body = await clonedRequest.text()

      const { createHmac } = await import('crypto')
      const hmac = createHmac('sha256', payloadSecret)
      hmac.update(body)
      const expectedSignature = `sha256=${hmac.digest('hex')}`

      isValidAuth = signature === expectedSignature
    }

    // Fallback to Bearer token authentication for backward compatibility
    if (!isValidAuth && authHeader) {
      const token = authHeader.replace('Bearer ', '')
      isValidAuth = token === payloadSecret || token === webhookSecret
    }

    if (!isValidAuth) {
      return NextResponse.json(
        { error: 'Unauthorized - Invalid webhook signature or token' },
        { status: 401 }
      )
    }

    // Rate limiting for webhook endpoints
    const clientIP = request.headers.get('x-forwarded-for') ||
                    request.headers.get('x-real-ip') ||
                    'unknown'

    // Simple in-memory rate limiting (use Redis in production)
    const now = Date.now()
    const key = `webhook:${clientIP}`
    const globalState = global as { webhookRateLimit?: Record<string, number> }
    const rateLimit = globalState.webhookRateLimit || {}
    const lastCall = rateLimit[key]

    if (lastCall && (now - lastCall) < 1000) { // 1 request per second
      return NextResponse.json(
        { error: 'Rate limit exceeded' },
        { status: 429 }
      )
    }

    rateLimit[key] = now
    globalState.webhookRateLimit = rateLimit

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
