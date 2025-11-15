import { NextRequest, NextResponse } from 'next/server'
import { payload } from '@/lib/payload/client'

// Preview mode configuration
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { slug, secret } = body

    // Verify the secret matches the preview secret
    if (secret !== process.env.PREVIEW_SECRET) {
      return NextResponse.json(
        { error: 'Invalid secret' },
        { status: 401 }
      )
    }

    if (!slug) {
      return NextResponse.json(
        { error: 'Slug is required' },
        { status: 400 }
      )
    }

    // Enable preview mode
    const response = NextResponse.json({
      success: true,
      message: 'Preview mode enabled',
      redirectUrl: `/blog/${slug}?preview=true`,
    })

    // Set preview cookies
    response.cookies.set('__prerender_bypass', 'true', {
      httpOnly: true,
      path: '/',
      maxAge: 60 * 60 * 24, // 24 hours
    })

    response.cookies.set('__next_preview_data', 'true', {
      httpOnly: true,
      path: '/',
      maxAge: 60 * 60 * 24, // 24 hours
    })

    return response
  } catch (error) {
    console.error('Preview setup error:', error)
    return NextResponse.json(
      {
        error: 'Internal server error',
        message: 'Failed to enable preview mode',
      },
      { status: 500 }
    )
  }
}

// Disable preview mode
export async function DELETE() {
  try {
    const response = NextResponse.json({
      success: true,
      message: 'Preview mode disabled',
    })

    // Clear preview cookies
    response.cookies.delete('__prerender_bypass')
    response.cookies.delete('__next_preview_data')

    return response
  } catch (error) {
    console.error('Preview disable error:', error)
    return NextResponse.json(
      {
        error: 'Internal server error',
        message: 'Failed to disable preview mode',
      },
      { status: 500 }
    )
  }
}
