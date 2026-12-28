'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { getClientOrgId } from '@/lib/tenancy-client'
import Link from 'next/link'
import { Star, Plus, ExternalLink, Clock } from 'lucide-react'
import { nis, Progress, StatusChip } from '@/components/admin-ui'
import RequestCampaignDialog from './RequestCampaignDialog'

interface Campaign {
  id: string
  title: string
  slug: string
  status: string
  raised_amount: number
  goal_amount: number
  settings?: {
    countdown_end?: string
    banners?: { url: string }[]
    primary_color?: string
  }
}

const DEFAULT_KEY = 'kafool_default_campaign'

function CountdownBadge({ end }: { end: string }) {
  const [display, setDisplay] = useState('')

  useEffect(() => {
    function calc() {
      const diff = new Date(end).getTime() - Date.now()
      if (diff <= 0) { setDisplay('הסתיים'); return }
      const d = Math.floor(diff / 86400000)
      const h = Math.floor((diff % 86400000) / 3600000)
      const m = Math.floor((diff % 3600000) / 60000)
      if (d > 0) setDisplay(`${d}י ${h}ש`)
      else setDisplay(`${h}:${String(m).padStart(2, '0')}`)
    }
    calc()
    const t = setInterval(calc, 30000)
    return () => clearInterval(t)
  }, [end])

  if (!display) return null
  return (
    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-orange-600 bg-orange-50 border border-orange-200 rounded-full px-2 py-0.5">
      <Clock className="w-3 h-3" />
      {display}
    </span>
  )
}

export default function CampaignsPage() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([])
  const [defaultId, setDefaultId] = useState<string>('')
  const [loading, setLoading] = useState(true)
  const [orgName, setOrgName] = useState<string>('')   // when a super-admin views a specific org
  const [isSuper, setIsSuper] = useState(false)        // only the manager may open new pages
  const [requestOpen, setRequestOpen] = useState(false) // org-manager "request a new page" dialog

  useEffect(() => {
    setDefaultId(localStorage.getItem(DEFAULT_KEY) || '')
    async function load() {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      const { data: profile } = await supabase.from('profiles').select('org_id, role').eq('id', user.id).single()
      const isSuper = profile?.role === 'super_admin'
      setIsSuper(isSuper)
      // sticky org context (super admin: the entered org; else own org)
      const ctxOrgId = getClientOrgId(profile)

      const query = supabase.from('campaigns').select('id, title, slug, status, raised_amount, goal_amount, settings').is('archived_at', null).order('created_at', { ascending: false })
      if (ctxOrgId) {
        query.eq('org_id', ctxOrgId)
        if (isSuper) {
          const { data: org } = await supabase.from('organizations').select('name').eq('id', ctxOrgId).single()
          if (org) setOrgName(org.name)
        }
      }
      const { data } = await query
      setCampaigns(data || [])
      setLoading(false)
    }
    load()
  }, [])

  function toggleDefault(id: string) {
    const next = defaultId === id ? '' : id
    setDefaultId(next)
    if (next) localStorage.setItem(DEFAULT_KEY, next)
    else localStorage.removeItem(DEFAULT_KEY)
  }

  const sorted = [...campaigns].sort((a, b) => {
    if (a.id === defaultId) return -1
    if (b.id === defaultId) return 1
    return 0
  })

  return (
    <div className="mx-auto max-w-6xl space-y-5" dir="rtl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[28px] font-extrabold leading-tight">
            קמפיינים{orgName && <span className="text-gray-500 font-semibold"> · {orgName}</span>}
          </h1>
          {orgName ? (
            <Link href="/super-admin/orgs" className="tap-target text-sm font-semibold text-blue-600 hover:underline inline-block">חזרה לניהול ארגונים</Link>
          ) : defaultId ? (
            <p className="text-sm text-gray-500">הקמפיין המסומן בכוכב נפתח ישירות מהתפריט</p>
          ) : null}
        </div>
        {isSuper ? (
          <Link
            href="/campaigns/new"
            className="kf-btn"
          >
            <Plus className="w-4 h-4" />
            קמפיין חדש
          </Link>
        ) : (
          <button
            onClick={() => setRequestOpen(true)}
            className="kf-btn"
          >
            <Plus className="w-4 h-4" />
            פתיחת דף גיוס חדש
          </button>
        )}
      </div>
      {requestOpen && <RequestCampaignDialog onClose={() => setRequestOpen(false)} />}

      {loading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-56 rounded-2xl bg-gray-100 animate-pulse" />
          ))}
        </div>
      )}

      {!loading && campaigns.length === 0 && (
        <div className="kf-card text-center py-16 text-gray-500">
          <p className="font-medium">אין קמפיינים עדיין</p>
          {isSuper ? (
            <Link href="/campaigns/new" className="kf-btn mt-4">
              <Plus className="w-4 h-4" /> צור קמפיין ראשון
            </Link>
          ) : (
            <button onClick={() => setRequestOpen(true)} className="kf-btn mt-4">
              <Plus className="w-4 h-4" /> פתיחת דף גיוס חדש
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {sorted.map((c) => {
          const isDefault = c.id === defaultId
          const banner = c.settings?.banners?.[0]?.url
          const color = c.settings?.primary_color || '#3E5DB3'
          const countdownEnd = c.settings?.countdown_end

          return (
            <article key={c.id} className={`kf-card relative flex flex-col overflow-hidden ${isDefault ? 'border-[#7A91D2]!' : ''}`}>
              <div className="h-32 bg-[#E8EDFA]">
                {banner ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={banner} alt="" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full" style={{ backgroundColor: color, opacity: 0.16 }} />
                )}
              </div>

              <button
                onClick={() => toggleDefault(c.id)}
                title={isDefault ? 'הסר ברירת מחדל' : 'הגדר כברירת מחדל'}
                aria-label={isDefault ? 'הסר ברירת מחדל' : 'הגדר כברירת מחדל'}
                aria-pressed={isDefault}
                className={`absolute top-2 left-2 w-10 h-10 rounded-full flex items-center justify-center bg-white transition-colors ${isDefault ? 'text-[#C98A00]' : 'text-gray-500 hover:text-[#C98A00]'}`}
              >
                <Star className={`w-[18px] h-[18px] ${isDefault ? 'fill-current' : ''}`} />
              </button>
              <StatusChip status={c.status} className="absolute top-3 right-3" />

              <div className="flex flex-1 flex-col gap-3 p-4">
                <div className="min-w-0">
                  <h2 className="font-bold text-base truncate" title={c.title}>{c.title}</h2>
                  <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                    <span className="text-[13px] text-gray-500">kafool.com/{c.slug}</span>
                    {countdownEnd && <CountdownBadge end={countdownEnd} />}
                  </div>
                </div>

                <div className="mt-auto space-y-1.5">
                  <div className="text-lg font-extrabold">{nis(c.raised_amount)}</div>
                  <Progress raised={c.raised_amount || 0} goal={c.goal_amount || 0} color={color} />
                  <div className="text-[13px] text-gray-500">
                    {c.goal_amount > 0 ? `${Math.round(((c.raised_amount || 0) / c.goal_amount) * 100)}% מתוך ${nis(c.goal_amount)}` : 'לא הוגדר יעד'}
                  </div>
                </div>

                <div className="flex gap-2 pt-1">
                  <Link href={`/campaigns/${c.id}`} className="kf-btn flex-1">ניהול</Link>
                  <Link href={`/${c.slug}`} target="_blank" aria-label={`צפייה בדף הגיוס: ${c.title}`} className="kf-btn-soft w-11 p-0!">
                    <ExternalLink className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            </article>
          )
        })}
      </div>
    </div>
  )
}
