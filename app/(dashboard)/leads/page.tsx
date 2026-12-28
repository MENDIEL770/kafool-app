'use client'

import { useEffect, useState, useRef, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { buttonVariants } from '@/components/ui/button'
import type { Lead, Caller } from '@/types'

/* ── Phone Import Guide Modal ── */
const IPHONE_STEPS = [
  { icon: '', title: 'פתח דפדפן', desc: 'עבור ל-icloud.com בדפדפן הפלאפון' },
  { icon: '', title: 'היכנס ל-iCloud', desc: 'התחבר עם Apple ID שלך' },
  { icon: '', title: 'אנשי קשר', desc: 'לחץ על "אנשי קשר"' },
  { icon: '', title: 'בחר הכל', desc: 'לחץ Ctrl+A או בחר את כל אנשי הקשר' },
  { icon: '', title: 'ייצוא vCard', desc: 'לחץ על גלגל השיניים → "ייצא vCard"' },
  { icon: '', title: 'העלה כאן', desc: 'לחץ על כפתור "העלה קובץ .vcf" למטה' },
]

const ANDROID_STEPS = [
  { icon: '', title: 'פתח אנשי קשר', desc: 'פתח את אפליקציית "אנשי קשר" בטלפון' },
  { icon: '⋮', title: 'תפריט', desc: 'לחץ על שלוש הנקודות (⋮) בפינה' },
  { icon: '', title: 'נהל/ייצוא', desc: 'בחר "ניהול אנשי קשר" → "ייצוא"' },
  { icon: '', title: 'שמור .vcf', desc: 'בחר "שמור בזיכרון הפנימי" כקובץ vcf' },
  { icon: '', title: 'העלה כאן', desc: 'לחץ על כפתור "העלה קובץ .vcf" למטה' },
]

function parseVcf(text: string): { name: string; phone: string }[] {
  const cards = text.split(/BEGIN:VCARD/i).slice(1)
  return cards.flatMap(card => {
    const fnMatch = card.match(/FN[^:]*:(.+)/i)
    const telMatches = [...card.matchAll(/TEL[^:]*:([0-9+\-\s()]+)/gi)]
    const name = fnMatch?.[1]?.trim() ?? ''
    if (!name && telMatches.length === 0) return []
    return telMatches.length > 0
      ? telMatches.map(m => ({ name, phone: m[1].replace(/\s/g, '').trim() }))
      : [{ name, phone: '' }]
  }).filter(c => c.name || c.phone)
}

function PhoneImportGuide({ campaignId, orgId, onImported }: { campaignId: string; orgId: string; onImported: () => void }) {
  const supabase = createClient()
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState<'iphone' | 'android'>('iphone')
  const [visibleStep, setVisibleStep] = useState(0)
  const [status, setStatus] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const steps = tab === 'iphone' ? IPHONE_STEPS : ANDROID_STEPS

  useEffect(() => {
    if (!open) return
    setVisibleStep(0)
    const interval = setInterval(() => {
      setVisibleStep(v => {
        if (v >= steps.length - 1) { clearInterval(interval); return v }
        return v + 1
      })
    }, 600)
    return () => clearInterval(interval)
  }, [open, tab])

  async function handleVcf(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setStatus('מעבד...')
    const text = await file.text()
    const contacts = parseVcf(text)
    if (contacts.length === 0) { setStatus('לא נמצאו אנשי קשר'); return }
    const leads = contacts.map(c => ({
      org_id: orgId,
      campaign_id: campaignId,
      name: c.name,
      phone: c.phone,
      status: 'new' as Lead['status'],
      priority: 0,
    }))
    const { error } = await supabase.from('leads').insert(leads)
    if (error) { setStatus(`שגיאה: ${error.message}`); return }
    setStatus(`יובאו ${leads.length} אנשי קשר ✓`)
    onImported()
    setTimeout(() => { setOpen(false); setStatus('') }, 1500)
    if (fileRef.current) fileRef.current.value = ''
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className={cn(buttonVariants({ variant: 'outline' }), 'gap-2')}
      >
        ייבא מהפלאפון
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" onClick={() => setOpen(false)}>
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md p-6 relative" onClick={e => e.stopPropagation()}>
            <button onClick={() => setOpen(false)} className="absolute top-4 left-4 text-gray-400 hover:text-gray-700 text-xl leading-none">✕</button>
            <h2 className="text-xl font-black text-gray-900 mb-1 text-center">ייבא אנשי קשר</h2>
            <p className="text-sm text-gray-500 text-center mb-5">עקוב אחרי השלבים לפי הפלאפון שלך</p>

            {/* Tabs */}
            <div className="flex gap-2 mb-6 bg-gray-100 p-1 rounded-2xl">
              {(['iphone', 'android'] as const).map(t => (
                <button
                  key={t}
                  onClick={() => setTab(t)}
                  className={cn(
                    'flex-1 py-2 rounded-xl text-sm font-bold transition-all',
                    tab === t ? 'bg-white shadow text-gray-900' : 'text-gray-500'
                  )}
                >
                  {t === 'iphone' ? 'iPhone' : 'Android'}
                </button>
              ))}
            </div>

            {/* Steps */}
            <div className="space-y-3 mb-6">
              {steps.map((step, i) => (
                <div
                  key={`${tab}-${i}`}
                  className={cn(
                    'flex items-start gap-3 p-3 rounded-2xl border transition-all duration-500',
                    i <= visibleStep
                      ? 'opacity-100 translate-y-0 border-gray-100 bg-gray-50'
                      : 'opacity-0 translate-y-2 border-transparent'
                  )}
                  style={{ transitionDelay: `${i * 60}ms` }}
                >
                  <div className="w-9 h-9 rounded-full bg-white shadow-sm border border-gray-100 flex items-center justify-center text-lg shrink-0">
                    {step.icon}
                  </div>
                  <div>
                    <div className="text-sm font-bold text-gray-800">
                      <span className="text-gray-400 ml-1">{i + 1}.</span>
                      {step.title}
                    </div>
                    <div className="text-xs text-gray-500 mt-0.5">{step.desc}</div>
                  </div>
                </div>
              ))}
            </div>

            {/* Upload */}
            <input ref={fileRef} type="file" accept=".vcf,.vcard" className="hidden" id="vcf-upload" onChange={handleVcf} />
            <label
              htmlFor="vcf-upload"
              className="block w-full py-3.5 rounded-2xl text-white font-black text-center text-sm cursor-pointer transition-all hover:opacity-90 active:scale-95"
              style={{ background: '#14204A' }}
            >
              העלה קובץ .vcf
            </label>
            {status && (
              <p className={cn('text-center text-sm mt-3 font-medium', status.includes('✓') ? 'text-green-600' : 'text-gray-500')}>
                {status}
              </p>
            )}
          </div>
        </div>
      )}
    </>
  )
}

type LeadStatus = Lead['status']

interface CallerWithProfile extends Caller {
  profiles: { full_name: string } | null
}

interface LeadWithCaller extends Lead {
  caller?: CallerWithProfile | null
}

const STATUS_LABELS: Record<string, string> = {
  new: 'חדש',
  assigned: 'שויך',
  called: 'נענה',
  donated: 'תרם',
  callback: 'לחזור',
  dnc: 'ביטול',
  skip: 'דילוג',
  no_answer: 'לא ענה', busy: 'תפוס', wrong_number: 'מספר שגוי', not_interested: 'לא מעוניין',
  refused: 'סירב', promise: 'הבטיח', promised: 'הבטיח', removed: 'הוסר', do_not_call: 'לא להתקשר',
}

const STATUS_COLORS: Record<string, string> = {
  new: 'bg-blue-100 text-blue-700',
  assigned: 'bg-purple-100 text-purple-700',
  called: 'bg-yellow-100 text-yellow-700',
  donated: 'bg-green-100 text-green-700',
  callback: 'bg-orange-100 text-orange-700',
  dnc: 'bg-red-100 text-red-700',
  skip: 'bg-gray-100 text-gray-500',
}

const FILTER_TABS: { key: string; label: string }[] = [
  { key: 'all', label: 'הכל' },
  { key: 'new', label: 'חדש' },
  { key: 'assigned', label: 'שויך' },
  { key: 'called', label: 'נענה' },
  { key: 'donated', label: 'תרם' },
  { key: 'dnc', label: 'ביטול' },
]

function LeadsImport({ campaignId, orgId, onImported }: { campaignId: string; orgId: string; onImported: () => void }) {
  const supabase = createClient()
  const fileRef = useRef<HTMLInputElement>(null)
  const [status, setStatus] = useState('')

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setStatus('מעבד...')
    const text = await file.text()
    const lines = text.trim().split('\n')
    const headers = lines[0].split(',').map(h => h.trim().toLowerCase())
    const rows = lines.slice(1).map(line => {
      const vals = line.split(',').map(v => v.trim().replace(/^"|"$/g, ''))
      const obj: Record<string, string> = {}
      headers.forEach((h, i) => { obj[h] = vals[i] || '' })
      return obj
    })
    const leads = rows
      .filter(r => r.name || r['שם'] || r.phone || r['טלפון'])
      .map(r => ({
        org_id: orgId,
        campaign_id: campaignId,
        name: r.name || r['שם'] || '',
        phone: r.phone || r['טלפון'] || '',
        email: r.email || r['אימייל'] || null,
        previous_donations: r.previous_donations ? Number(r.previous_donations) : null,
        status: 'new' as LeadStatus,
        priority: 0,
      }))
    if (leads.length === 0) { setStatus('לא נמצאו שורות תקינות'); return }
    const { error } = await supabase.from('leads').insert(leads)
    setStatus(error ? `שגיאה: ${error.message}` : `יובאו ${leads.length} לידים`)
    if (!error) onImported()
    if (fileRef.current) fileRef.current.value = ''
  }

  return (
    <div className="flex items-center gap-2">
      <input ref={fileRef} type="file" accept=".csv" className="hidden" id="leads-import-csv" onChange={handleFile} />
      <label htmlFor="leads-import-csv" className={cn(buttonVariants({ variant: 'outline' }), 'cursor-pointer')}>
        ייבא CSV
      </label>
      {status && <span className="text-xs text-gray-500">{status}</span>}
    </div>
  )
}

function AssignCallerDropdown({ lead, callers, onAssigned }: { lead: LeadWithCaller; callers: CallerWithProfile[]; onAssigned: () => void }) {
  const supabase = createClient()
  const [open, setOpen] = useState(false)

  async function assign(callerId: string) {
    await supabase.from('leads').update({ caller_id: callerId, status: 'assigned' }).eq('id', lead.id)
    setOpen(false)
    onAssigned()
  }

  return (
    <div className="relative">
      <button onClick={() => setOpen(v => !v)} className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }), 'text-xs max-lg:-ml-2.5 max-lg:text-blue-700')}>
        {lead.caller?.profiles?.full_name || 'שייך'}
      </button>
      {open && <div className="kf-menu-back fixed inset-0 z-10" onClick={() => setOpen(false)} />}
      {open && (
        <div className="kf-menu absolute top-8 left-0 bg-white shadow-xl rounded-xl border z-20 min-w-40" dir="rtl">
          {callers.map(c => (
            <button
              key={c.id}
              onClick={() => assign(c.id)}
              className="w-full text-right px-4 py-2 text-sm hover:bg-gray-50"
            >
              {c.profiles?.full_name}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export default function LeadsPage() {
  const supabase = createClient()
  const [leads, setLeads] = useState<LeadWithCaller[]>([])
  const [callers, setCallers] = useState<CallerWithProfile[]>([])
  const [filter, setFilter] = useState('all')
  const [campaignId, setCampaignId] = useState('')
  const [orgId, setOrgId] = useState('')
  const [loading, setLoading] = useState(true)
  const [editingNotes, setEditingNotes] = useState<Record<string, string>>({})

  const fetchLeads = useCallback(async (oId: string, cId: string) => {
    const query = supabase
      .from('leads')
      .select('*')
      .eq('campaign_id', cId)
      .order('created_at', { ascending: false })

    const { data } = filter === 'all' ? await query : await query.eq('status', filter)
    setLeads((data as LeadWithCaller[]) ?? [])
  }, [filter])

  useEffect(() => {
    async function init() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      const { data: profile } = await supabase.from('profiles').select('org_id').eq('id', user.id).single()
      if (!profile?.org_id) return
      setOrgId(profile.org_id)

      const { data: campaigns } = await supabase
        .from('campaigns')
        .select('id')
        .eq('org_id', profile.org_id)
        .eq('status', 'active')
        .limit(1)

      const cId = campaigns?.[0]?.id
      if (!cId) { setLoading(false); return }
      setCampaignId(cId)

      const [, { data: callersData }] = await Promise.all([
        fetchLeads(profile.org_id, cId),
        supabase.from('callers').select('*, profiles(full_name)').eq('org_id', profile.org_id),
      ])
      setCallers((callersData as CallerWithProfile[]) ?? [])
      setLoading(false)
    }
    init()
  }, [])

  useEffect(() => {
    if (orgId && campaignId) fetchLeads(orgId, campaignId)
  }, [filter, orgId, campaignId, fetchLeads])

  async function saveNotes(leadId: string) {
    if (editingNotes[leadId] === undefined) return
    await supabase.from('leads').update({ notes: editingNotes[leadId] }).eq('id', leadId)
    setEditingNotes(prev => { const n = { ...prev }; delete n[leadId]; return n })
    fetchLeads(orgId, campaignId)
  }

  return (
    <div className="space-y-6" dir="rtl">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h1 className="text-2xl font-bold text-gray-900">ניהול לידים</h1>
        {campaignId && (
          <div className="flex items-center gap-2 flex-wrap">
            <LeadsImport campaignId={campaignId} orgId={orgId} onImported={() => fetchLeads(orgId, campaignId)} />
            <PhoneImportGuide campaignId={campaignId} orgId={orgId} onImported={() => fetchLeads(orgId, campaignId)} />
          </div>
        )}
      </div>

      {/* Filter tabs */}
      <div className="kf-scroll flex gap-1 border-b border-gray-200">
        {FILTER_TABS.map(tab => (
          <button
            key={tab.key}
            onClick={() => setFilter(tab.key)}
            className={cn(
              'shrink-0 whitespace-nowrap px-4 py-2.5 text-sm font-medium rounded-t-lg transition-colors',
              filter === tab.key
                ? 'bg-white border border-b-white border-gray-200 text-blue-600 -mb-px'
                : 'text-gray-500 hover:text-gray-700'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="text-center py-12 text-gray-400">טוען...</div>
      ) : !campaignId ? (
        <div className="text-center py-12 text-gray-400">אין קמפיין פעיל. הפעל קמפיין כדי לנהל לידים.</div>
      ) : leads.length === 0 ? (
        <div className="text-center py-12 text-gray-400">אין לידים. ייבא CSV כדי להתחיל.</div>
      ) : (
        <div className="lg:overflow-x-auto rounded-2xl lg:rounded-xl max-lg:bg-white border border-gray-100">
          <table className="kf-stack w-full min-w-[720px] text-sm">
            <thead className="bg-gray-50 text-gray-500 text-xs uppercase">
              <tr>
                <th className="px-4 py-3 text-right">שם</th>
                <th className="px-4 py-3 text-right">טלפון</th>
                <th className="px-4 py-3 text-right">סטטוס</th>
                <th className="px-4 py-3 text-right">טלפן</th>
                <th className="px-4 py-3 text-right">הובטח</th>
                <th className="px-4 py-3 text-right">חזרה</th>
                <th className="px-4 py-3 text-right">הערות</th>
                <th className="px-4 py-3 text-right">נוצר</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {leads.map(lead => (
                <tr key={lead.id} className="hover:bg-gray-50 transition-colors">
                  <td data-title className="px-4 py-3 font-medium">{lead.name}</td>
                  <td data-label="טלפון" className="px-4 py-3 text-gray-500">
                    <a href={`tel:${lead.phone}`} className="kf-tap max-lg:text-blue-700 hover:text-blue-600">{lead.phone}</a>
                  </td>
                  <td data-corner className="px-4 py-3">
                    <span className={cn('px-2 py-0.5 rounded-full text-xs font-medium', STATUS_COLORS[lead.status] || 'bg-gray-100 text-gray-500')}>
                      {STATUS_LABELS[lead.status] || lead.status}
                    </span>
                  </td>
                  <td data-label="טלפן" className="px-4 py-3">
                    <AssignCallerDropdown lead={lead} callers={callers} onAssigned={() => fetchLeads(orgId, campaignId)} />
                  </td>
                  <td data-label="הובטח" data-empty={!lead.amount_pledged || undefined} className="px-4 py-3">
                    {lead.amount_pledged ? <span className="text-yellow-600 font-medium">₪{lead.amount_pledged.toLocaleString()}</span> : '—'}
                  </td>
                  <td data-label="חזרה" data-empty={!lead.callback_at || undefined} className="px-4 py-3 text-xs text-gray-400">
                    {lead.callback_at ? new Date(lead.callback_at).toLocaleString('he-IL') : '—'}
                  </td>
                  <td data-label="הערות" data-wide className="px-4 py-3 min-w-[160px]">
                    {editingNotes[lead.id] !== undefined ? (
                      <div className="flex gap-1">
                        <input
                          value={editingNotes[lead.id]}
                          onChange={e => setEditingNotes(prev => ({ ...prev, [lead.id]: e.target.value }))}
                          className="border rounded-lg px-3 py-2 lg:px-2 lg:py-1 text-xs flex-1 min-w-0 bg-white"
                          autoFocus
                          onBlur={() => saveNotes(lead.id)}
                          onKeyDown={e => e.key === 'Enter' && saveNotes(lead.id)}
                        />
                      </div>
                    ) : (
                      <button
                        onClick={() => setEditingNotes(prev => ({ ...prev, [lead.id]: lead.notes || '' }))}
                        className="text-xs text-gray-500 hover:text-gray-800 kf-tap text-right w-full lg:truncate lg:max-w-[140px] block"
                      >
                        {lead.notes || <span className="text-gray-400">לחץ להוסיף הערה</span>}
                      </button>
                    )}
                  </td>
                  <td data-label="נוצר" className="px-4 py-3 text-xs text-gray-400">
                    {new Date(lead.created_at).toLocaleDateString('he-IL')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
