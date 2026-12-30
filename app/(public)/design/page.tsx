import type { Metadata } from 'next'
import Image from 'next/image'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getHiddenNavPages } from '@/lib/nav'
import SitePage from '@/components/site/SitePage'
import InnerRuntime from '../../(marketing)/_components/InnerRuntime'

export const metadata: Metadata = {
  title: 'העיצובים שלנו · כפול',
  description: 'תיק העבודות של כפול — עיצובים, מודעות וקמפיינים שיצרנו ללקוחות שלנו.',
}
export const revalidate = 60

type Item = { id: string; image_url: string; label: string | null; title: string | null; slug: string | null; project_images: string[] | null }

export default async function DesignsPage() {
  const supabase = await createClient()
  const hidden = await getHiddenNavPages(supabase)
  if (hidden.includes('design')) redirect('/')

  const { data } = await supabase
    .from('portfolio_items')
    .select('id, image_url, label, title, slug, project_images')
    .eq('is_published', true)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: false })
  const items = (data ?? []) as Item[]

  // Filter chips from the distinct labels (first-seen order) + counts.
  const order: string[] = []
  const counts: Record<string, number> = {}
  for (const it of items) { const l = (it.label || '').trim(); if (!l) continue; if (!(l in counts)) { order.push(l); counts[l] = 0 } counts[l]++ }
  const filters: [string, number][] = [['הכל', items.length], ...order.map(l => [l, counts[l]] as [string, number])]

  return (
    <SitePage current="/design" eyebrow="העיצובים שלנו" title="תיק העבודות" accent="שלנו."
      sub="עיצובים, מודעות וקמפיינים שיצרנו ללקוחות שלנו. לחצו על עבודה כדי לראות את כל המודעות של הפרויקט.">
      <section className="band band-tint"><div className="sp-in tight">
          <div className="ds-f" role="group" aria-label="סינון">
            {filters.map(([f, n], i) => <button type="button" data-f={f} aria-pressed={i === 0} key={f}>{f}<b>{n}</b></button>)}
          </div>
          <div className="ds-g">
            {items.map((it, i) => {
              const imgs = [it.image_url, ...((it.project_images ?? []).filter(u => u && u !== it.image_url))]
              const title = it.title || 'עבודת עיצוב'
              return (
                <button type="button" className="ds-c" aria-label={title} data-cat={it.label || ''} data-i={i} data-link={it.slug ? `/design/${it.slug}` : `/design/${it.id}`} data-images={JSON.stringify(imgs)} key={it.id}>
                  <span className="ds-im">
                    {/* Real proportions are unknown until it loads; height:auto then takes over */}
                    <Image src={it.image_url} alt={title} width={600} height={750} loading={i < 4 ? 'eager' : 'lazy'} sizes="(max-width: 760px) 50vw, 340px" />
                    {imgs.length > 1 && <span className="ds-count" aria-hidden="true">{imgs.length}</span>}
                  </span>
                  {(it.title || it.label) && <span className="ds-cap">{it.title && <b>{it.title}</b>}{it.label && <span>{it.label}</span>}</span>}
                </button>
              )
            })}
          </div>
      </div></section>

      <div className="lb" id="lb" hidden role="dialog" aria-modal="true" aria-label="תצוגת עבודה">
        <div className="lb-bg" data-lbx />
        <button type="button" className="lb-x" data-lbx aria-label="סגירה"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg></button>
        <button type="button" className="lb-nav p" data-lbn="-1" aria-label="הקודם"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg></button>
        <button type="button" className="lb-nav n" data-lbn="1" aria-label="הבא"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg></button>
        <div className="lb-p">
          <div className="lb-im" id="lb-im" />
          <div className="lb-thumbs" id="lb-thumbs" />
          <div className="lb-cap"><b id="lb-t" /><span id="lb-c" /></div>
        </div>
      </div>
      <InnerRuntime />
    </SitePage>
  )
}
