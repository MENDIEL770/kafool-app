import type { MetadataRoute } from 'next'

const BASE = (process.env.NEXT_PUBLIC_BASE_URL || 'https://www.kafool.com').replace(/\/$/, '')

// Keep crawlers on the public, indexable pages (marketing + campaign pages) and
// away from the app, the APIs, and per-donor / per-token pages - so Google's
// crawl budget isn't spent on slow or non-indexable URLs (and 5xx-prone ones).
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: [
        '/api/',
        '/dashboard', '/super-admin', '/settings', '/onboarding',
        '/callers', '/war-room', '/reports', '/sms', '/donor-pool',
        '/leads', '/team', '/tools', '/ai-insights', '/campaigns',
        '/login', '/register',
        '/report/',          // private per-token readiness reports
        '/join/', '/join',   // per-token ambassador join links
        '/*/thanks',         // per-donation thank-you pages
        '/*/donate',         // payment redirect pages
      ],
    },
    sitemap: `${BASE}/sitemap.xml`,
    host: BASE,
  }
}
