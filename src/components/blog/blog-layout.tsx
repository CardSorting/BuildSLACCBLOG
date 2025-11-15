'use client'

import { ReactNode } from 'react'
import Link from 'next/link'
import { Home, Search, Tag, Folder } from 'lucide-react'

interface BlogLayoutProps {
  children: ReactNode
  title?: string
  breadcrumbs?: Array<{
    label: string
    href: string
  }>
}

export function BlogLayout({ children, title, breadcrumbs }: BlogLayoutProps) {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Header */}
      <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            {/* Logo/Breadcrumb */}
            <nav className="flex items-center space-x-2">
              <Link
                href="/"
                className="text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-gray-100"
              >
                <Home className="w-5 h-5" />
              </Link>
              <span className="text-gray-400">/</span>
              <Link
                href="/blog"
                className="text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-gray-100 font-medium"
              >
                Blog
              </Link>
              {breadcrumbs?.map((crumb) => (
                <div key={crumb.href} className="flex items-center">
                  <span className="text-gray-400">/</span>
                  <Link
                    href={crumb.href}
                    className="text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-gray-100 font-medium ml-2"
                  >
                    {crumb.label}
                  </Link>
                </div>
              ))}
            </nav>

            {/* Quick Links */}
            <div className="flex items-center space-x-4">
              <Link
                href="/blog"
                className="text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-gray-100"
              >
                <Search className="w-5 h-5" />
              </Link>
              <Link
                href="/blog/categories"
                className="text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-gray-100"
              >
                <Folder className="w-5 h-5" />
              </Link>
              <Link
                href="/blog/tags"
                className="text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-gray-100"
              >
                <Tag className="w-5 h-5" />
              </Link>
            </div>
          </div>
        </div>

        {/* Title Section */}
        {title && (
          <div className="border-t border-gray-200 dark:border-gray-700">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
              <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 dark:text-gray-100">
                {title}
              </h1>
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {children}
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="text-center text-gray-500 dark:text-gray-400">
            <p>&copy; 2024 Blog. Built with Payload CMS and Next.js.</p>
          </div>
        </div>
      </footer>
    </div>
  )
}
