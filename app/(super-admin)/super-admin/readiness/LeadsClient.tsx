'use client'

import { useMemo, useState } from 'react'
import { BarChart3, Search, Phone, MessageCircle, ExternalLink, Check, Clock } from 'lucide-react'

export interface Lead {
  id: string
  token: string
  name: string
  phone: string
  org: string
  score: number | null
  profile: string | null
  range_low: number | null
  range_high: number | null
  goal: number | null
  source: string | null
  sms_sent_at: string | null
  created_at: string
}

const PROFILE_LABEL: Record<string, string> = {
  ready: 'מוכנים לזינוק', vision: 'חזון גדול, בסיס קטן', audience: 'יש קהל, אין מערכת', start: 'מתחילים מהבסיס', track: 'בדרך הנכונה',
}

// A normalized 9-digit phone → a sendable 0-prefixed display / wa.me link.
const display = (p: string) => (p.length === 9 ? '0' + p : p)
const waLink = (p: string) => `https://wa.me/972${p.replace(/\D/g, '').slice(-9)}`
const ils = (v: number | null) => (v == null ? '—' : Math.round(v).toLocaleString('en-US') + ' ₪')

export default function LeadsClient({ initial }: { initial: Lead[] }) {
  const [q, setQ] = useState('')
  const fmt = (iso: string) => new Date(iso).toLocaleString('he-IL', { timeZone: 'Asia/Jerusalem', day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' })

  const filtered = useMemo(() => initial.filter((l) => {
    if (!q.trim()) return true
    const hay = `${l.name} ${l.org} ${l.phone} ${l.profile || ''}`.toLowerCase()
    return hay.includes(q.trim().toLowerCase())
  }), [initial, q])

  return (
    <div>
      <div className="flex items-center gap-3 mb-1">
        <BarChart3 className="w-6 h-6 text-blue-600" />
        <h1 className="text-2xl font-semibold text-gray-900">בדיקות מוכנות</h1>
      </div>
      <p className="text-gray-500 mb-5">לידים מהשאלון בדף <span dir="ltr">/services</span>. כל מילוי נשמר, גם אם לא נשלח SMS.</p>

      <div className="relative mb-4">
        <Search className="w-4 h-4 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2" />
        <input
          value={q} onChange={(e) => setQ(e.target.value)} placeholder="חיפוש לפי שם, מוסד או טלפון…"
          className="w-full pr-9 pl-3 py-2.5 rounded-xl border border-gray-200 bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="text-center text-gray-400 py-16">אין עדיין בדיקות מוכנות.</div>
      ) : (
        <div className="space-y-3">
          {filtered.map((l) => (
            <div key={l.id} className="bg-white rounded-2xl border border-gray-200 p-4 sm:flex sm:items-center sm:gap-4">
              <div className="flex items-start gap-3 sm:gap-4 sm:flex-1 min-w-0">
                <div className="flex-none w-14 h-14 rounded-full bg-blue-50 text-blue-700 flex flex-col items-center justify-center leading-none">
                  <span className="text-xl font-semibold">{l.score ?? '—'}</span>
                  <span className="text-[10px] text-blue-400" dir="ltr">/100</span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-gray-900 leading-snug">{l.name}</div>
                  {l.org && <div className="text-sm text-gray-600 leading-snug">{l.org}</div>}
                  {l.profile && <span className="inline-block mt-1.5 text-xs font-semibold text-blue-700 bg-blue-50 rounded-full px-2.5 py-0.5">{PROFILE_LABEL[l.profile] || l.profile}</span>}
                </div>
              </div>

              <dl className="mt-3 sm:mt-0 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm sm:flex-1">
                <dt className="text-gray-500">טווח</dt>
                <dd className="text-gray-900 whitespace-nowrap">{ils(l.range_low)} – {ils(l.range_high)}</dd>
                {l.goal != null && <><dt className="text-gray-500">יעד</dt><dd className="text-gray-900">{ils(l.goal)}</dd></>}
                <dt className="text-gray-500">התקבל</dt>
                <dd className="text-gray-900 flex flex-wrap items-center gap-x-2">
                  {fmt(l.created_at)}
                  {l.sms_sent_at
                    ? <span className="inline-flex items-center gap-1 text-xs text-green-700"><Check className="w-3 h-3" />SMS נשלח</span>
                    : <span className="inline-flex items-center gap-1 text-xs text-amber-700"><Clock className="w-3 h-3" />SMS לא נשלח</span>}
                </dd>
              </dl>

              <div className="mt-4 sm:mt-0 grid grid-cols-3 sm:flex gap-2 text-sm font-medium [&>a]:inline-flex [&>a]:items-center [&>a]:justify-center [&>a]:gap-1.5 [&>a]:min-h-11 [&>a]:px-3 [&>a]:rounded-xl">
                <a href={`tel:${display(l.phone)}`} aria-label={`חיוג ל-${l.name}, ${display(l.phone)}`} className="bg-blue-50 text-blue-700"><Phone className="w-4 h-4" />חיוג</a>
                <a href={waLink(l.phone)} target="_blank" rel="noopener noreferrer" className="bg-green-50 text-green-700"><MessageCircle className="w-4 h-4" />וואטסאפ</a>
                <a href={`/report/${l.token}`} target="_blank" rel="noopener noreferrer" className="bg-gray-100 text-gray-700"><ExternalLink className="w-4 h-4" />דוח</a>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
