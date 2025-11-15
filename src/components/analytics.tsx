'use client'

import { useEffect } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'

// Google Analytics 4 (GA4) integration
declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    dataLayer: Record<string, unknown>[];
  }
}

// Custom hook for Google Analytics
export function useGoogleAnalytics() {
  const pathname = usePathname()
  const searchParams = useSearchParams()

  useEffect(() => {
    // Track page views only in production or when GA is configured
    const measurementId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID

    if (!measurementId || typeof window === 'undefined') {
      return
    }

    // Track page view
    const url = pathname + (searchParams?.toString() ? `?${searchParams}` : '')

    if (window.gtag) {
      window.gtag('config', measurementId, {
        page_path: url,
      })

      window.gtag('event', 'page_view', {
        page_title: document.title,
        page_location: window.location.href,
        page_path: url,
      })
    }
  }, [pathname, searchParams])

  const trackEvent = (
    eventName: string,
    parameters?: Record<string, unknown>
  ) => {
    if (typeof window !== 'undefined' && window.gtag && process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID) {
      window.gtag('event', eventName, {
        ...parameters,
        page_location: window.location.href,
        page_title: document.title,
      })
    }
  }

  const trackConversion = (conversionId: string, value?: number) => {
    trackEvent('conversion', {
      send_to: `${process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID}/${conversionId}`,
      value: value || 1,
    })
  }

  return {
    trackEvent,
    trackConversion,
  }
}

// Google Analytics script component
function GoogleAnalyticsScript() {
  const measurementId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID

  if (!measurementId) {
    return null
  }

  return (
    <>
      <script
        async
        src={`https://www.googletagmanager.com/gtag/js?id=${measurementId}`}
      />
      <script
        id="google-analytics"
        dangerouslySetInnerHTML={{
          __html: `
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', '${measurementId}', {
              send_page_view: false,
              anonymize_ip: true,
              allow_ad_features: false,
              allow_google_signals: true,
              allow_ad_personalization_signals: false,
            });
          `,
        }}
      />
    </>
  )
}

// Microsoft Clarity integration for user behavior analytics
function MicrosoftClarityScript() {
  const projectId = process.env.NEXT_PUBLIC_CLARITY_PROJECT_ID

  if (!projectId) {
    return null
  }

  return (
    <script
      id="microsoft-clarity"
      dangerouslySetInnerHTML={{
        __html: `
          (function(c,l,a,r,i,t,y){
              c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
              t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
              y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
          })(window, document, "clarity", "script", "${projectId}");
        `,
      }}
    />
  )
}

// Hotjar integration for detailed user behavior tracking
function HotjarScript() {
  const hjid = process.env.NEXT_PUBLIC_HOTJAR_HJID
  const hjsv = process.env.NEXT_PUBLIC_HOTJAR_HJSV

  if (!hjid || !hjsv) {
    return null
  }

  return (
    <script
      id="hotjar"
      dangerouslySetInnerHTML={{
        __html: `
          (function(h,o,t,j,a,r){
              h.hj=h.hj||function(){(h.hj.q=h.hj.q||[]).push(arguments)};
              h._hjSettings={hjid:${hjid},hjsv:${hjsv}};
              a=o.getElementsByTagName('head')[0];
              r=o.createElement('script');r.async=1;
              r.src=t+h._hjSettings.hjid+j+h._hjSettings.hjsv;
              a.appendChild(r);
          })(window,document,'https://static.hotjar.com/c/hotjar-','.js?sv=');
        `,
      }}
    />
  )
}

// Main Analytics component
export function Analytics() {
  useGoogleAnalytics()

  return (
    <>
      <GoogleAnalyticsScript />
      <MicrosoftClarityScript />
      <HotjarScript />
    </>
  )
}

// Performance tracking utilities
export function trackPerformanceMetrics() {
  if (typeof window === 'undefined') return

  // Track basic performance metrics
  const observer = new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      if (entry.entryType === 'navigation') {
        const navigationEntry = entry as PerformanceNavigationTiming

        // Simple performance tracking
        const loadTime = navigationEntry.loadEventEnd - navigationEntry.fetchStart

        if (window.gtag && process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID) {
          window.gtag('event', 'page_load_time', {
            page_location: window.location.href,
            page_title: document.title,
            event_category: 'Performance',
            event_label: 'page_load',
            value: Math.round(loadTime),
          })
        }

        console.log('Page load time:', Math.round(loadTime), 'ms')
      }
    }
  })

  try {
    observer.observe({ entryTypes: ['navigation'] })
  } catch (error) {
    console.warn('Performance observer not supported:', error)
  }
}

// User engagement tracking
export function trackEngagement(contentId?: string, contentType?: string) {
  return {
    trackScrollDepth: (percent: number) => {
      if (window.gtag && process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID) {
        window.gtag('event', 'scroll', {
          event_category: 'engagement',
          event_label: `${percent}%`,
          value: percent,
          content_id: contentId,
          content_type: contentType,
        })
      }
    },

    trackTimeOnPage: (timeSpent: number) => {
      if (window.gtag && process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID) {
        window.gtag('event', 'time_on_page', {
          event_category: 'engagement',
          value: timeSpent,
          content_id: contentId,
          content_type: contentType,
        })
      }
    },

    trackContentViewed: (contentName: string, timeSpent?: number) => {
      if (window.gtag && process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID) {
        window.gtag('event', 'content_view', {
          event_category: 'engagement',
          event_label: contentName,
          value: timeSpent,
          content_id: contentId,
          content_type: contentType,
        })
      }
    },
  }
}
