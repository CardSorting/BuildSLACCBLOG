// Service Worker for PWA functionality
const CACHE_NAME = 'blog-v1.0.0'
const STATIC_CACHE = 'blog-static-v1.0.0'
const DYNAMIC_CACHE = 'blog-dynamic-v1.0.0'

// Static assets to cache immediately
const STATIC_ASSETS = [
  '/',
  '/blog',
  '/manifest.json',
  '/favicon.ico',
  // Add your site icons here if they exist
  '/icon-192x192.png',
  '/icon-512x512.png',
]

// Install event - cache static assets
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE)
      .then((cache) => {
        return cache.addAll(STATIC_ASSETS)
      })
      .then(() => self.skipWaiting())
  )
})

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== STATIC_CACHE && cacheName !== DYNAMIC_CACHE) {
            return caches.delete(cacheName)
          }
        })
      )
    }).then(() => self.clients.claim())
  )
})

// Fetch event - serve from cache first, then network
self.addEventListener('fetch', (event) => {
  // Skip cross-origin requests
  if (!event.request.url.startsWith(self.location.origin)) {
    return
  }

  // Skip non-GET requests
  if (event.request.method !== 'GET') {
    return
  }

  // Handle API requests differently
  if (event.request.url.includes('/api/')) {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          // Cache successful API responses for a short time
          if (response.ok) {
            const responseClone = response.clone()
            caches.open(DYNAMIC_CACHE).then((cache) => {
              // Add cache TTL logic here if needed
              cache.put(event.request, responseClone)
            })
          }
          return response
        })
        .catch(() => {
          // Return cached API response if available
          return caches.match(event.request)
        })
    )
    return
  }

  // Handle static assets and pages
  event.respondWith(
    caches.match(event.request)
      .then((cachedResponse) => {
        if (cachedResponse) {
          return cachedResponse
        }

        return fetch(event.request)
          .then((response) => {
            // Don't cache non-successful responses
            if (!response.ok) {
              return response
            }

            const responseClone = response.clone()

            caches.open(DYNAMIC_CACHE)
              .then((cache) => {
                cache.put(event.request, responseClone)
              })

            return response
          })
          .catch(() => {
            // Return offline fallback for pages
            if (event.request.destination === 'document') {
              return caches.match('/offline.html') || new Response(
                '<html><body><h1>You are offline</h1><p>Please check your internet connection.</p></body></html>',
                {
                  headers: { 'Content-Type': 'text/html' }
                }
              )
            }
          })
      })
  )
})

// Background sync for offline actions
self.addEventListener('sync', (event) => {
  if (event.tag === 'background-sync') {
    event.waitUntil(doBackgroundSync())
  }
})

async function doBackgroundSync() {
  // Implement background sync logic here
  console.log('Background sync triggered')
}

// Push notifications support
self.addEventListener('push', (event) => {
  if (event.data) {
    const data = event.data.json()
    const options = {
      body: data.body,
      icon: data.icon || '/icon-192x192.png',
      badge: '/icon-192x192.png',
      vibrate: [100, 50, 100],
      data: {
        dateOfArrival: Date.now(),
        primaryKey: data.primaryKey,
        url: data.url || '/'
      }
    }

    event.waitUntil(
      self.registration.showNotification(data.title, options)
    )
  }
})

// Handle notification clicks
self.addEventListener('notificationclick', (event) => {
  event.notification.close()

  if (event.action) {
    // Handle custom actions
    clients.openWindow(event.action)
  } else {
    // Default: open the URL
    clients.openWindow(event.notification.data?.url || '/')
  }
})

// Periodic background sync for content updates (when supported)
self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'content-sync') {
    event.waitUntil(syncLatestContent())
  }
})

async function syncLatestContent() {
  try {
    // Fetch latest blog posts and update cache
    const response = await fetch('/api/blog/posts?limit=5')
    if (response.ok) {
      const data = await response.json()

      // Update cache with latest content
      await caches.open(DYNAMIC_CACHE).then((cache) => {
        cache.put('/api/blog/posts?limit=5', new Response(JSON.stringify(data)))
      })

      // Notify clients about new content
      const clients = await self.clients.matchAll()
      clients.forEach(client => {
        client.postMessage({
          type: 'CONTENT_UPDATED',
          data: data
        })
      })
    }
  } catch (error) {
    console.error('Background sync failed:', error)
  }
}

// Handle messages from the main thread
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting()
  }

  if (event.data && event.data.type === 'GET_VERSION') {
    event.ports[0].postMessage({ version: CACHE_NAME })
  }
})
