'use client'

import { Fragment, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Pencil, Archive, X, Check, Plus, Search, FileSpreadsheet, Upload, Download, ChevronDown, Copy, ClipboardList, FileText, MessageCircle, RotateCcw, Ellipsis, SlidersHorizontal, ListChecks, Phone, EyeOff } from 'lucide-react'
import { cn } from '@/lib/utils'
import { timeAgo } from '@/lib/overview'
import Sheet from '@/components/ui/sheet'

// One parsed row from the uploaded spreadsheet
interface ImportRow {
  amount: number
  donor_name: string | null
  donor_phone: string | null
  donor_email: string | null
  dedication: string | null
  valid: boolean
}

// Find a column value by matching the header against a list of synonyms
function pickCol(row: Record<string, unknown>, synonyms: string[]): string {
  for (const key of Object.keys(row)) {
    const norm = String(key).trim().toLowerCase()
    if (synonyms.some(s => norm.includes(s))) {
      const v = row[key]
      return v == null ? '' : String(v).trim()
    }
  }
  return ''
}

interface Donation {
  id: string
  amount: number
  donor_name: string | null
  donor_phone: string | null
  donor_email: string | null
  dedication: string | null
  payment_status: string
  created_at: string
  kesher_transaction_id: string | null
  group_id: string | null
  payment_type?: string | null
  installments?: number | null
  monthly_amount?: number | null
  custom_data?: Record<string, string> | null
  receipt_url?: string | null
  kesher_raw?: Record<string, unknown> | null
}

const CUR_SYM: Record<string, string> = { usd: '$', eur: '€', gbp: '£' }

// The payment receipt/invoice — dedicated column, or Kesher's ezcount link that
// already sits in kesher_raw on older donations (various casings).
function receiptOf(d: { receipt_url?: string | null; kesher_raw?: Record<string, unknown> | null }): string | null {
  if (d.receipt_url) return d.receipt_url
  const raw = (d.kesher_raw || {}) as Record<string, unknown>
  for (const k of ['receiptLink', 'receipturl', 'receipt_url', 'receiptUrl', 'ReceiptLink', 'ReceiptUrl']) {
    const v = raw[k]
    if (typeof v === 'string' && v.startsWith('http')) return v
  }
  return null
}
function waReceiptLink(phone: string, text: string) { const d = phone.replace(/\D/g, ''); return `https://wa.me/${d.startsWith('0') ? '972' + d.slice(1) : d}?text=${encodeURIComponent(text)}` }

// Foreign (Stripe) donations store `amount` in ₪ (for campaign totals) but keep the
// original currency + amount in custom_data. Show the manager the original figure
// (e.g. $50) — matching the public page — with the ₪ equivalent kept as a small note.
function foreignOf(d: { custom_data?: Record<string, string> | null }): { sym: string; amount: number } | null {
  const cur = String(d.custom_data?.stripe_currency || 'ils').toLowerCase()
  const orig = Number(d.custom_data?.stripe_amount) || 0
  if (cur === 'ils' || orig <= 0) return null
  return { sym: CUR_SYM[cur] || cur.toUpperCase() + ' ', amount: orig }
}

// How the donation was paid. Manual donations carry it in custom_data.payment_method;
// online ones (Kesher / Nedarim) are credit-card by default.
const PAYMENT_METHODS = [
  { value: 'credit', label: 'אשראי' },
  { value: 'bit', label: 'ביט' },
  { value: 'transfer', label: 'העברה' },
  { value: 'cash', label: 'מזומן' },
] as const
const METHOD_LABEL: Record<string, string> = { credit: 'אשראי', bit: 'ביט', hok: 'הוראת קבע', apple_pay: 'Apple Pay', google_pay: 'Google Pay', transfer: 'העברה', cash: 'מזומן' }
function donationMethod(d: { custom_data?: Record<string, string> | null; kesher_transaction_id?: string | null }): string | null {
  const m = d.custom_data?.payment_method
  if (m && METHOD_LABEL[m]) return METHOD_LABEL[m]
  if (d.kesher_transaction_id) return 'אשראי' // online via Kesher/Nedarim = credit card
  return null
}

// Where a donation came in FROM: Stripe (foreign card), Kesher / Nedarim (online
// via the site), or manual (entered by a manager). Stripe donations also carry a
// transaction id, so check the Stripe marker first, then online vs manual.
function donationSource(
  d: { custom_data?: Record<string, string> | null; kesher_transaction_id?: string | null },
  provider: string,
): { label: string; cls: string } {
  if (d.custom_data?.payment_method === 'stripe') return { label: 'סטרייפ', cls: 'bg-indigo-50 text-indigo-700' }
  if (!d.kesher_transaction_id) return { label: 'ידני', cls: 'bg-blue-50 text-blue-700' }
  if (d.kesher_transaction_id.startsWith('jf:')) return { label: 'ג׳אפה', cls: 'bg-green-50 text-green-700' }
  if (d.kesher_transaction_id.startsWith('cc:')) return { label: 'קארדקום', cls: 'bg-green-50 text-green-700' }
  return provider === 'nedarim'
    ? { label: 'נדרים', cls: 'bg-green-50 text-green-700' }
    : { label: 'קשר', cls: 'bg-green-50 text-green-700' }
}

interface GroupOption { id: string; name: string }
interface PlanOption { amount: number; label: string | null }

interface Campaign {
  id: string
  title: string
  slug: string
  raised_amount: number
  goal_amount: number
  org_id: string
}

export default function DonorsClient({ campaign, donations: initial, groups, plans, paymentProvider = 'kesher', openAdd = false }: { openAdd?: boolean; campaign: Campaign; donations: Donation[]; groups: GroupOption[]; plans: PlanOption[]; paymentProvider?: string }) {
  const router = useRouter()
  const [donations, setDonations] = useState(initial)
  const [search, setSearch] = useState('')
  const [groupFilter, setGroupFilter] = useState('')   // '' = all groups
  const [sortBy, setSortBy] = useState<'recent' | 'name_asc' | 'name_desc' | 'amount_desc' | 'amount_asc' | 'source'>('recent')
  const [sourceFilter, setSourceFilter] = useState('')   // '' = all sources
  const [minAmount, setMinAmount] = useState('')         // ₪ filter (from)
  const [maxAmount, setMaxAmount] = useState('')         // ₪ filter (to)
  const [editId, setEditId] = useState<string | null>(null)
  const [editForm, setEditForm] = useState<Partial<Donation>>({})
  const [expanded, setExpanded] = useState<Set<string>>(new Set())

  function toggleExpand(id: string) {
    setExpanded(prev => {
      const n = new Set(prev)
      if (n.has(id)) n.delete(id); else n.add(id)
      return n
    })
  }
  // custom-form values captured at donation time (quantity, shipping, note…), as label→value
  const customEntries = (d: Donation): [string, string][] =>
    Object.entries(d.custom_data && typeof d.custom_data === 'object' ? d.custom_data : {})
      .map(([k, v]) => [k, String(v ?? '')] as [string, string])
      .filter(([, v]) => v.trim() !== '')
  function copyText(text: string) { navigator.clipboard?.writeText(text).catch(() => {}) }
  const [showAdd, setShowAdd] = useState(openAdd)
  const [addForm, setAddForm] = useState({ amount: '', currency: 'ils', donor_name: '', donor_phone: '', donor_email: '', dedication: '', group_id: '', payment_type: 'one_time', installments: '', payment_method: 'credit', manager_note: '', anonymous: false })
  const [saving, setSaving] = useState(false)
  const [addError, setAddError] = useState('')

  const [fixingTotals, setFixingTotals] = useState(false)
  const [totalsFixed, setTotalsFixed] = useState(false)

  // Bulk selection
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [bulkGroupId, setBulkGroupId] = useState('')
  const [bulkBusy, setBulkBusy] = useState(false)

  // Phone screens: a list with a details sheet instead of the wide table
  const [sheetId, setSheetId] = useState<string | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [selecting, setSelecting] = useState(false)
  const [limit, setLimit] = useState(50)
  const current = donations.find(d => d.id === sheetId)
  const closeSheet = () => { setSheetOpen(false); setEditId(null) }

  // Excel import
  const [showImport, setShowImport] = useState(false)
  const [importRows, setImportRows] = useState<ImportRow[]>([])
  const [importGroupId, setImportGroupId] = useState('')
  const [importFileName, setImportFileName] = useState('')
  const [importing, setImporting] = useState(false)
  const [importError, setImportError] = useState('')
  const importRef = useRef<HTMLInputElement>(null)

  const supabase = createClient()
  const groupName = (id: string | null) => groups.find(g => g.id === id)?.name || null

  // Distinct sources actually present in this campaign's donations (so the manager
  // sees only the sources that exist, e.g. only "ידני" + "קשר").
  const sourcesPresent = [...new Set(donations.map(d => donationSource(d, paymentProvider).label))].sort((a, b) => a.localeCompare(b, 'he'))

  const minA = Number(minAmount) || 0
  const maxA = Number(maxAmount) || 0
  const filtered = donations.filter(d =>
    (!groupFilter || (groupFilter === '__none__' ? !d.group_id : d.group_id === groupFilter)) &&
    (!sourceFilter || donationSource(d, paymentProvider).label === sourceFilter) &&
    (!minA || (d.amount || 0) >= minA) &&
    (!maxA || (d.amount || 0) <= maxA) &&
    (!search ||
      d.donor_name?.includes(search) ||
      d.donor_phone?.includes(search) ||
      d.donor_email?.includes(search) ||
      String(d.amount).includes(search))
  )

  const sorted = [...filtered].sort((a, b) => {
    switch (sortBy) {
      case 'name_asc': return (a.donor_name || '').localeCompare(b.donor_name || '', 'he')
      case 'name_desc': return (b.donor_name || '').localeCompare(a.donor_name || '', 'he')
      case 'amount_desc': return (b.amount || 0) - (a.amount || 0)
      case 'amount_asc': return (a.amount || 0) - (b.amount || 0)
      case 'source': {
        // group by source (Kesher / Nedarim / Stripe / Manual), then newest first within each
        const s = donationSource(a, paymentProvider).label.localeCompare(donationSource(b, paymentProvider).label, 'he')
        return s !== 0 ? s : new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      }
      default: return new Date(b.created_at).getTime() - new Date(a.created_at).getTime() // recent
    }
  })

  // Only completed donations count toward totals — pending/failed/refunded rows
  // are shown in the list but never added to the money figures.
  const completedRows = donations.filter(d => d.payment_status === 'completed')
  const total = completedRows.reduce((s, d) => s + (d.amount || 0), 0)
  // Online = paid through the site (Kesher / Nedarim transaction id, or Stripe); manual = entered by hand
  const isOnline = (d: Donation) => !!d.kesher_transaction_id || (d.custom_data as Record<string, string> | null)?.payment_method === 'stripe'
  const onlineTotal = completedRows.reduce((s, d) => s + (isOnline(d) ? (d.amount || 0) : 0), 0)
  const manualTotal = total - onlineTotal

  // Does the campaign's stored raised_amount drift from the real donations sum?
  const realRaised = total
  const totalsMismatch = !totalsFixed && Math.round(realRaised) !== Math.round(campaign.raised_amount || 0)

  // ── Export all donors to an Excel file ──
  const safeTitle = (campaign.title || 'קמפיין').replace(/[\\/:*?"<>|]/g, '_')
  const [exportDialog, setExportDialog] = useState<null | 'donors' | 'fundraisers'>(null)
  const [exportName, setExportName] = useState('')
  const openExport = (type: 'donors' | 'fundraisers') => {
    setExportName(type === 'donors' ? `תורמים - ${safeTitle}` : `מגייסים - ${safeTitle}`)
    setExportDialog(type)
  }
  function confirmExport() {
    const type = exportDialog
    const name = (exportName.trim() || (type === 'donors' ? `תורמים - ${safeTitle}` : `מגייסים - ${safeTitle}`)).replace(/[\\/:*?"<>|]/g, '_')
    setExportDialog(null)
    if (type === 'donors') exportExcel(name)
    else if (type === 'fundraisers') exportFundraisers(name)
  }
  // A human-readable line describing the active amount filter (for the sheet subtitle).
  const amountFilterLabel = () => {
    if (minA && maxA) return ` · סכום ₪${minA.toLocaleString()}–₪${maxA.toLocaleString()}`
    if (minA) return ` · מעל ₪${minA.toLocaleString()}`
    if (maxA) return ` · עד ₪${maxA.toLocaleString()}`
    return ''
  }

  async function exportExcel(fname: string) {
    const { exportStyledXlsx } = await import('@/lib/xlsx-export')
    const totalShown = sorted.reduce((s, d) => s + (d.amount || 0), 0)
    exportStyledXlsx<Donation>({
      filename: fname,
      sheetName: 'תורמים',
      title: `תורמים · ${campaign.title || ''}`,
      subtitle: `${sorted.length.toLocaleString()} תורמים · סה״כ ₪${Math.round(totalShown).toLocaleString()}${amountFilterLabel()} · הופק ${new Date().toLocaleDateString('he-IL', { timeZone: 'Asia/Jerusalem' })}`,
      columns: [
        { header: 'שם', get: d => d.donor_name || '' },
        { header: 'טלפון', get: d => d.donor_phone || '', align: 'left' },
        { header: 'אימייל', get: d => d.donor_email || '', align: 'left' },
        { header: 'סכום', get: d => d.amount || 0, money: true },
        { header: 'סוג', get: d => d.payment_type === 'hok' ? 'הוראת קבע' : 'חד״פ' },
        { header: 'תשלומים', get: d => d.payment_type === 'hok' ? (d.installments ?? '') : '' },
        { header: 'חודשי', get: d => d.payment_type === 'hok' && d.monthly_amount ? d.monthly_amount : '', money: true },
        { header: 'קבוצה', get: d => groupName(d.group_id) },
        { header: 'הקדשה', get: d => d.dedication || '' },
        { header: 'אמצעי', get: d => donationMethod(d) || '' },
        { header: 'מקור', get: d => donationSource(d, paymentProvider).label },
        { header: 'סטטוס', get: d => d.payment_status === 'completed' ? 'הושלם' : ({ pending: 'ממתין לתשלום', failed: 'נכשל', archived: 'בארכיון' } as Record<string, string>)[d.payment_status] || d.payment_status },
        { header: 'קבלה', get: d => receiptOf(d) || '', align: 'left', width: 30 },
        { header: 'תאריך', get: d => new Date(d.created_at).toLocaleDateString('he-IL', { timeZone: 'Asia/Jerusalem' }) },
      ],
      rows: sorted,
    })
  }

  // Fundraiser (group) rollup — total raised + donor count per group, honoring the
  // same amount filter as a MINIMUM on each fundraiser's total.
  async function exportFundraisers(fname: string) {
    const { exportStyledXlsx } = await import('@/lib/xlsx-export')
    const agg = new Map<string, { name: string; count: number; total: number; hok: number }>()
    for (const d of donations) {
      if (d.payment_status !== 'completed') continue
      const key = d.group_id || '__none__'
      const name = d.group_id ? (groupName(d.group_id) || '—') : 'ללא קבוצה'
      const e = agg.get(key) || { name, count: 0, total: 0, hok: 0 }
      e.count++; e.total += (d.amount || 0); if (d.payment_type === 'hok') e.hok++
      agg.set(key, e)
    }
    let list = [...agg.values()].sort((a, b) => b.total - a.total)
    if (minA) list = list.filter(g => g.total >= minA)
    if (maxA) list = list.filter(g => g.total <= maxA)
    const grand = list.reduce((s, g) => s + g.total, 0)
    exportStyledXlsx<{ name: string; count: number; total: number; hok: number }>({
      filename: fname,
      sheetName: 'מגייסים',
      title: `מגייסים · ${campaign.title || ''}`,
      subtitle: `${list.length.toLocaleString()} מגייסים · סה״כ ₪${Math.round(grand).toLocaleString()}${amountFilterLabel()} · הופק ${new Date().toLocaleDateString('he-IL', { timeZone: 'Asia/Jerusalem' })}`,
      columns: [
        { header: 'מגייס / קבוצה', get: g => g.name, width: 28 },
        { header: 'מס׳ תורמים', get: g => g.count, align: 'center' },
        { header: 'סה״כ גויס', get: g => Math.round(g.total), money: true },
        { header: 'מתוכם הו״ק', get: g => g.hok, align: 'center' },
      ],
      rows: list,
    })
  }

  async function fixTotals() {
    setFixingTotals(true)
    const allGroups = donations.map(d => d.group_id).filter(Boolean) as string[]
    await syncTotals(donations, allGroups)
    setFixingTotals(false)
    setTotalsFixed(true)
    router.refresh()
  }

  // ── עריכה ──
  function startEdit(d: Donation) {
    setEditId(d.id)
    const isHok = d.payment_type === 'hok'
    setEditForm({
      donor_name: d.donor_name || '', donor_phone: d.donor_phone || '', donor_email: d.donor_email || '',
      dedication: d.dedication || '', group_id: d.group_id,
      payment_type: isHok ? 'hok' : 'one_time',
      installments: d.installments ?? null,
      // the amount field holds the MONTHLY amount when it's a הו"ק, else the full amount
      amount: isHok ? (d.monthly_amount ?? d.amount) : d.amount,
      custom_data: { ...(d.custom_data || {}), payment_method: d.custom_data?.payment_method || (d.kesher_transaction_id ? 'credit' : 'transfer') },
    })
  }

  async function saveEdit() {
    if (!editId) return
    setSaving(true)
    const original = donations.find(d => d.id === editId)
    const newGroupId = editForm.group_id || null
    // For a הו"ק the edited amount is the MONTHLY amount; store the full total.
    const isHok = editForm.payment_type === 'hok'
    const months = isHok ? (Number(editForm.installments) || 0) : 0
    const inputAmount = Number(editForm.amount) || 0
    const newAmount = isHok && months > 0 ? inputAmount * months : inputAmount
    const newType = isHok ? 'hok' : 'one_time'
    const newInstallments = isHok && months > 0 ? months : null
    const newMonthly = isHok ? inputAmount : null
    const { error } = await supabase.from('donations').update({
      donor_name: editForm.donor_name || null,
      donor_phone: editForm.donor_phone || null,
      donor_email: editForm.donor_email || null,
      dedication: editForm.dedication || null,
      amount: newAmount,
      group_id: newGroupId,
      payment_type: newType,
      installments: newInstallments,
      monthly_amount: newMonthly,
      custom_data: { ...(original?.custom_data || {}), ...(editForm.custom_data || {}), payment_method: editForm.custom_data?.payment_method || 'credit' },
    }).eq('id', editId)
    if (!error) {
      const next = donations.map(d => d.id === editId ? { ...d, ...editForm, amount: newAmount, group_id: newGroupId, payment_type: newType, installments: newInstallments, monthly_amount: newMonthly } : d)
      setDonations(next)
      const affected = [original?.group_id, newGroupId].filter(Boolean) as string[]
      await syncTotals(next, affected)
      setEditId(null)
    }
    setSaving(false)
  }

  // Quick inline toggle: hide the donor's name on the PUBLIC page (shows "אנונימי")
  // while the manager keeps seeing the real name here.
  const isAnon = (d: Donation) => d.custom_data?.anonymous === 'true'
  async function toggleAnonymous(d: Donation) {
    const next = !isAnon(d)
    const cd = { ...(d.custom_data || {}), anonymous: next ? 'true' : '' }
    setDonations(ds => ds.map(x => x.id === d.id ? { ...x, custom_data: cd } : x))
    await supabase.from('donations').update({ custom_data: cd }).eq('id', d.id)
    fetch('/api/revalidate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ slug: campaign.slug }) }).catch(() => {})
  }

  // ── חישוב סכום אמיתי (לא צובר טעויות) ──
  // raised_amount = סכום כל התרומות שהושלמו. כך מחיקה/עריכה אף פעם לא יוצרות מינוס.
  // The total is recomputed on the server from ALL donation rows (paged), not
  // from this list — which may hold only the first 1000 rows of a big campaign.
  // The server also refreshes the public page's cache. (Callers still pass the
  // local list and group ids; they are no longer needed.)
  async function syncTotals(...args: [Donation[], Iterable<string>]) {
    void args
    await fetch(`/api/campaigns/${campaign.id}/recompute`, { method: 'POST' }).catch(() => {})
  }

  // ── מחיקה ──
  async function deleteDonation(id: string, groupId: string | null) {
    if (!confirm('להעביר את התרומה לארכיון? היא תוסר מהרשימה ומהסכום, ולא תימחק.')) return
    // Archive, never delete: the row stays in the database with status 'archived'.
    // .select() returns the rows actually changed — 0 rows means RLS blocked it.
    const { data, error } = await supabase.from('donations').update({ payment_status: 'archived' }).eq('id', id).select('id')
    if (error) { alert('הפעולה נכשלה: ' + error.message); return }
    if (!data || data.length === 0) { alert('הפעולה לא בוצעה (אין הרשאה).'); return }
    const next = donations.filter(d => d.id !== id)
    setDonations(next)
    await syncTotals(next, groupId ? [groupId] : [])
    setSelected(s => { const n = new Set(s); n.delete(id); return n })
  }

  // Refund a Kesher credit-card donation (real CreditTransaction via API), then
  // mark it refunded so it drops out of the total.
  async function refundDonation(id: string, groupId: string | null, maxAmount: number) {
    const input = window.prompt(
      `זיכוי (החזר כספי) לתורם דרך קשר.\nהכסף יוחזר לכרטיס.\n\nסכום ההחזר (₪) — ברירת מחדל: החזר מלא (₪${maxAmount}).\nלהחזר חלקי הזינו סכום קטן יותר:`,
      String(maxAmount)
    )
    if (input == null) return
    const amount = Math.min(Math.max(0, Number(input) || 0), maxAmount)
    if (!(amount > 0)) { alert('סכום לא תקין'); return }
    const res = await fetch(`/api/campaigns/${campaign.id}/refund`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ donationId: id, amount }),
    })
    const d = await res.json().catch(() => ({}))
    if (!res.ok) { alert(d.error || 'הזיכוי נכשל'); return }
    const next = donations.map(x => x.id === id
      ? (d.fully ? { ...x, payment_status: 'refunded' } : { ...x, amount: d.newAmount, custom_data: { ...(x.custom_data || {}), refunded_amount: String(d.totalRefunded) } })
      : x)
    setDonations(next)
    await syncTotals(next, groupId ? [groupId] : [])
    alert(d.fully ? 'הזיכוי המלא בוצע בהצלחה.' : `הזיכוי החלקי (₪${d.refundAmount}) בוצע. נותר ₪${d.newAmount}.`)
  }

  // ── בחירה מרובה ──
  function toggleSelect(id: string) {
    setSelected(s => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n })
  }
  function clearSelection() { setSelected(new Set()) }

  async function bulkDelete() {
    const ids = [...selected]
    if (ids.length === 0) return
    if (!confirm(`להעביר ${ids.length} תרומות לארכיון? הן יוסרו מהרשימה ומהסכום, ולא יימחקו.`)) return
    setBulkBusy(true)
    const rows = donations.filter(d => selected.has(d.id))
    const { data, error } = await supabase.from('donations').update({ payment_status: 'archived' }).in('id', ids).select('id')
    if (error) { alert('הפעולה נכשלה: ' + error.message); setBulkBusy(false); return }
    if (!data || data.length === 0) { alert('הפעולה לא בוצעה (אין הרשאה).'); setBulkBusy(false); return }
    const deletedIds = new Set(data.map(r => r.id))
    const affected = rows.filter(r => deletedIds.has(r.id)).map(r => r.group_id).filter(Boolean) as string[]
    const next = donations.filter(d => !deletedIds.has(d.id))
    setDonations(next)
    await syncTotals(next, affected)
    clearSelection()
    setBulkBusy(false)
    router.refresh()
  }

  async function bulkAssignGroup() {
    const ids = [...selected]
    if (ids.length === 0) return
    const newGroupId = bulkGroupId || null
    setBulkBusy(true)
    const rows = donations.filter(d => selected.has(d.id))
    const { error } = await supabase.from('donations').update({ group_id: newGroupId }).in('id', ids)
    if (error) { alert('השיוך נכשל: ' + error.message); setBulkBusy(false); return }
    const affected = new Set<string>()
    for (const r of rows) { if (r.group_id) affected.add(r.group_id) }
    if (newGroupId) affected.add(newGroupId)
    const next = donations.map(d => selected.has(d.id) ? { ...d, group_id: newGroupId } : d)
    setDonations(next)
    await syncTotals(next, affected)
    clearSelection()
    setBulkGroupId('')
    setBulkBusy(false)
    router.refresh()
  }

  // ── הוספה ידנית ──
  async function addDonation() {
    const inputAmount = Number(addForm.amount)
    if (!inputAmount) { setAddError('יש להזין סכום'); return }
    setSaving(true)
    setAddError('')
    // For a הו"ק the entered amount is the MONTHLY amount; we store the full total.
    const isHok = addForm.payment_type === 'hok'
    const months = isHok ? (Number(addForm.installments) || 0) : 0
    const enteredTotal = isHok && months > 0 ? inputAmount * months : inputAmount
    // A donation entered in a foreign currency is stored in ₪ (for totals) with the
    // original currency + amount kept in custom_data — exactly like Stripe donations.
    const cur = (addForm.currency || 'ils').toLowerCase()
    let rate = 1
    if (cur !== 'ils') {
      try {
        const j = await fetch(`/api/fx?currency=${cur}&fallback=3.7`).then(r => r.json())
        rate = Number(j?.rate) > 0 ? Number(j.rate) : 3.7
      } catch { rate = 3.7 }
    }
    const round2 = (n: number) => Math.round(n * 100) / 100
    const amount = cur === 'ils' ? enteredTotal : round2(enteredTotal * rate)
    const monthlyIls = isHok ? (cur === 'ils' ? inputAmount : round2(inputAmount * rate)) : null
    const foreignCd = cur !== 'ils' ? { stripe_currency: cur, stripe_amount: enteredTotal } : {}
    const { data, error } = await supabase.from('donations').insert({
      campaign_id: campaign.id,
      org_id: campaign.org_id, // ← היה undefined (הבאג): org_id הוא NOT NULL
      amount,
      currency: 'ILS',
      donor_name: addForm.donor_name || null,
      donor_phone: addForm.donor_phone || null,
      donor_email: addForm.donor_email || null,
      dedication: addForm.dedication || null,
      group_id: addForm.group_id || null,
      payment_status: 'completed',
      payment_type: isHok ? 'hok' : 'one_time',
      installments: isHok && months > 0 ? months : null,
      monthly_amount: monthlyIls,
      custom_data: { payment_method: addForm.payment_method, ...foreignCd, ...(addForm.anonymous ? { anonymous: 'true' } : {}), ...(addForm.manager_note.trim() ? { manager_note: addForm.manager_note.trim() } : {}) },
    }).select().single()
    if (error || !data) {
      setAddError(error?.message || 'הוספת התרומה נכשלה')
      setSaving(false)
      return
    }
    const next = [data, ...donations]
    setDonations(next)
    await syncTotals(next, addForm.group_id ? [addForm.group_id] : [])
    setAddForm({ amount: '', currency: 'ils', donor_name: '', donor_phone: '', donor_email: '', dedication: '', group_id: '', payment_type: 'one_time', installments: '', payment_method: 'credit', manager_note: '', anonymous: false })
    setShowAdd(false)
    setSaving(false)
    router.refresh()
  }

  // ── ייבוא מאקסל ──
  async function parseImportFile(file: File) {
    setImportError('')
    setImportFileName(file.name)
    try {
      const XLSX = await import('xlsx')
      const buf = await file.arrayBuffer()
      const wb = XLSX.read(buf, { type: 'array' })
      const sheet = wb.Sheets[wb.SheetNames[0]]
      const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' })
      const rows: ImportRow[] = raw.map(r => {
        const amount = Number(pickCol(r, ['סכום', 'amount', 'sum', 'תרומה', 'שקל']).replace(/[^\d.]/g, ''))
        // Combine separate first/last-name columns when present; otherwise a single name column
        const firstName = pickCol(r, ['שם פרטי', 'פרטי', 'first'])
        const lastName = pickCol(r, ['שם משפחה', 'משפחה', 'last'])
        const fullName = [firstName, lastName].filter(Boolean).join(' ').trim()
        return {
          amount: amount || 0,
          donor_name: fullName || pickCol(r, ['שם', 'name', 'תורם', 'donor']) || null,
          donor_phone: pickCol(r, ['טלפון', 'נייד', 'פלא', 'phone', 'tel', 'mobile']) || null,
          donor_email: pickCol(r, ['אימייל', 'מייל', 'דוא', 'email', 'mail']) || null,
          dedication: pickCol(r, ['הקדשה', 'dedication', 'לעילוי', 'הערה', 'note']) || null,
          valid: !!amount && amount > 0,
        }
      })
      if (rows.length === 0) { setImportError('הקובץ ריק או לא נקרא'); return }
      setImportRows(rows)
    } catch (e) {
      setImportError('קריאת הקובץ נכשלה. ודא שזה קובץ Excel/CSV תקין.')
      console.error(e)
    }
  }

  async function runImport() {
    const valid = importRows.filter(r => r.valid)
    if (valid.length === 0) { setImportError('אין שורות תקינות לייבוא (חסר סכום)'); return }
    setImporting(true)
    setImportError('')
    const groupId = importGroupId || null
    const payload = valid.map(r => ({
      campaign_id: campaign.id,
      org_id: campaign.org_id,
      amount: r.amount,
      donor_name: r.donor_name,
      donor_phone: r.donor_phone,
      donor_email: r.donor_email,
      dedication: r.dedication,
      group_id: groupId,
      payment_status: 'completed',
    }))
    const { data, error } = await supabase.from('donations').insert(payload).select()
    if (error || !data) {
      setImportError(error?.message || 'הייבוא נכשל')
      setImporting(false)
      return
    }
    const next = [...data, ...donations]
    setDonations(next)
    await syncTotals(next, groupId ? [groupId] : [])
    setImportRows([])
    setImportFileName('')
    setImportGroupId('')
    setShowImport(false)
    setImporting(false)
    router.refresh()
  }

  return (
    <div className="space-y-4 md:space-y-6" dir="rtl">
      {/* Export filename dialog */}
      {exportDialog && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onMouseDown={() => setExportDialog(null)}>
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-5 space-y-4" onMouseDown={e => e.stopPropagation()}>
            <h3 className="font-bold text-gray-900 flex items-center gap-2"><Download className="w-4 h-4 text-blue-600" /> {exportDialog === 'donors' ? 'ייצוא תורמים' : 'ייצוא מגייסים'}</h3>
            <div className="space-y-1">
              <Label>שם הקובץ</Label>
              <div className="flex items-center gap-2">
                <Input value={exportName} onChange={e => setExportName(e.target.value)} autoFocus
                  onKeyDown={e => { if (e.key === 'Enter') confirmExport() }} className="flex-1" />
                <span className="text-sm text-gray-400 shrink-0">.xlsx</span>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button onClick={() => setExportDialog(null)} className="text-sm font-semibold text-gray-500 px-4 py-2 hover:text-gray-700">ביטול</button>
              <Button onClick={confirmExport} className="gap-2"><Download className="w-4 h-4" /> ייצא</Button>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">תורמים</h1>
          <p className="max-md:hidden text-sm text-gray-500 mt-0.5">{campaign.title}</p>
        </div>
        <div className="hidden md:flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={() => openExport('donors')} disabled={sorted.length === 0} title="מייצא תורמים לפי הסינון הנוכחי" className="gap-2">
            <Download className="w-4 h-4" />
            ייצוא תורמים
          </Button>
          {groups.length > 0 && (
            <Button variant="outline" onClick={() => openExport('fundraisers')} title="ייצוא סיכום מגייסים (קבוצות) — מסונן לפי סכום" className="gap-2">
              <Download className="w-4 h-4" />
              ייצוא מגייסים
            </Button>
          )}
          <Button variant="outline" onClick={() => { setShowImport(true); setShowAdd(false) }} className="gap-2">
            <FileSpreadsheet className="w-4 h-4" />
            ייבוא מאקסל
          </Button>
          <Button onClick={() => { setShowAdd(true); setShowImport(false) }} className="gap-2">
            <Plus className="w-4 h-4" />
            הוסף תרומה ידנית
          </Button>
        </div>
      </div>

      <div className="flex gap-2 md:hidden">
        <button type="button" onClick={() => { setShowAdd(true); setShowImport(false) }} className="kf-btn flex-1"><Plus className="w-4 h-4" />תרומה ידנית</button>
        <button type="button" onClick={() => setMenuOpen(true)} aria-label="פעולות נוספות" className="kf-btn-soft w-11 p-0!"><Ellipsis className="w-5 h-5" /></button>
      </div>
      <Sheet open={menuOpen} onClose={() => setMenuOpen(false)} title="פעולות">
        <div className="kf-card divide-y divide-[#ECEEF4] overflow-hidden">
          <button type="button" className="kf-row" onClick={() => { setMenuOpen(false); setSelecting(true) }}><ListChecks />בחירת כמה תרומות</button>
          <button type="button" className="kf-row disabled:opacity-40" disabled={sorted.length === 0} onClick={() => { setMenuOpen(false); openExport('donors') }}><Download />ייצוא תורמים לאקסל</button>
          {groups.length > 0 && <button type="button" className="kf-row" onClick={() => { setMenuOpen(false); openExport('fundraisers') }}><Download />ייצוא מגייסים לאקסל</button>}
          <button type="button" className="kf-row" onClick={() => { setMenuOpen(false); setShowImport(true); setShowAdd(false) }}><FileSpreadsheet />ייבוא מאקסל</button>
        </div>
      </Sheet>

      {/* Totals mismatch warning + one-click fix */}
      {totalsMismatch && (
        <div className="flex flex-wrap items-center gap-3 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
          <span className="text-sm text-amber-800">
            הסכום המוצג בקמפיין (₪{Math.round(campaign.raised_amount || 0).toLocaleString()}) אינו תואם לסכום התרומות בפועל (₪{Math.round(realRaised).toLocaleString()}).
          </span>
          <button onClick={fixTotals} disabled={fixingTotals}
            className="mr-auto px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-sm font-semibold">
            {fixingTotals ? 'מתקן...' : 'תקן סכום'}
          </button>
        </div>
      )}

      {/* Stats */}
      <dl className="kf-card grid grid-cols-3 gap-2 p-4 text-[13px] text-gray-500 md:hidden">
        <div className="min-w-0"><dt>{donations.length.toLocaleString()} תורמים</dt><dd className="whitespace-nowrap text-[clamp(14px,4.5vw,17px)] font-extrabold text-gray-900">₪{total.toLocaleString()}</dd></div>
        <div className="min-w-0"><dt>באתר</dt><dd className="whitespace-nowrap text-[clamp(14px,4.5vw,17px)] font-bold text-gray-900">₪{onlineTotal.toLocaleString()}</dd></div>
        <div className="min-w-0"><dt>ידני</dt><dd className="whitespace-nowrap text-[clamp(14px,4.5vw,17px)] font-bold text-gray-900">₪{manualTotal.toLocaleString()}</dd></div>
      </dl>
      <div className="hidden md:grid grid-cols-4 gap-4">
        {[
          { label: 'סה"כ גויס', val: `₪${total.toLocaleString()}`, accent: 'text-gray-900' },
          { label: 'נכנס באתר', val: `₪${onlineTotal.toLocaleString()}`, accent: 'text-green-600' },
          { label: 'נכנס ידני', val: `₪${manualTotal.toLocaleString()}`, accent: 'text-blue-600' },
          { label: 'תרומות שהושלמו', val: completedRows.length, accent: 'text-gray-900' },
        ].map(s => (
          <div key={s.label} className="bg-white rounded-xl p-4 border border-gray-100 shadow-sm text-center">
            <div className={`text-2xl font-black ${s.accent}`}>{s.val}</div>
            <div className="text-xs text-gray-500 mt-1">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Search + group filter + sort */}
      <div className="flex gap-2 flex-wrap">
        <div className="relative flex-1 min-w-[12rem]">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <Input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="חיפוש לפי שם, טלפון, אימייל..."
            className="pr-9"
          />
        </div>
        <button type="button" onClick={() => setFiltersOpen(o => !o)} aria-expanded={filtersOpen} aria-label="סינון ומיון"
          className={cn('kf-btn-soft relative w-11 p-0! md:hidden!', filtersOpen && 'bg-[#14204A]! text-white!')}>
          <SlidersHorizontal className="w-4 h-4" />
          {(groupFilter || sourceFilter || minA || maxA || sortBy !== 'recent') ? <span className="absolute top-0 left-0 h-3 w-3 rounded-full bg-[#F15E4D] ring-2 ring-white" /> : null}
        </button>
        <div className={cn('md:contents', filtersOpen ? 'flex w-full flex-wrap gap-2 *:grow *:basis-[45%]' : 'hidden')}>
        {groups.length > 0 && (
          <select
            value={groupFilter}
            onChange={e => setGroupFilter(e.target.value)}
            aria-label="סינון לפי קבוצה"
            className="shrink-0 h-10 border border-gray-200 rounded-md px-3 text-sm bg-white outline-none cursor-pointer focus:ring-2 focus:ring-blue-400"
          >
            <option value="">כל הקבוצות</option>
            <option value="__none__">ללא קבוצה</option>
            {groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        )}
        <select
          value={sortBy}
          onChange={e => { const v = e.target.value as typeof sortBy; setSortBy(v); if (v !== 'source') setSourceFilter('') }}
          aria-label="מיון תורמים"
          className="shrink-0 h-10 border border-gray-200 rounded-md px-3 text-sm bg-white outline-none cursor-pointer focus:ring-2 focus:ring-blue-400"
        >
          <option value="recent">לפי זמן (אחרונים)</option>
          <option value="name_asc">שם: א → ת</option>
          <option value="name_desc">שם: ת → א</option>
          <option value="amount_desc">סכום: גבוה → נמוך</option>
          <option value="amount_asc">סכום: נמוך → גבוה</option>
          <option value="source">לפי מקור התרומה</option>
        </select>
        {sortBy === 'source' && (
          <select
            value={sourceFilter}
            onChange={e => setSourceFilter(e.target.value)}
            aria-label="סינון לפי מקור"
            className="shrink-0 h-10 border border-gray-200 rounded-md px-3 text-sm bg-white outline-none cursor-pointer focus:ring-2 focus:ring-blue-400"
          >
            <option value="">כל המקורות</option>
            {sourcesPresent.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        )}
        {/* amount range — filters the list and both exports */}
        <div className="flex items-center gap-1 shrink-0 h-10 border border-gray-200 rounded-md px-2 bg-white">
          <span className="text-xs text-gray-400">₪</span>
          <input value={minAmount} onChange={e => setMinAmount(e.target.value.replace(/[^\d]/g, ''))} inputMode="numeric" placeholder="מ-" aria-label="סכום מ-" className="w-16 text-sm outline-none text-center" dir="ltr" />
          <span className="text-gray-300">–</span>
          <input value={maxAmount} onChange={e => setMaxAmount(e.target.value.replace(/[^\d]/g, ''))} inputMode="numeric" placeholder="עד" aria-label="סכום עד" className="w-16 text-sm outline-none text-center" dir="ltr" />
          {(minAmount || maxAmount) && (
            <button onClick={() => { setMinAmount(''); setMaxAmount('') }} aria-label="נקה סינון סכום" className="kf-tap text-gray-400 hover:text-gray-600"><X className="w-3.5 h-3.5" /></button>
          )}
        </div>
        </div>
      </div>

      {/* Add form */}
      {showAdd && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-blue-900">הוספת תרומה ידנית</h3>
            <button onClick={() => setShowAdd(false)}><X className="w-4 h-4 text-blue-400" /></button>
          </div>

          {plans.length > 0 && (
            <div className="space-y-1.5">
              <Label className="text-xs">מסלולי תרומה</Label>
              <div className="flex flex-wrap gap-2">
                {plans.map((p, i) => {
                  const active = addForm.amount === String(p.amount)
                  return (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setAddForm(f => ({ ...f, amount: String(p.amount) }))}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${active ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-blue-700 border-blue-200 hover:border-blue-400'}`}
                    >
                      ₪{p.amount.toLocaleString()}{p.label ? ` · ${p.label}` : ''}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              {(() => {
                const sym = addForm.currency === 'ils' ? '₪' : (CUR_SYM[addForm.currency] || '')
                return (
                <>
                  <Label className="text-xs">{addForm.payment_type === 'hok' ? `סכום חודשי (${sym}) *` : `סכום (${sym}) *`}</Label>
                  <div className="flex gap-2">
                    <Input type="number" value={addForm.amount} onChange={e => setAddForm(f => ({ ...f, amount: e.target.value }))} placeholder="180" className="flex-1" />
                    <select value={addForm.currency} onChange={e => setAddForm(f => ({ ...f, currency: e.target.value }))}
                      className="w-24 h-9 border border-gray-200 rounded-md px-2 text-sm bg-white outline-none focus:ring-2 focus:ring-blue-400" dir="ltr">
                      <option value="ils">₪ ILS</option>
                      <option value="usd">$ USD</option>
                      <option value="eur">€ EUR</option>
                      <option value="gbp">£ GBP</option>
                    </select>
                  </div>
                  {addForm.payment_type === 'hok' && Number(addForm.amount) > 0 && Number(addForm.installments) > 0 && (
                    <p className="text-[11px] text-gray-400">סה״כ {sym}{(Number(addForm.amount) * Number(addForm.installments)).toLocaleString()}</p>
                  )}
                  {addForm.currency !== 'ils' && (
                    <p className="text-[11px] text-gray-400">יישמר בשקלים לפי השער היומי, עם הסכום המקורי ב-{sym}.</p>
                  )}
                </>
                )
              })()}
            </div>
            <div className="space-y-1">
              <Label className="text-xs">סוג תרומה</Label>
              <div className="flex gap-2">
                <select
                  value={addForm.payment_type}
                  onChange={e => setAddForm(f => ({ ...f, payment_type: e.target.value }))}
                  className="flex-1 h-9 border border-gray-200 rounded-md px-2 text-sm bg-white outline-none focus:ring-2 focus:ring-blue-400"
                >
                  <option value="one_time">חד״פ</option>
                  <option value="hok">הו״ק</option>
                </select>
                {addForm.payment_type === 'hok' && (
                  <Input type="number" min="1" value={addForm.installments} onChange={e => setAddForm(f => ({ ...f, installments: e.target.value }))} placeholder="חודשים" className="w-24" dir="ltr" />
                )}
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">אופן תשלום</Label>
              <select
                value={addForm.payment_method}
                onChange={e => setAddForm(f => ({ ...f, payment_method: e.target.value }))}
                className="w-full h-9 border border-gray-200 rounded-md px-2 text-sm bg-white outline-none focus:ring-2 focus:ring-blue-400"
              >
                {PAYMENT_METHODS.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">שם תורם</Label>
              <Input value={addForm.donor_name} onChange={e => setAddForm(f => ({ ...f, donor_name: e.target.value }))} />
              <label className="flex items-center gap-1.5 pt-1 cursor-pointer text-xs text-gray-600">
                <input type="checkbox" checked={addForm.anonymous} onChange={e => setAddForm(f => ({ ...f, anonymous: e.target.checked }))} className="w-3.5 h-3.5 accent-blue-600" />
                תרומה אנונימית (השם לא יוצג בדף הציבורי)
              </label>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">טלפון</Label>
              <Input value={addForm.donor_phone} onChange={e => setAddForm(f => ({ ...f, donor_phone: e.target.value }))} dir="ltr" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">אימייל</Label>
              <Input type="email" value={addForm.donor_email} onChange={e => setAddForm(f => ({ ...f, donor_email: e.target.value }))} dir="ltr" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">הקדשה</Label>
              <Input value={addForm.dedication} onChange={e => setAddForm(f => ({ ...f, dedication: e.target.value }))} />
            </div>
            <div className="space-y-1 col-span-2">
              <Label className="text-xs">הערה פנימית (לא מתפרסם בחוץ)</Label>
              <Input value={addForm.manager_note} onChange={e => setAddForm(f => ({ ...f, manager_note: e.target.value }))} placeholder="לעיני המנהל בלבד" />
            </div>
            {groups.length > 0 && (
              <div className="space-y-1">
                <Label className="text-xs">שיוך לקבוצה</Label>
                <select
                  value={addForm.group_id}
                  onChange={e => setAddForm(f => ({ ...f, group_id: e.target.value }))}
                  className="w-full h-9 border border-gray-200 rounded-md px-3 text-sm bg-white outline-none focus:ring-2 focus:ring-blue-400"
                >
                  <option value="">ללא קבוצה</option>
                  {groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
                </select>
              </div>
            )}
          </div>
          {addError && (
            <div className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2 text-center">{addError}</div>
          )}
          <Button onClick={addDonation} disabled={saving || !addForm.amount} className="w-full">
            {saving ? 'שומר...' : 'הוסף תרומה'}
          </Button>
        </div>
      )}

      {/* Import from Excel */}
      {showImport && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-emerald-900 flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4" /> ייבוא תורמים מאקסל
            </h3>
            <button onClick={() => { setShowImport(false); setImportRows([]); setImportFileName(''); setImportError('') }}>
              <X className="w-4 h-4 text-emerald-400" />
            </button>
          </div>

          <p className="text-xs text-emerald-700 leading-relaxed">
            העלה קובץ Excel / CSV. השורה הראשונה צריכה להיות כותרות. נזהה אוטומטית את העמודות:
            <strong> סכום</strong> (חובה), שם, טלפון, אימייל, הקדשה.
          </p>

          {/* File picker */}
          <div
            onClick={() => importRef.current?.click()}
            className="cursor-pointer rounded-xl border-2 border-dashed border-emerald-300 bg-white hover:bg-emerald-50/50 transition-colors px-4 py-6 flex flex-col items-center justify-center text-center"
          >
            <Upload className="w-6 h-6 text-emerald-400 mb-2" />
            <p className="text-sm font-medium text-emerald-800">{importFileName || 'גרור קובץ או לחץ לבחירה'}</p>
            <p className="text-[11px] text-emerald-500 mt-0.5">.xlsx · .xls · .csv</p>
            <input ref={importRef} type="file" accept=".xlsx,.xls,.csv" className="hidden"
              onChange={e => { const f = e.target.files?.[0]; if (f) parseImportFile(f); e.target.value = '' }} />
          </div>

          {importError && (
            <div className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2 text-center">{importError}</div>
          )}

          {/* Preview */}
          {importRows.length > 0 && (() => {
            const validRows = importRows.filter(r => r.valid)
            const invalid = importRows.length - validRows.length
            const sum = validRows.reduce((s, r) => s + r.amount, 0)
            return (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="bg-white border border-emerald-200 rounded-full px-2.5 py-1 font-semibold text-emerald-700">{validRows.length} שורות תקינות</span>
                  {invalid > 0 && <span className="bg-amber-50 border border-amber-200 rounded-full px-2.5 py-1 font-semibold text-amber-700">{invalid} ידולגו (חסר סכום)</span>}
                  <span className="bg-white border border-emerald-200 rounded-full px-2.5 py-1 font-semibold text-emerald-700">סה"כ ₪{sum.toLocaleString()}</span>
                </div>

                {groups.length > 0 && (
                  <div className="space-y-1">
                    <Label className="text-xs">שיוך כל הרשימה לקבוצה (אופציונלי)</Label>
                    <select
                      value={importGroupId}
                      onChange={e => setImportGroupId(e.target.value)}
                      className="w-full h-9 border border-gray-200 rounded-md px-3 text-sm bg-white outline-none focus:ring-2 focus:ring-emerald-400"
                    >
                      <option value="">ללא קבוצה</option>
                      {groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
                    </select>
                  </div>
                )}

                <div className="bg-white rounded-lg border border-emerald-100 overflow-x-auto max-h-56 overflow-y-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-emerald-50/70 sticky top-0">
                      <tr>{['שם', 'טלפון', 'אימייל', 'הקדשה', 'סכום'].map(h => (
                        <th key={h} className="text-right px-3 py-2 font-semibold text-emerald-700">{h}</th>
                      ))}</tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                      {importRows.slice(0, 50).map((r, i) => (
                        <tr key={i} className={r.valid ? '' : 'opacity-40'}>
                          <td className="px-3 py-1.5">{r.donor_name || <span className="text-gray-300">—</span>}</td>
                          <td className="px-3 py-1.5" dir="ltr">{r.donor_phone || '—'}</td>
                          <td className="px-3 py-1.5" dir="ltr">{r.donor_email || '—'}</td>
                          <td className="px-3 py-1.5 max-w-[120px] truncate">{r.dedication || '—'}</td>
                          <td className="px-3 py-1.5 font-bold">{r.valid ? `₪${r.amount.toLocaleString()}` : <span className="text-red-400">חסר</span>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {importRows.length > 50 && <p className="text-[11px] text-emerald-600 text-center">מציג 50 שורות ראשונות מתוך {importRows.length}</p>}

                <Button onClick={runImport} disabled={importing || validRows.length === 0} className="w-full bg-emerald-600 hover:bg-emerald-700">
                  {importing ? 'מייבא...' : `ייבא ${validRows.length} תרומות (₪${sum.toLocaleString()})`}
                </Button>
              </div>
            )
          })()}
        </div>
      )}

      {/* Bulk action bar */}
      {selected.size > 0 && (
        <div className="sticky top-2 z-20 max-md:fixed max-md:inset-x-3 max-md:top-auto! max-md:bottom-[calc(var(--kf-tab)+.75rem)] max-md:[&_:is(button,select)]:h-11 flex flex-wrap items-center gap-2 bg-blue-600 text-white rounded-xl px-4 py-2.5 shadow-lg">
          <span className="font-bold text-sm">{selected.size} נבחרו</span>
          <div className="flex-1" />
          {groups.length > 0 && (
            <div className="flex items-center gap-1.5">
              <select
                value={bulkGroupId}
                onChange={e => setBulkGroupId(e.target.value)}
                aria-label="בחר קבוצה לשיוך"
                className="h-8 rounded-lg px-2 text-sm text-gray-800 bg-white outline-none"
              >
                <option value="">ללא קבוצה</option>
                {groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
              <button onClick={bulkAssignGroup} disabled={bulkBusy}
                className="h-8 px-3 rounded-lg bg-white/20 hover:bg-white/30 text-sm font-semibold disabled:opacity-50">
                שייך לקבוצה
              </button>
            </div>
          )}
          <button onClick={bulkDelete} disabled={bulkBusy}
            className="h-8 px-3 rounded-lg bg-red-500 hover:bg-red-600 text-sm font-semibold inline-flex items-center gap-1.5 disabled:opacity-50">
            <Archive className="w-4 h-4" /> לארכיון
          </button>
          <button onClick={clearSelection} disabled={bulkBusy}
            className="h-8 px-3 rounded-lg hover:bg-white/20 text-sm font-medium">
            נקה
          </button>
        </div>
      )}

      {/* Table */}
      {selecting && (
        <div className="flex items-center justify-between md:hidden">
          <span className="text-sm text-gray-500">מסמנים תרומות ברשימה</span>
          <button type="button" className="kf-btn-soft" onClick={() => { setSelecting(false); clearSelection() }}>סיום</button>
        </div>
      )}
      <div className={cn('kf-card overflow-hidden md:hidden', selected.size > 0 && 'mb-28')}>
        {sorted.length === 0 && <p className="py-12 text-center text-gray-500">אין תרומות להצגה</p>}
        <ul className="divide-y divide-[#ECEEF4]">
          {sorted.slice(0, limit).map(d => {
            const f = foreignOf(d)
            return (
              <li key={d.id}>
                <button type="button" aria-pressed={selecting ? selected.has(d.id) : undefined}
                  onClick={() => { if (selecting) toggleSelect(d.id); else { setSheetId(d.id); setSheetOpen(true) } }}
                  className={cn('no-ripple flex min-h-16 w-full items-center gap-3 px-4 py-2.5 text-start active:scale-100! active:bg-[#F0F3FC]', selected.has(d.id) && 'bg-[#F0F3FC]')}>
                  {selecting
                    ? <span className={cn('flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2', selected.has(d.id) ? 'border-[#14204A] bg-[#14204A] text-white' : 'border-[#C3C8D8]')}>{selected.has(d.id) && <Check className="h-4 w-4" />}</span>
                    : <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E8EDFA] font-bold text-[#24397A]">{(d.donor_name || '?').trim()[0] || '?'}</span>}
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 text-[15px] font-semibold"><span className="truncate">{d.donor_name || 'ללא שם'}</span>{isAnon(d) && <EyeOff className="h-3.5 w-3.5 shrink-0 text-gray-400" aria-label="מוסתר בדף הציבורי" />}</span>
                    <span className="block truncate text-[13px] text-gray-500" suppressHydrationWarning>{[timeAgo(d.created_at), groupName(d.group_id) || donationSource(d, paymentProvider).label].join(' · ')}</span>
                  </span>
                  <span className="shrink-0 text-end">
                    <span className="block text-base font-bold tabular-nums" dir="ltr">{f ? `${f.sym}${f.amount.toLocaleString()}` : `₪${(d.amount || 0).toLocaleString()}`}</span>
                    {d.payment_status !== 'completed'
                      ? <span className="text-xs font-semibold text-orange-700">{d.payment_status === 'refunded' ? 'הוחזר' : 'לא הושלם'}</span>
                      : d.payment_type === 'hok' && d.monthly_amount && d.installments ? <span className="text-xs text-gray-500" dir="ltr">₪{Number(d.monthly_amount).toLocaleString()}×{d.installments}</span> : null}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
        {sorted.length > limit && (
          <button type="button" onClick={() => setLimit(l => l + 100)} className="kf-row justify-center border-t border-[#ECEEF4] font-semibold text-[#24397A]">הצגת עוד ({(sorted.length - limit).toLocaleString()})</button>
        )}
      </div>

      <Sheet open={sheetOpen && !!current} onClose={closeSheet} title={current?.donor_name || 'ללא שם'}>
        {current && (editId === current.id ? (
          <form className="space-y-3 [&_label]:block [&_label]:space-y-1 [&_label]:text-[13px] [&_label]:text-gray-500 [&_:is(input,select)]:h-11 [&_:is(input,select)]:w-full [&_:is(input,select)]:rounded-xl [&_:is(input,select)]:border [&_:is(input,select)]:border-gray-200 [&_:is(input,select)]:bg-white [&_:is(input,select)]:px-3 [&_:is(input,select)]:text-gray-900"
            onSubmit={e => { e.preventDefault(); saveEdit() }}>
            <label><span>שם</span><input value={editForm.donor_name || ''} onChange={e => setEditForm(f => ({ ...f, donor_name: e.target.value }))} /></label>
            <label><span>טלפון</span><input type="tel" dir="ltr" value={editForm.donor_phone || ''} onChange={e => setEditForm(f => ({ ...f, donor_phone: e.target.value }))} /></label>
            <div className="grid grid-cols-2 gap-3">
              <label><span>סוג</span><select value={editForm.payment_type === 'hok' ? 'hok' : 'one_time'} onChange={e => setEditForm(f => ({ ...f, payment_type: e.target.value, installments: e.target.value === 'hok' ? (f.installments || 12) : null }))}><option value="one_time">חד״פ</option><option value="hok">הו״ק</option></select></label>
              <label><span>אמצעי תשלום</span><select value={editForm.custom_data?.payment_method || 'credit'} onChange={e => setEditForm(f => ({ ...f, custom_data: { ...(f.custom_data || {}), payment_method: e.target.value } }))}>{PAYMENT_METHODS.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}</select></label>
              <label><span>{editForm.payment_type === 'hok' ? 'סכום חודשי (₪)' : 'סכום (₪)'}</span><input type="number" inputMode="decimal" step="any" dir="ltr" value={editForm.amount || ''} onChange={e => setEditForm(f => ({ ...f, amount: Number(e.target.value) }))} /></label>
              {editForm.payment_type === 'hok' && <label><span>חודשים</span><input type="number" inputMode="numeric" min="1" dir="ltr" value={editForm.installments ?? ''} onChange={e => setEditForm(f => ({ ...f, installments: Number(e.target.value) }))} /></label>}
            </div>
            {groups.length > 0 && <label><span>קבוצה</span><select value={editForm.group_id || ''} onChange={e => setEditForm(f => ({ ...f, group_id: e.target.value || null }))}><option value="">ללא קבוצה</option>{groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}</select></label>}
            <label><span>הקדשה</span><input value={editForm.dedication || ''} onChange={e => setEditForm(f => ({ ...f, dedication: e.target.value }))} /></label>
            <label><span>הערה פנימית (לא מתפרסמת)</span><input value={editForm.custom_data?.manager_note || ''} onChange={e => setEditForm(f => ({ ...f, custom_data: { ...(f.custom_data || {}), manager_note: e.target.value } }))} /></label>
            <div className="flex gap-2 pt-2">
              <button type="submit" disabled={saving} className="kf-btn flex-1 disabled:opacity-50">{saving ? 'שומר…' : 'שמירה'}</button>
              <button type="button" onClick={() => setEditId(null)} className="kf-btn-soft">ביטול</button>
            </div>
          </form>
        ) : (() => {
          const d = current, f = foreignOf(d), rc = receiptOf(d), refunded = Number(d.custom_data?.refunded_amount) || 0
          const hok = d.payment_type === 'hok'
          const facts: [string, string | null | undefined][] = [
            ['תאריך', new Date(d.created_at).toLocaleString('he-IL', { day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' })],
            ['סטטוס', d.payment_status === 'refunded' ? 'הוחזר' : d.payment_status !== 'completed' ? 'לא הושלם' : refunded > 0 ? `הוחזר חלקית (₪${refunded.toLocaleString()})` : 'הושלם'],
            ['אמצעי תשלום', donationMethod(d)],
            ['מקור', donationSource(d, paymentProvider).label],
            ['טלפון', d.donor_phone], ['אימייל', d.donor_email], ['קבוצה', groupName(d.group_id)],
            ['הקדשה', d.dedication], ['הערה פנימית', d.custom_data?.manager_note],
            ['יום חיוב', d.custom_data?.__charge_day], ['תחילת חיוב', d.custom_data?.__starts_at],
            ['חיובים שעברו', d.custom_data?.__charges_done], ['בעיה בחיוב', d.custom_data?.__charge_problem],
            // answers from the campaign's own form; the system's keys are Latin or start with __
            ...customEntries(d).filter(([k]) => /[\u0590-\u05FF]/.test(k)),
          ]
          return (
            <div className="space-y-4">
              <div>
                <div className="text-[34px] font-extrabold leading-tight tracking-tight">{f ? `${f.sym}${f.amount.toLocaleString()}` : `₪${(d.amount || 0).toLocaleString()}`}</div>
                <div className="text-sm text-gray-500">
                  {f ? `שווה ל־₪${(d.amount || 0).toLocaleString()} · ` : ''}{hok ? (d.monthly_amount && d.installments ? `הו״ק, ₪${Number(d.monthly_amount).toLocaleString()} לחודש, ${d.installments} חודשים` : 'הו״ק') : 'תרומה חד־פעמית'}
                </div>
              </div>
              {d.donor_phone && (
                <div className="flex gap-2">
                  <a href={`tel:${d.donor_phone}`} className="kf-btn flex-1"><Phone className="h-4 w-4" />חיוג</a>
                  <a href={waReceiptLink(d.donor_phone, `שלום${d.donor_name ? ' ' + d.donor_name : ''}, `)} target="_blank" rel="noopener noreferrer" className="kf-btn-soft flex-1"><MessageCircle className="h-4 w-4" />וואטסאפ</a>
                </div>
              )}
              <dl className="kf-card divide-y divide-[#ECEEF4] px-4 text-[15px]">
                {facts.filter(([, v]) => v).map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-6 py-2.5"><dt className="shrink-0 text-gray-500">{k}</dt><dd className="min-w-0 whitespace-pre-line break-words text-end font-medium"><bdi>{v}</bdi></dd></div>
                ))}
              </dl>
              <div className="kf-card divide-y divide-[#ECEEF4] overflow-hidden">
                <button type="button" className="kf-row" onClick={() => startEdit(d)}><Pencil />עריכה</button>
                {rc && <a className="kf-row" href={rc} target="_blank" rel="noopener noreferrer"><FileText />צפייה בקבלה</a>}
                {rc && d.donor_phone && <a className="kf-row" href={waReceiptLink(d.donor_phone, `שלום${d.donor_name ? ' ' + d.donor_name : ''}, מצורפת הקבלה על התרומה: ${rc}`)} target="_blank" rel="noopener noreferrer"><MessageCircle />שליחת הקבלה בוואטסאפ</a>}
                <button type="button" role="switch" aria-checked={isAnon(d)} className="kf-row" onClick={() => toggleAnonymous(d)}>
                  <EyeOff />הסתרת השם בדף הציבורי
                  <span className={cn('ms-auto flex h-7 w-12 shrink-0 rounded-full p-0.5 transition-colors', isAnon(d) ? 'bg-[#1F7A4D]' : 'bg-[#C3C8D8]')}><span className={cn('h-6 w-6 rounded-full bg-white transition-transform', isAnon(d) && '-translate-x-5')} /></span>
                </button>
                {d.payment_status === 'completed' && d.kesher_transaction_id && <button type="button" className="kf-row" onClick={() => refundDonation(d.id, d.group_id, d.amount)}><RotateCcw />זיכוי לתורם</button>}
                <button type="button" className="kf-row" onClick={() => deleteDonation(d.id, d.group_id)}><Archive />העברה לארכיון</button>
              </div>
            </div>
          )
        })())}
      </Sheet>

      <div className="hidden md:block bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        {sorted.length === 0 ? (
          <div className="text-center py-12 text-gray-400">אין תרומות להצגה</div>
        ) : (
          <div className="overflow-x-auto -mx-1">
          <table className="w-full text-sm min-w-[640px]">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                <th className="px-4 py-3 w-10">
                  <input
                    type="checkbox"
                    aria-label="בחר הכל"
                    className="w-4 h-4 cursor-pointer accent-blue-600"
                    checked={sorted.length > 0 && sorted.every(d => selected.has(d.id))}
                    onChange={e => setSelected(e.target.checked ? new Set(sorted.map(d => d.id)) : new Set())}
                  />
                </th>
                {['תאריך', 'שם', 'טלפון', 'סכום', 'סוג', 'אמצעי', 'הקדשה', 'מקור', 'סטטוס', ''].map(h => (
                  <th key={h} className="text-right px-4 py-3 text-xs font-semibold text-gray-500">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {sorted.map(d => (
                <Fragment key={d.id}>
                <tr className={`transition-colors ${selected.has(d.id) ? 'bg-blue-50' : 'hover:bg-gray-50'}`}>
                  {editId === d.id ? (
                    // ── שורת עריכה ──
                    <>
                      <td className="px-4 py-2 w-10">
                        <input type="checkbox" className="w-4 h-4 cursor-pointer accent-blue-600" checked={selected.has(d.id)} onChange={() => toggleSelect(d.id)} />
                      </td>
                      <td className="px-4 py-2 text-xs text-gray-400">
                        {new Date(d.created_at).toLocaleDateString('he-IL', { timeZone: 'Asia/Jerusalem' })}
                        <span className="block text-[11px] text-gray-300">{new Date(d.created_at).toLocaleTimeString('he-IL', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit' })}</span>
                      </td>
                      <td className="px-4 py-2">
                        <Input value={editForm.donor_name || ''} onChange={e => setEditForm(f => ({ ...f, donor_name: e.target.value }))} className="h-7 text-xs" />
                        {groups.length > 0 && (
                          <select
                            value={editForm.group_id || ''}
                            onChange={e => setEditForm(f => ({ ...f, group_id: e.target.value || null }))}
                            aria-label="שיוך לקבוצה"
                            className="mt-1 w-full h-7 border border-gray-200 rounded-md px-2 text-xs bg-white outline-none focus:ring-2 focus:ring-blue-400"
                          >
                            <option value="">ללא קבוצה</option>
                            {groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
                          </select>
                        )}
                      </td>
                      <td className="px-4 py-2">
                        <Input value={editForm.donor_phone || ''} onChange={e => setEditForm(f => ({ ...f, donor_phone: e.target.value }))} className="h-7 text-xs" dir="ltr" />
                      </td>
                      <td className="px-4 py-2">
                        <Input type="number" value={editForm.amount || ''} onChange={e => setEditForm(f => ({ ...f, amount: Number(e.target.value) }))} className="h-7 text-xs w-20" dir="ltr" />
                        {editForm.payment_type === 'hok' && (
                          <span className="block text-[10px] text-gray-400 mt-0.5">
                            חודשי{Number(editForm.installments) > 0 ? ` ·= ₪${((Number(editForm.amount) || 0) * Number(editForm.installments)).toLocaleString()}` : ''}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2">
                        <select
                          value={editForm.payment_type === 'hok' ? 'hok' : 'one_time'}
                          onChange={e => setEditForm(f => ({ ...f, payment_type: e.target.value, installments: e.target.value === 'hok' ? (f.installments || 12) : null }))}
                          aria-label="סוג תרומה"
                          className="h-7 w-full border border-gray-200 rounded-md px-1 text-xs bg-white outline-none focus:ring-2 focus:ring-blue-400"
                        >
                          <option value="one_time">חד״פ</option>
                          <option value="hok">הו״ק</option>
                        </select>
                        {editForm.payment_type === 'hok' && (
                          <input
                            type="number" min="1" value={editForm.installments ?? ''}
                            onChange={e => setEditForm(f => ({ ...f, installments: Number(e.target.value) }))}
                            className="mt-1 h-7 w-full border border-gray-200 rounded-md px-1 text-xs outline-none focus:ring-2 focus:ring-blue-400"
                            dir="ltr" placeholder="חודשים"
                          />
                        )}
                      </td>
                      <td className="px-4 py-2">
                        <select
                          value={editForm.custom_data?.payment_method || 'credit'}
                          onChange={e => setEditForm(f => ({ ...f, custom_data: { ...(f.custom_data || {}), payment_method: e.target.value } }))}
                          aria-label="אופן תשלום"
                          className="h-7 w-full border border-gray-200 rounded-md px-1 text-xs bg-white outline-none focus:ring-2 focus:ring-blue-400"
                        >
                          {PAYMENT_METHODS.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
                        </select>
                      </td>
                      <td className="px-4 py-2">
                        <Input value={editForm.dedication || ''} onChange={e => setEditForm(f => ({ ...f, dedication: e.target.value }))} className="h-7 text-xs" placeholder="הקדשה" />
                        <Input
                          value={editForm.custom_data?.manager_note || ''}
                          onChange={e => setEditForm(f => ({ ...f, custom_data: { ...(f.custom_data || {}), manager_note: e.target.value } }))}
                          className="h-7 text-xs mt-1" placeholder="הערה פנימית (לא מתפרסם)"
                        />
                      </td>
                      <td className="px-4 py-2"></td>
                      <td className="px-4 py-2"></td>
                      <td className="px-4 py-2">
                        <div className="flex gap-1">
                          <button onClick={saveEdit} disabled={saving} className="p-1 rounded hover:bg-green-100 text-green-600"><Check className="w-4 h-4" /></button>
                          <button onClick={() => setEditId(null)} className="p-1 rounded hover:bg-gray-100 text-gray-400"><X className="w-4 h-4" /></button>
                        </div>
                      </td>
                    </>
                  ) : (
                    // ── שורה רגילה ──
                    <>
                      <td className="px-4 py-3 w-10">
                        <input type="checkbox" className="w-4 h-4 cursor-pointer accent-blue-600" checked={selected.has(d.id)} onChange={() => toggleSelect(d.id)} />
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-400 whitespace-nowrap">
                        {new Date(d.created_at).toLocaleDateString('he-IL', { timeZone: 'Asia/Jerusalem' })}
                        <span className="block text-[11px] text-gray-300">{new Date(d.created_at).toLocaleTimeString('he-IL', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit' })}</span>
                      </td>
                      <td className="px-4 py-3 font-medium text-gray-800">
                        <span className={isAnon(d) ? 'line-through text-gray-400' : ''}>{d.donor_name || <span className="text-gray-300">ללא שם</span>}</span>
                        {groupName(d.group_id) && (
                          <span className="block text-[11px] text-gray-400 font-normal mt-0.5">{groupName(d.group_id)}</span>
                        )}
                        {/* hide the name publicly (shown as "אנונימי") — manager still sees it */}
                        <label className="flex items-center gap-1 text-[11px] text-gray-400 mt-1 cursor-pointer w-fit" title="הסתר את השם בדף הציבורי">
                          <input type="checkbox" checked={isAnon(d)} onChange={() => toggleAnonymous(d)} className="w-3 h-3 accent-blue-600" />
                          אנונימי (מוסתר בחוץ)
                        </label>
                        {d.custom_data?.manager_note && (
                          <span className="block text-[11px] text-amber-600 mt-0.5" title="הערה פנימית">📝 {d.custom_data.manager_note}</span>
                        )}
                        {customEntries(d).length > 0 && (
                          <button
                            onClick={() => toggleExpand(d.id)}
                            className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-full px-2 py-0.5 transition-colors"
                          >
                            <ClipboardList className="w-3 h-3" />
                            פרטי הזמנה ({customEntries(d).length})
                            <ChevronDown className={`w-3 h-3 transition-transform ${expanded.has(d.id) ? 'rotate-180' : ''}`} />
                          </button>
                        )}
                      </td>
                      <td className="px-4 py-3 text-gray-500 text-xs" dir="ltr">{d.donor_phone || '—'}</td>
                      <td className="px-4 py-3 font-bold text-gray-900">
                        {(() => {
                          const f = foreignOf(d)
                          const isHok = d.payment_type === 'hok' && d.monthly_amount && d.installments
                          return (
                            <div>
                              {f
                                ? <><div dir="ltr" className="text-right">{f.sym}{f.amount.toLocaleString()}</div><div className="text-[10px] font-normal text-gray-400">≈ ₪{(d.amount || 0).toLocaleString()}</div></>
                                : <>₪{(d.amount || 0).toLocaleString()}</>}
                              {isHok ? <div className="text-[10px] font-normal text-gray-400" dir="ltr">₪{Number(d.monthly_amount).toLocaleString()}×{d.installments}</div> : null}
                            </div>
                          )
                        })()}
                      </td>
                      <td className="px-4 py-3">
                        {d.payment_type === 'hok' ? (
                          <div className="space-y-0.5">
                            <span
                              title={d.monthly_amount ? `₪${Number(d.monthly_amount).toLocaleString()} לחודש × ${d.installments ?? '?'}` : undefined}
                              className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 whitespace-nowrap"
                            >
                              הו״ק{d.installments ? ` · ${d.installments} ח׳` : ''}
                            </span>
                            {(d.custom_data?.__charge_day || d.custom_data?.__starts_at) && (
                              <div className="text-[10px] text-gray-400 whitespace-nowrap">
                                {d.custom_data?.__charge_day ? `מחויב ב-${d.custom_data.__charge_day} לחודש` : ''}
                                {d.custom_data?.__charge_day && d.custom_data?.__starts_at ? ' · ' : ''}
                                {d.custom_data?.__starts_at ? `מתחיל ${d.custom_data.__starts_at}` : ''}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-gray-50 text-gray-500">חד״פ</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {donationMethod(d)
                          ? <span className="text-xs px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 whitespace-nowrap">{donationMethod(d)}</span>
                          : <span className="text-gray-300">—</span>}
                      </td>
                      <td className="px-4 py-3 text-gray-400 text-xs max-w-[120px] truncate">{d.dedication || '—'}</td>
                      <td className="px-4 py-3">
                        {(() => { const s = donationSource(d, paymentProvider); return (
                          <span className={`text-xs px-2 py-0.5 rounded-full ${s.cls}`}>{s.label}</span>
                        ) })()}
                      </td>
                      <td className="px-4 py-3">
                        {(() => {
                          const partial = d.payment_status === 'completed' && Number((d.custom_data as Record<string, string> | null)?.refunded_amount) > 0
                          const cls = d.payment_status === 'completed' ? (partial ? 'bg-orange-50 text-orange-700' : 'bg-green-100 text-green-700') : d.payment_status === 'refunded' ? 'bg-orange-100 text-orange-700' : 'bg-gray-100 text-gray-500'
                          const label = d.payment_status === 'refunded' ? 'הוחזר' : partial ? `הוחזר חלקית (₪${(d.custom_data as Record<string, string>).refunded_amount})` : d.payment_status === 'completed' ? 'הושלם' : d.payment_status
                          const cd = d.custom_data as Record<string, string> | null
                          return <>
                            <span className={`text-xs px-2 py-0.5 rounded-full ${cls}`}>{label}</span>
                            {d.kesher_transaction_id?.startsWith('cc:') && cd?.__starts_at && !cd.__charges_done && <span className="block text-[11px] text-gray-500 mt-1">חיוב מ־{cd.__starts_at}</span>}
                            {cd?.__charge_problem && <span className="block text-[11px] text-red-600 mt-1">{cd.__charge_problem}</span>}
                          </>
                        })()}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1">
                          {(() => { const rc = receiptOf(d); return rc ? (
                            <>
                              <a href={rc} target="_blank" rel="noopener noreferrer" title="צפה / הורד קבלה" className="p-1.5 rounded hover:bg-emerald-50 text-emerald-500 transition-colors"><FileText className="w-3.5 h-3.5" /></a>
                              {d.donor_phone && (
                                <a href={waReceiptLink(d.donor_phone, `שלום${d.donor_name ? ' ' + d.donor_name : ''}, מצורפת הקבלה על התרומה: ${rc}`)} target="_blank" rel="noopener noreferrer" title="שלח קבלה בוואטסאפ" className="p-1.5 rounded hover:bg-emerald-50 text-emerald-500 transition-colors"><MessageCircle className="w-3.5 h-3.5" /></a>
                              )}
                            </>
                          ) : null })()}
                          {d.payment_status === 'completed' && d.kesher_transaction_id && (
                            <button onClick={() => refundDonation(d.id, d.group_id, d.amount)} title="זיכוי / החזר לתורם (קשר) — מלא או חלקי" className="p-1.5 rounded hover:bg-orange-50 text-orange-400 transition-colors"><RotateCcw className="w-3.5 h-3.5" /></button>
                          )}
                          <button onClick={() => startEdit(d)} className="p-1.5 rounded hover:bg-blue-50 text-blue-400 transition-colors"><Pencil className="w-3.5 h-3.5" /></button>
                          <button onClick={() => deleteDonation(d.id, d.group_id)} aria-label="העבר לארכיון" title="העבר לארכיון" className="p-1.5 rounded hover:bg-amber-50 text-amber-500 transition-colors"><Archive className="w-3.5 h-3.5" /></button>
                        </div>
                      </td>
                    </>
                  )}
                </tr>

                {editId !== d.id && expanded.has(d.id) && customEntries(d).length > 0 && (
                  <tr className="bg-blue-50/30">
                    <td colSpan={11} className="px-6 pb-4 pt-0">
                      <div className="rounded-xl border border-blue-100 bg-white p-4 shadow-sm">
                        <div className="flex items-center justify-between mb-3">
                          <h4 className="text-sm font-bold text-gray-700 flex items-center gap-1.5">
                            <ClipboardList className="w-4 h-4 text-blue-500" /> פרטי הזמנה מהטופס
                          </h4>
                          <button
                            onClick={() => copyText(customEntries(d).map(([k, v]) => `${k}: ${v}`).join('\n'))}
                            className="kf-tap inline-flex items-center gap-1 text-xs text-gray-500 hover:text-blue-600 transition-colors"
                          >
                            <Copy className="w-3.5 h-3.5" /> העתק הכל
                          </button>
                        </div>
                        <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-2.5">
                          {customEntries(d).map(([k, v]) => (
                            <div key={k} className="flex flex-col gap-0.5">
                              <dt className="text-[11px] font-semibold text-gray-400">{k}</dt>
                              <dd className="text-sm text-gray-800 whitespace-pre-line flex items-start gap-1.5 group">
                                <span className="flex-1 break-words">{v}</span>
                                <button
                                  onClick={() => copyText(v)} title="העתק"
                                  className="kf-tap opacity-0 group-hover:opacity-100 text-gray-300 hover:text-blue-500 transition-opacity shrink-0 mt-0.5"
                                >
                                  <Copy className="w-3 h-3" />
                                </button>
                              </dd>
                            </div>
                          ))}
                        </dl>
                      </div>
                    </td>
                  </tr>
                )}
                </Fragment>
              ))}
            </tbody>
          </table>
          </div>
        )}
      </div>
    </div>
  )
}
