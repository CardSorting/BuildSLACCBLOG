'use client'

import { useEffect } from 'react'

// Type definitions for PWA functionality
interface BeforeInstallPromptEvent extends Event {
  readonly platforms: readonly string[]
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed'
    platform: string
  }>
  prompt(): Promise<void>
}

// Extend window types for PWA
declare global {
  interface Window {
    installPWA?: () => void;
    gtag?: (...args: unknown[]) => void;
  }

  interface ServiceWorkerRegistration {
    sync?: {
      register(tag: string): Promise<void>
    }
    periodicSync?: {
      register(tag: string, options: { minInterval: number }): Promise<void>
    }
  }
}

// Service Worker registration and PWA functionality
export function ServiceWorker() {
  useEffect(() => {
    if (typeof window === 'undefined') return

    // Only register service worker in production and when supported
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      navigator.serviceWorker
        .register('/sw.js', { scope: '/' })
        .then((registration) => {
          console.log('Service Worker registered:', registration.scope)

          // Handle service worker updates
          registration.addEventListener('updatefound', () => {
            const newWorker = registration.installing
            if (newWorker) {
              newWorker.addEventListener('statechange', () => {
                if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                  // New service worker available
                  if (confirm('A new version is available. Reload to update?')) {
                    window.location.reload()
                  }
                }
              })
            }
          })

          // Request notification permission for PWA features
          if ('Notification' in window && 'serviceWorker' in navigator) {
            Notification.requestPermission().then((permission) => {
              if (permission === 'granted') {
                console.log('Notification permission granted')
              }
            })
          }

          // Register for background sync (if supported)
          if ('serviceWorker' in navigator && 'sync' in (window as unknown as { ServiceWorkerRegistration: { prototype: { sync?: unknown } } }).ServiceWorkerRegistration?.prototype) {
            ;(registration as ServiceWorkerRegistration & { sync?: { register(tag: string): Promise<void> } }).sync?.register('background-sync').catch((error: unknown) => {
              console.log('Background sync registration failed:', error)
            })
          }

          // Register for periodic sync (if supported)
          if ('serviceWorker' in navigator && 'periodicSync' in (window as unknown as { ServiceWorkerRegistration: { prototype: { periodicSync?: unknown } } }).ServiceWorkerRegistration?.prototype) {
            ;(registration as ServiceWorkerRegistration & { periodicSync?: { register: (tag: string, options: { minInterval: number }) => Promise<void> } }).periodicSync?.register('content-sync', {
              minInterval: 24 * 60 * 60 * 1000, // daily
            }).catch((error: unknown) => {
              console.log('Periodic sync registration failed:', error)
            })
          }
        })
        .catch((error) => {
          console.error('Service Worker registration failed:', error)
        })

      // Handle PWA install prompt
      let deferredPrompt: BeforeInstallPromptEvent | null = null

      window.addEventListener('beforeinstallprompt', (e: Event) => {
        const event = e as BeforeInstallPromptEvent;
        // Prevent Chrome 67 and earlier from automatically showing the prompt
        event.preventDefault()
        // Stash the event so it can be triggered later
        deferredPrompt = event
      })

      // Listen for the app being installed
      window.addEventListener('appinstalled', function () {
        console.log('PWA was installed');
        // Clear the deferredPrompt so it can be garbage collected
        deferredPrompt = null;
      });

      // Function to trigger install prompt (can be called from UI)
      (window as Window).installPWA = () => {
        if (deferredPrompt) {
          deferredPrompt.prompt()
          deferredPrompt.userChoice.then((choiceResult: { outcome: 'accepted' | 'dismissed'; platform: string }) => {
            if (choiceResult.outcome === 'accepted') {
              console.log('User accepted the install prompt')
            } else {
              console.log('User dismissed the install prompt')
            }
            deferredPrompt = null
          })
        }
      }
    }

    // Handle visibility change for PWA
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        // App became visible, refresh content if needed
        console.log('App became visible')

        // Notify service worker about visibility change
        if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
          navigator.serviceWorker.controller.postMessage({
            type: 'VISIBILITY_CHANGE',
            visible: true
          })
        }
      }
    })

    // Handle online/offline events
    window.addEventListener('online', () => {
      console.log('Connection restored')
      // Sync any offline changes
      if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
        navigator.serviceWorker.controller.postMessage({
          type: 'SYNC_OFFLINE_CHANGES'
        })
      }

      // Show online notification if user was offline
      if (document.visibilityState === 'visible') {
        // Could show a toast notification here
      }
    })

    window.addEventListener('offline', () => {
      console.log('Connection lost')
      // Could show offline notification
    })

    // Handle page unload to track engagement
    window.addEventListener('beforeunload', () => {
      // Send final analytics before unload
      if (window.gtag && process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID) {
        window.gtag('event', 'page_exit', {
          page_location: window.location.href,
          page_title: document.title,
        })
      }
    })

    // Handle scroll events for engagement tracking
    let scrollDepth = 0
    let maxScrollDepth = 0
    let scrollTimeout: NodeJS.Timeout

    const handleScroll = () => {
      clearTimeout(scrollTimeout)
      scrollTimeout = setTimeout(() => {
        const scrolled = (window.scrollY / (document.documentElement.scrollHeight - window.innerHeight)) * 100
        scrollDepth = Math.round(scrolled)

        if (scrollDepth > maxScrollDepth) {
          maxScrollDepth = scrollDepth

          // Track scroll depth milestones
          if (maxScrollDepth >= 25 && maxScrollDepth % 25 === 0) {
            if (window.gtag && process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID) {
              window.gtag('event', 'scroll', {
                event_category: 'engagement',
                event_label: `${maxScrollDepth}%`,
                value: maxScrollDepth,
              })
            }
          }
        }
      }, 100)
    }

    // Throttle scroll events
    let ticking = false
    window.addEventListener('scroll', () => {
      if (!ticking) {
        requestAnimationFrame(() => {
          handleScroll()
          ticking = false
        })
      }
    })

    // Handle page show/hide for analytics
    let pageStartTime = Date.now()

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        // Page hidden - track time spent
        const timeSpent = Date.now() - pageStartTime
        if (window.gtag && process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID) {
          window.gtag('event', 'time_on_page', {
            event_category: 'engagement',
            value: Math.round(timeSpent / 1000), // seconds
            custom_map: { dimension1: document.title }
          })
        }
      } else {
        // Page visible again
        pageStartTime = Date.now()
      }
    })

  }, [])

  return null // This component doesn't render anything
}
