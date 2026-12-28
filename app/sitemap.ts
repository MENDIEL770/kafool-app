import type { MetadataRoute } from 'next'
import { createServiceClient } from '@/lib/supabase/server'

export const revalidate = 3600 // rebuild the sitemap hourly

const BASE = (process.env.NEXT_PUBLIC_BASE_URL || 'https://www.kafool.com').replace(/\/$/, '')

// Marketing / evergreen public pages.
const STATIC_PATHS: { path: string; priority: number; changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency'] }[] = [
  { path: '', priority: 1.0, changeFrequency: 'weekly' },
  { path: '/about', priority: 0.7, changeFrequency: 'monthly' },
  { path: '/services', priority: 0.8, changeFrequency: 'monthly' },
  { path: '/marketing', priority: 0.8, changeFrequency: 'monthly' },
  { path: '/websites', priority: 0.8, changeFrequency: 'monthly' },
  { path: '/faq', priority: 0.6, changeFrequency: 'monthly' },
  { path: '/contact', priority: 0.6, changeFrequency: 'monthly' },
  { path: '/design', priority: 0.6, changeFrequency: 'weekly' },
  { path: '/accessibility', priority: 0.2, changeFrequency: 'yearly' },
  { path: '/terms', priority: 0.2, changeFrequency: 'yearly' },
  { path: '/privacy', priority: 0.2, changeFrequency: 'yearly' },
]

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date()
  const entries: MetadataRoute.Sitemap = STATIC_PATHS.map(s => ({
    url: `${BASE}${s.path}`,
    lastModified: now,
    changeFrequency: s.changeFrequency,
    priority: s.priority,
  }))

  // Active campaign pages — the money pages Google should index.
  try {
    const supabase = await createServiceClient()
    const { data } = await supabase
      .from('campaigns')
      .select('slug, created_at')
      .eq('status', 'active')
      .is('archived_at', null)
      .not('slug', 'is', null)
      .order('created_at', { ascending: false })
      .limit(5000)
    for (const c of (data as { slug: string; created_at: string | null }[] | null) || []) {
      if (!c.slug) continue
      entries.push({
        url: `${BASE}/${c.slug}`,
        lastModified: c.created_at ? new Date(c.created_at) : now,
        changeFrequency: 'daily',
        priority: 0.9,
      })
    }
  } catch {
    // DB unreachable → still return the static pages rather than 500 the sitemap.
  }

  return entries
}
