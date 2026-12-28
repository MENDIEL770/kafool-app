'use client'

import Link from 'next/link'
import { useState } from 'react'
import { Check, ExternalLink, Plus, Share2, UserX } from 'lucide-react'

/** Phone only: what a manager does most during a live campaign, one tap away. */
export default function CampaignQuickActions({ id, slug, title, commerce = false }: { id: string; slug: string; title: string; commerce?: boolean }) {
  const [copied, setCopied] = useState(false)
  async function share() {
    const url = `https://www.kafool.com/${slug}`
    if (navigator.share) { await navigator.share({ title, url }).catch(() => {}); return }
    await navigator.clipboard.writeText(url).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1800) }, () => {})
  }
  const cls = 'no-ripple flex min-w-0 flex-col items-center gap-1.5 rounded-2xl py-1 text-[13px] font-semibold text-[#1F2747]'
  const dot = 'flex h-13 w-13 items-center justify-center rounded-full border border-[#E5E7EF] bg-white text-[#24397A]'
  return (
    <div className="grid auto-cols-fr grid-flow-col gap-1 lg:hidden">
      <button type="button" onClick={share} className={cls}>
        <span className={dot}>{copied ? <Check className="h-5 w-5" /> : <Share2 className="h-5 w-5" />}</span>
        <span aria-live="polite">{copied ? 'הקישור הועתק' : 'שיתוף'}</span>
      </button>
      {!commerce && (
        <Link href={`/campaigns/${id}/donors?add=1`} className={cls}>
          <span className={dot}><Plus className="h-5 w-5" /></span>תרומה ידנית
        </Link>
      )}
      <Link href={`/campaigns/${id}/abandoned`} className={cls}>
        <span className={dot}><UserX className="h-5 w-5" /></span>לא הושלמו
      </Link>
      <a href={`/${slug}`} target="_blank" rel="noopener noreferrer" className={cls}>
        <span className={dot}><ExternalLink className="h-5 w-5" /></span>דף הגיוס
      </a>
    </div>
  )
}
