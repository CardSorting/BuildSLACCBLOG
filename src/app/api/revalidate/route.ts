import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'

// Revalidate content across the application
export async function POST(request: NextRequest) {
  try {
    // Verify the request is from a trusted source (in production, implement proper authentication)
    const authHeader = request.headers.get('authorization')
    const payloadSecret = process.env.PAYLOAD_SECRET

    // Basic authentication check - in production, use more secure methods
    if (!authHeader || authHeader !== `Bearer ${payloadSecret}`) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const body = await request.json()
    const { paths } = body

    // Revalidate specific paths if provided
    if (paths && Array.isArray(paths)) {
      paths.forEach((path: string) => {
        revalidatePath(path, 'page')
      })
    }

    // Revalidate by tags if provided
    // Note: Currently not implemented as revalidateTag is for fetch() cache tags, not ISR
    // For ISR, we need to use revalidatePath for specific pages

    // Always revalidate blog-related paths
    revalidatePath('/blog', 'page')
    revalidatePath('/', 'page')

    return NextResponse.json({
      success: true,
      message: 'Content revalidated successfully',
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
