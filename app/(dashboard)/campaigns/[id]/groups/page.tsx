'use client'

import { useEffect, useRef, useState } from 'react'
import { useParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ExternalLink, Pencil, MessageSquare, Send, X, Check, Loader2, ChevronDown, ChevronUp, Trash2, AlertTriangle, TrendingUp, TrendingDown, Copy, Link2, Search, Palette } from 'lucide-react'
import Link from 'next/link'
import type { Group } from '@/types'

interface CampaignInfo { slug: string; campaign_slug: string }

// Turn any text into a URL-safe slug. Keeps Hebrew letters, latin and digits;
// everything else (spaces, punctuation) collapses to a single dash. Keep in
// sync with toSlug() in app/api/groups/create/route.ts.
function cleanSlug(str: string): string {
  return (str || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9֐-׿]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

// Default slug for a new group: a short random number, so a group always has a
// valid URL even before the user types a custom one. They can overwrite it.
function randomSlug(): string {
  return String(Math.floor(100000 + Math.random() * 900000))
}

// Default welcome SMS sent to whoever opens a group via the public site.
// Placeholders: {שם} = manager name, {קישור} = group link. Keep in sync with app/api/groups/create/route.ts
const DEFAULT_WELCOME_SMS = `שלום {שם}!\nנפתחה קבוצת גיוס עבורך.\nהקישור שלך:\n{קישור}`

// ─── Image Cropper ──────────────────────────────────────────────────────────────
// Square crop with pan (drag) + zoom (slider). Exports a 600×600 JPEG blob.
const FRAME = 260
const OUT = 600
function ImageCropper({ file, onCancel, onCropped }: {
  file: File
  onCancel: () => void
  onCropped: (blob: Blob) => void
}) {
  const [url, setUrl] = useState<string>('')
  const [nat, setNat] = useState<{ w: number; h: number } | null>(null)
  const [zoom, setZoom] = useState(1)
  const [pos, setPos] = useState({ x: 0, y: 0 })
  const imgRef = useRef<HTMLImageElement | null>(null)
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null)

  useEffect(() => {
    const u = URL.createObjectURL(file)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [file])

  // Displayed image size: shorter side = FRAME * zoom (so it always covers the frame)
  function dispSize() {
    if (!nat) return { w: FRAME, h: FRAME }
    const ratio = nat.w / nat.h
    return ratio <= 1
      ? { w: FRAME * zoom, h: (FRAME * zoom) / ratio }
      : { w: FRAME * zoom * ratio, h: FRAME * zoom }
  }
  const { w: dw, h: dh } = dispSize()

  function clamp(x: number, y: number) {
    return { x: Math.min(0, Math.max(FRAME - dw, x)), y: Math.min(0, Math.max(FRAME - dh, y)) }
  }

  // Re-clamp position when the image loads or zoom changes
  useEffect(() => {
    setPos(p => ({
      x: Math.min(0, Math.max(FRAME - dw, p.x)),
      y: Math.min(0, Math.max(FRAME - dh, p.y)),
    }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dw, dh])

  function onPointerDown(e: React.PointerEvent) {
    drag.current = { x: e.clientX, y: e.clientY, px: pos.x, py: pos.y }
    ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
  }
  function onPointerMove(e: React.PointerEvent) {
    if (!drag.current) return
    const nx = drag.current.px + (e.clientX - drag.current.x)
    const ny = drag.current.py + (e.clientY - drag.current.y)
    setPos(clamp(nx, ny))
  }
  function onPointerUp() { drag.current = null }

  function exportBlob() {
    const img = imgRef.current
    if (!img || !nat) return
    const canvas = document.createElement('canvas')
    canvas.width = OUT; canvas.height = OUT
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const scale = nat.w / dw // natural px per displayed px
    const sx = (-pos.x) * scale
    const sy = (-pos.y) * scale
    const sSize = FRAME * scale
    ctx.drawImage(img, sx, sy, sSize, sSize, 0, 0, OUT, OUT)
    canvas.toBlob(b => { if (b) onCropped(b) }, 'image/jpeg', 0.9)
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 backdrop-blur-sm" onClick={onCancel}>
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm mx-4 p-6" onClick={e => e.stopPropagation()} dir="rtl">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-bold text-gray-900">חיתוך תמונה</h2>
          <button onClick={onCancel} className="kf-tap text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
        </div>

        <div
          className="relative mx-auto rounded-full overflow-hidden bg-gray-100 touch-none cursor-grab active:cursor-grabbing"
          style={{ width: FRAME, height: FRAME }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerLeave={onPointerUp}
        >
          {url && (
            <img
              ref={imgRef}
              src={url}
              alt=""
              draggable={false}
              onLoad={e => {
                const im = e.currentTarget
                setNat({ w: im.naturalWidth, h: im.naturalHeight })
              }}
              style={{ position: 'absolute', left: pos.x, top: pos.y, width: dw, height: dh, maxWidth: 'none' }}
            />
          )}
          <div className="absolute inset-0 ring-2 ring-white/60 rounded-full pointer-events-none" />
        </div>

        <div className="flex items-center gap-3 mt-5">
          <span className="text-xs text-gray-400">זום</span>
          <input type="range" min={1} max={3} step={0.01} value={zoom}
            onChange={e => setZoom(Number(e.target.value))}
            className="flex-1 accent-blue-600" />
        </div>
        <p className="text-[11px] text-gray-400 mt-1 text-center">גרור להזזה, החלק לזום</p>

        <div className="flex gap-2 pt-4">
          <button type="button" onClick={exportBlob}
            className="flex-1 inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 rounded-xl text-sm">
            <Check className="w-4 h-4" /> אישור
          </button>
          <button type="button" onClick={onCancel}
            className="px-4 py-2.5 rounded-xl border border-gray-200 text-gray-500 hover:bg-gray-50 text-sm font-medium">
            ביטול
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Edit Modal ───────────────────────────────────────────────────────────────
function EditModal({ group, onClose, onSaved }: { group: Group; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({
    name: group.name,
    slug: group.slug,
    goal_amount: String(group.goal_amount || ''),
    manager_name: group.manager_name || '',
    manager_phone: group.manager_phone || '',
    default_lang: (group as { default_lang?: string }).default_lang || 'he',
  })
  const [saving, setSaving] = useState(false)
  const [slugError, setSlugError] = useState('')
  const [imageUrl, setImageUrl] = useState<string | null>(group.image_url || null)
  const [uploadingImg, setUploadingImg] = useState(false)
  const [cropFile, setCropFile] = useState<File | null>(null)

  function set(k: string, v: string) { setForm(p => ({ ...p, [k]: v })) }

  async function uploadCropped(blob: Blob) {
    setCropFile(null)
    setUploadingImg(true)
    setSlugError('')
    const fd = new FormData()
    fd.append('file', new File([blob], 'group.jpg', { type: 'image/jpeg' }))
    fd.append('path', `groups/${group.campaign_id}/${group.id}-${Date.now()}`)
    const res = await fetch('/api/upload', { method: 'POST', body: fd })
    setUploadingImg(false)
    if (!res.ok) {
      const e = await res.json().catch(() => ({}))
      setSlugError(e.error || 'העלאת התמונה נכשלה')
      return
    }
    const { url } = await res.json()
    setImageUrl(url)
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    if (!(Number(form.goal_amount) > 0)) { setSlugError('יש להגדיר יעד גיוס לקבוצה'); return }
    setSlugError('')
    // clean the slug → url-safe (latin / numbers / Hebrew / dash)
    const slug = cleanSlug(form.slug)
    if (!slug) { setSlugError('יש להזין כתובת (slug) תקינה'); return }

    setSaving(true)
    const supabase = createClient()

    // make sure the slug is free within this campaign (excluding this group)
    const { data: taken } = await supabase
      .from('groups').select('id')
      .eq('campaign_id', group.campaign_id).eq('slug', slug).neq('id', group.id)
      .maybeSingle()
    if (taken) { setSlugError('הכתובת (slug) כבר תפוסה בקמפיין - בחר אחרת'); setSaving(false); return }

    const upd = {
      name: form.name,
      slug,
      goal_amount: Number(form.goal_amount) || 0,
      manager_name: form.manager_name || null,
      manager_phone: form.manager_phone || null,
      image_url: imageUrl,
    }
    const lang = form.default_lang === 'en' ? 'en' : 'he'
    let { error } = await supabase.from('groups').update({ ...upd, default_lang: lang }).eq('id', group.id)
    if (error && /default_lang/i.test(error.message)) {
      ;({ error } = await supabase.from('groups').update(upd).eq('id', group.id))
    }
    setSaving(false)
    if (error) { setSlugError(error.message); return }
    onSaved()
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md mx-4 p-6" onClick={e => e.stopPropagation()} dir="rtl">
        <div className="flex items-center justify-between mb-5">
          <h2 className="font-bold text-gray-900 text-lg">עריכת קבוצה</h2>
          <button onClick={onClose} className="kf-tap text-gray-400 hover:text-gray-600 transition-colors"><X className="w-5 h-5" /></button>
        </div>
        <form onSubmit={handleSave} className="space-y-4">
          {/* תמונת הקבוצה */}
          <div className="space-y-1.5">
            <Label>תמונת הקבוצה</Label>
            <div className="flex items-center gap-3">
              <label className="relative w-16 h-16 rounded-full overflow-hidden border-2 border-dashed border-gray-200 hover:border-blue-300 bg-gray-50 flex items-center justify-center cursor-pointer shrink-0 group">
                {imageUrl
                  ? <img src={imageUrl} alt="" className="w-full h-full object-cover" />
                  : <Pencil className="w-4 h-4 text-gray-300" />}
                {uploadingImg && (
                  <span className="absolute inset-0 bg-black/40 flex items-center justify-center">
                    <Loader2 className="w-4 h-4 text-white animate-spin" />
                  </span>
                )}
                <input type="file" accept="image/*" className="hidden"
                  onChange={e => { const f = e.target.files?.[0]; if (f) setCropFile(f); e.target.value = '' }} />
              </label>
              <div className="flex flex-col gap-1">
                <span className="text-xs text-gray-500">{imageUrl ? 'לחץ על התמונה כדי להחליף' : 'לחץ להעלאת תמונה'}</span>
                {imageUrl && (
                  <button type="button" onClick={() => setImageUrl(null)}
                    className="kf-tap text-xs text-red-400 hover:text-red-600 flex items-center gap-1 w-fit">
                    <Trash2 className="w-3 h-3" /> הסר תמונה
                  </button>
                )}
              </div>
            </div>
          </div>

          {cropFile && (
            <ImageCropper file={cropFile} onCancel={() => setCropFile(null)} onCropped={uploadCropped} />
          )}

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>שם הקבוצה</Label>
              <Input value={form.name} onChange={e => set('name', e.target.value)} required />
            </div>
            <div className="space-y-1">
              <Label>כתובת (slug)</Label>
              <Input value={form.slug} onChange={e => { set('slug', e.target.value); setSlugError('') }} dir="ltr" required />
            </div>
          </div>
          {slugError && (
            <div className="text-xs text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">{slugError}</div>
          )}
          <div className="space-y-1">
            <Label>יעד גיוס (₪) *</Label>
            <Input type="number" value={form.goal_amount} onChange={e => set('goal_amount', e.target.value)} dir="ltr" required min="1" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>ראש קבוצה</Label>
              <Input value={form.manager_name} onChange={e => set('manager_name', e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>טלפון</Label>
              <Input type="tel" value={form.manager_phone} onChange={e => set('manager_phone', e.target.value)} dir="ltr" />
            </div>
          </div>
          <div className="space-y-1">
            <Label>שפת הקבוצה</Label>
            <div className="grid grid-cols-2 gap-2">
              {([['he', 'עברית'], ['en', 'English']] as const).map(([val, lbl]) => (
                <button key={val} type="button" onClick={() => set('default_lang', val)}
                  className={`rounded-xl border py-2 text-sm font-bold transition-colors ${form.default_lang === val ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-gray-200 text-gray-500 hover:border-gray-300'}`}>
                  {lbl}
                </button>
              ))}
            </div>
          </div>
          <div className="flex gap-2 pt-1">
            <button type="submit" disabled={saving || uploadingImg}
              className="flex-1 inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold py-2.5 rounded-xl transition-colors text-sm">
              {(saving || uploadingImg) ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
              {uploadingImg ? 'מעלה תמונה…' : 'שמור'}
            </button>
            <button type="button" onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-gray-200 text-gray-500 hover:bg-gray-50 text-sm font-medium transition-colors">
              ביטול
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ─── Delete Modal ───────────────────────────────────────────────────────────────
function DeleteModal({ group, onClose, onDeleted }: { group: Group; onClose: () => void; onDeleted: () => void }) {
  const [donationCount, setDonationCount] = useState<number | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const supabase = createClient()
    supabase.from('donations').select('id', { count: 'exact', head: true }).eq('group_id', group.id)
      .then(({ count }) => setDonationCount(count ?? 0))
  }, [group.id])

  async function handleDelete() {
    setError('')
    setDeleting(true)
    const supabase = createClient()
    const { error } = await supabase.from('groups').delete().eq('id', group.id)
    setDeleting(false)
    if (error) { setError(error.message); return }
    onDeleted()
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md mx-4 p-6" onClick={e => e.stopPropagation()} dir="rtl">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5 text-red-600" />
          </div>
          <h2 className="font-bold text-gray-900 text-lg">מחיקת קבוצה</h2>
        </div>

        <p className="text-sm text-gray-600 leading-relaxed">
          האם למחוק את הקבוצה <span className="font-semibold text-gray-900">"{group.name}"</span>? פעולה זו אינה הפיכה.
        </p>

        {donationCount === null ? (
          <div className="mt-3 flex items-center gap-2 text-xs text-gray-400">
            <Loader2 className="w-3.5 h-3.5 animate-spin" /> בודק תרומות מקושרות...
          </div>
        ) : donationCount > 0 ? (
          <div className="mt-3 text-xs text-amber-700 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2.5">
            לקבוצה זו מקושרות <span className="font-semibold">{donationCount}</span> תרומות. התרומות יישמרו בקמפיין אך לא ישויכו יותר לקבוצה.
          </div>
        ) : (
          <div className="mt-3 text-xs text-gray-500 bg-gray-50 border border-gray-100 rounded-lg px-3 py-2.5">
            אין תרומות מקושרות לקבוצה זו.
          </div>
        )}

        {error && (
          <div className="mt-3 text-xs text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">{error}</div>
        )}

        <div className="flex gap-2 pt-5">
          <button onClick={handleDelete} disabled={deleting}
            className="flex-1 inline-flex items-center justify-center gap-2 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-semibold py-2.5 rounded-xl transition-colors text-sm">
            {deleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
            {deleting ? 'מוחק...' : 'מחק קבוצה'}
          </button>
          <button onClick={onClose}
            className="px-4 py-2.5 rounded-xl border border-gray-200 text-gray-500 hover:bg-gray-50 text-sm font-medium transition-colors">
            ביטול
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Bulk SMS Modal ───────────────────────────────────────────────────────────
function BulkSmsModal({ groups, campaignInfo, onClose }: {
  groups: Group[]
  campaignInfo: CampaignInfo | null
  onClose: () => void
}) {
  const withPhone = groups.filter(g => g.manager_phone)
  const defaultMsg = `שלום {שם},\nהקישור לדף הקבוצה שלך:\n{קישור}\n\nבהצלחה!`
  const [template, setTemplate] = useState(defaultMsg)
  const [sending, setSending] = useState(false)
  const [result, setResult] = useState<{ sent: number; total: number } | null>(null)
  const [previewGroup, setPreviewGroup] = useState<Group | null>(withPhone[0] || null)

  function groupLink(g: Group) {
    return `https://kafool.com/${campaignInfo?.campaign_slug}/${g.slug}`
  }

  function renderPreview(g: Group) {
    return template
      .replaceAll('{שם}', g.manager_name || g.name)
      .replaceAll('{קישור}', groupLink(g))
  }

  async function handleSend() {
    setSending(true)
    // Build personalized messages per group
    const results = await Promise.all(withPhone.map(async g => {
      const msg = template
        .replaceAll('{שם}', g.manager_name || g.name)
        .replaceAll('{קישור}', groupLink(g))
      const res = await fetch('/api/groups/sms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ groupIds: [g.id], message: msg }),
      })
      return res.json()
    }))
    const sent = results.filter(r => r.ok && r.sent > 0).length
    setResult({ sent, total: withPhone.length })
    setSending(false)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg mx-4" onClick={e => e.stopPropagation()} dir="rtl">
        <div className="flex items-center justify-between p-5 border-b border-gray-100">
          <div>
            <h2 className="font-bold text-gray-900">שליחת SMS לכל מנהלי הקבוצות</h2>
            <p className="text-xs text-gray-400 mt-0.5">{withPhone.length} מנהלים עם טלפון מתוך {groups.length} קבוצות</p>
          </div>
          <button onClick={onClose} className="kf-tap text-gray-400 hover:text-gray-600 transition-colors"><X className="w-5 h-5" /></button>
        </div>

        <div className="p-5 space-y-4">
          {result ? (
            <div className="text-center py-6 space-y-3">
              <div className="text-5xl"></div>
              <p className="font-bold text-gray-900">נשלח!</p>
              <p className="text-sm text-gray-500">{result.sent} מתוך {result.total} הודעות נשלחו בהצלחה</p>
              <button onClick={onClose} className="mt-2 px-6 py-2 bg-blue-600 text-white rounded-xl font-medium text-sm hover:bg-blue-700 transition-colors">סגור</button>
            </div>
          ) : (
            <>
              <div className="space-y-1.5">
                <Label>טקסט ההודעה</Label>
                <p className="text-[11px] text-gray-400">השתמש ב: <code className="bg-gray-100 px-1 rounded">{'{שם}'}</code> לשם המנהל, <code className="bg-gray-100 px-1 rounded">{'{קישור}'}</code> לקישור הקבוצה</p>
                <textarea
                  value={template}
                  onChange={e => setTemplate(e.target.value)}
                  rows={5}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500 resize-none font-mono"
                />
              </div>

              {previewGroup && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label>תצוגה מקדימה</Label>
                    <select
                      value={previewGroup.id}
                      onChange={e => setPreviewGroup(withPhone.find(g => g.id === e.target.value) || null)}
                      className="text-xs border border-gray-200 rounded-lg px-2 py-1 outline-none"
                    >
                      {withPhone.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
                    </select>
                  </div>
                  <div className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5 text-sm whitespace-pre-wrap text-gray-700 font-mono text-xs">
                    {renderPreview(previewGroup)}
                  </div>
                </div>
              )}

              <div className="flex gap-2 pt-1">
                <button
                  onClick={handleSend}
                  disabled={sending || withPhone.length === 0}
                  className="flex-1 inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold py-2.5 rounded-xl transition-colors text-sm"
                >
                  {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  {sending ? 'שולח...' : `שלח ל-${withPhone.length} מנהלים`}
                </button>
                <button onClick={onClose} className="px-4 py-2.5 rounded-xl border border-gray-200 text-gray-500 hover:bg-gray-50 text-sm font-medium transition-colors">
                  ביטול
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

// ─── SMS per group ─────────────────────────────────────────────────────────────
function GroupSmsButton({ group, campaignInfo }: { group: Group; campaignInfo: CampaignInfo | null }) {
  const [open, setOpen] = useState(false)
  const [msg, setMsg] = useState(
    `שלום ${group.manager_name || group.name},\nהקישור לדף הקבוצה שלך:\nhttps://kafool.com/${campaignInfo?.campaign_slug}/${group.slug}\n\nבהצלחה!`
  )
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)

  async function send() {
    setSending(true)
    await fetch('/api/groups/sms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ groupIds: [group.id], message: msg }),
    })
    setSending(false)
    setSent(true)
    setTimeout(() => { setSent(false); setOpen(false) }, 2000)
  }

  if (!group.manager_phone) return (
    <button disabled title="אין טלפון למנהל" className="p-1.5 rounded-lg text-gray-200 cursor-not-allowed">
      <MessageSquare className="w-4 h-4" />
    </button>
  )

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(v => !v)}
        title="שלח SMS למנהל"
        className={`p-1.5 rounded-lg transition-colors ${open ? 'bg-blue-100 text-blue-600' : 'text-gray-400 hover:bg-gray-100 hover:text-blue-600'}`}
      >
        <MessageSquare className="w-4 h-4" />
      </button>

      {open && (
        <div className="absolute left-0 top-full mt-1 w-72 bg-white border border-gray-200 rounded-2xl shadow-xl z-20 p-3 space-y-2" dir="rtl">
          <p className="text-xs font-semibold text-gray-700">SMS ל{group.manager_name || group.name}</p>
          <textarea
            value={msg}
            onChange={e => setMsg(e.target.value)}
            rows={4}
            className="w-full border border-gray-200 rounded-xl px-2.5 py-2 text-xs outline-none focus:ring-2 focus:ring-blue-500 resize-none font-mono"
          />
          <button
            onClick={send}
            disabled={sending || sent}
            className="w-full inline-flex items-center justify-center gap-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold py-2 rounded-xl transition-colors"
          >
            {sent ? <><Check className="w-3.5 h-3.5" /> נשלח!</> : sending ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> שולח...</> : <><Send className="w-3.5 h-3.5" /> שלח</>}
          </button>
        </div>
      )}
    </div>
  )
}

// ─── Welcome SMS Modal ──────────────────────────────────────────────────────────
function WelcomeSmsModal({ campaignId, campaignInfo, initialValue, onClose, onSaved }: {
  campaignId: string
  campaignInfo: CampaignInfo | null
  initialValue: string
  onClose: () => void
  onSaved: (value: string) => void
}) {
  const [text, setText] = useState(initialValue || DEFAULT_WELCOME_SMS)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const sampleLink = `https://kafool.com/${campaignInfo?.campaign_slug || 'campaign'}/123`
  const preview = text.replaceAll('{שם}', 'ראש הקבוצה').replaceAll('{קישור}', sampleLink)

  async function handleSave() {
    setError('')
    setSaving(true)
    const supabase = createClient()
    // Empty → null, so the API falls back to the built-in default.
    const value = text.trim()
    const { error } = await supabase.from('campaigns')
      .update({ group_welcome_sms: value || null }).eq('id', campaignId)
    setSaving(false)
    if (error) { setError(error.message); return }
    onSaved(value)
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg mx-4" onClick={e => e.stopPropagation()} dir="rtl">
        <div className="flex items-center justify-between p-5 border-b border-gray-100">
          <div>
            <h2 className="font-bold text-gray-900">הודעת פתיחה לקבוצה</h2>
            <p className="text-xs text-gray-400 mt-0.5">SMS שנשלח אוטומטית למי שמקים קבוצה דרך האתר הציבורי</p>
          </div>
          <button onClick={onClose} className="kf-tap text-gray-400 hover:text-gray-600 transition-colors"><X className="w-5 h-5" /></button>
        </div>

        <div className="p-5 space-y-4">
          <div className="space-y-1.5">
            <Label>טקסט ההודעה</Label>
            <p className="text-[11px] text-gray-400">השתמש ב: <code className="bg-gray-100 px-1 rounded">{'{שם}'}</code> לשם ראש הקבוצה, <code className="bg-gray-100 px-1 rounded">{'{קישור}'}</code> לקישור הקבוצה</p>
            <textarea
              value={text}
              onChange={e => setText(e.target.value)}
              rows={5}
              className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500 resize-none font-mono"
            />
          </div>

          <div className="space-y-1.5">
            <Label>תצוגה מקדימה</Label>
            <div className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5 text-sm whitespace-pre-wrap text-gray-700 font-mono text-xs">
              {preview}
            </div>
          </div>

          {error && (
            <div className="text-xs text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">{error}</div>
          )}

          <div className="flex items-center gap-2 pt-1">
            <button onClick={handleSave} disabled={saving}
              className="flex-1 inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold py-2.5 rounded-xl transition-colors text-sm">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
              שמור הודעה
            </button>
            <button type="button" onClick={() => setText(DEFAULT_WELCOME_SMS)}
              className="px-4 py-2.5 rounded-xl border border-gray-200 text-gray-500 hover:bg-gray-50 text-sm font-medium transition-colors">
              אפס לברירת מחדל
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── Main Page ─────────────────────────────────────────────────────────────────
// Shareable pre-launch link: recipients see only the main banner + a form to open
// their own fundraising group (not the campaign itself). Works before launch.
function JoinLinkCard({ slug }: { slug?: string }) {
  const [copied, setCopied] = useState(false)
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://kafool.com'
  const link = slug ? `${origin}/${slug}/join` : ''
  if (!slug) return null
  return (
    <div className="bg-blue-50/60 border border-blue-100 rounded-2xl p-4 space-y-2" dir="rtl">
      <div className="flex items-center gap-2">
        <Link2 className="w-4 h-4 text-blue-600" />
        <span className="text-sm font-bold text-blue-800">קישור לפתיחת קבוצות (טרום-קמפיין)</span>
      </div>
      <p className="text-[11px] text-gray-500 leading-snug">
        שתף את הקישור עם הקהילה עוד לפני שהקמפיין יוצא לדרך. הנכנסים יראו <strong>רק את הבאנר הראשי וטופס לפתיחת קבוצת גיוס</strong> - לא את הקמפיין עצמו.
      </p>
      <div className="flex items-center gap-2">
        <input readOnly value={link} dir="ltr" className="flex-1 bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs text-gray-600" />
        <button
          type="button"
          onClick={() => { navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 1500) }}
          className="shrink-0 inline-flex items-center gap-1 text-xs font-bold text-blue-600 bg-white border border-blue-200 rounded-lg px-3 py-2 hover:bg-blue-50"
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />} {copied ? 'הועתק' : 'העתק'}
        </button>
      </div>
    </div>
  )
}

export default function GroupsPage() {
  const params = useParams()
  const campaignId = params.id as string

  const [groups, setGroups] = useState<Group[]>([])
  const [campaignInfo, setCampaignInfo] = useState<CampaignInfo | null>(null)
  const [campaignTotal, setCampaignTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [editGroup, setEditGroup] = useState<Group | null>(null)
  const [deleteGroup, setDeleteGroup] = useState<Group | null>(null)
  const [bulkSms, setBulkSms] = useState(false)
  const [showWelcome, setShowWelcome] = useState(false)
  const [welcomeSms, setWelcomeSms] = useState('')
  const [form, setForm] = useState({ name: '', slug: randomSlug(), goal_amount: '', manager_name: '', manager_phone: '', default_lang: 'he' })
  const [groupSearch, setGroupSearch] = useState('')
  const [sortBy, setSortBy] = useState<'default' | 'amount_desc' | 'amount_asc' | 'pct_desc' | 'pct_asc'>('default')

  async function load() {
    const supabase = createClient()
    const { data } = await supabase.from('groups').select('*').eq('campaign_id', campaignId).order('created_at')
    setGroups(data || [])

    // Get campaign + org slug for group page links
    const { data: campaign } = await supabase.from('campaigns').select('slug, org_id, group_welcome_sms, raised_amount').eq('id', campaignId).single()
    if (campaign) {
      setCampaignInfo({ slug: campaign.slug, campaign_slug: campaign.slug })
      setWelcomeSms(campaign.group_welcome_sms || '')
      setCampaignTotal(campaign.raised_amount || 0)
    }
  }

  // רענון מיידי של הדף הציבורי אחרי שינוי קבוצה (עוקף את מטמון ה-ISR)
  function revalidatePublic() {
    const slug = campaignInfo?.campaign_slug
    if (slug) fetch('/api/revalidate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ slug }) }).catch(() => {})
  }

  useEffect(() => { load() }, [campaignId])

  function set(key: string, value: string) {
    setForm(prev => ({ ...prev, [key]: value }))
  }

  // Open the create form with a fresh random slug each time.
  function toggleForm() {
    setShowForm(v => {
      if (!v) setForm(f => ({ ...f, slug: randomSlug() }))
      return !v
    })
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    if (!(Number(form.goal_amount) > 0)) { alert('יש להגדיר יעד גיוס לקבוצה'); return }
    setLoading(true)
    const supabase = createClient()
    // The group belongs to the campaign's org - not the signed-in user's own org
    // (a super admin working inside another org has a different/empty org_id).
    const { data: camp } = await supabase.from('campaigns').select('org_id').eq('id', campaignId).single()
    if (!camp?.org_id) { setLoading(false); alert('לא נמצא הארגון של הקמפיין. נסו לרענן את הדף.'); return }

    const row = {
      campaign_id: campaignId,
      org_id: camp.org_id,
      name: form.name,
      slug: cleanSlug(form.slug) || randomSlug(),
      goal_amount: Number(form.goal_amount) || 0,
      manager_name: form.manager_name || null,
      manager_phone: form.manager_phone || null,
    }
    // Per-group default language; retry without it if the column isn't present yet.
    const lang = form.default_lang === 'en' ? 'en' : 'he'
    let { error } = await supabase.from('groups').insert({ ...row, default_lang: lang })
    if (error && /default_lang/i.test(error.message)) {
      ({ error } = await supabase.from('groups').insert(row))
    }
    if (error) {
      setLoading(false)
      alert(/duplicate|unique/i.test(error.message) ? 'כתובת הקבוצה כבר תפוסה. בחרו כתובת אחרת.' : 'יצירת הקבוצה נכשלה: ' + error.message)
      return
    }

    setForm({ name: '', slug: randomSlug(), goal_amount: '', manager_name: '', manager_phone: '', default_lang: 'he' })
    setShowForm(false)
    setLoading(false)
    load()
    revalidatePublic()
  }

  const withPhone = groups.filter(g => g.manager_phone)

  // Commitments overview: sum of group goals (the total committed) vs what was
  // actually raised, and each group ranked by % of its own personal goal.
  const totalCommit = groups.reduce((s, g) => s + (g.goal_amount || 0), 0)
  const totalRaised = groups.reduce((s, g) => s + (g.raised_amount || 0), 0)
  const overallPct = totalCommit > 0 ? Math.round((totalRaised / totalCommit) * 100) : 0
  const ranked = groups
    .filter(g => (g.goal_amount || 0) > 0)
    .map(g => ({ id: g.id, name: g.name, pct: Math.round(((g.raised_amount || 0) / g.goal_amount) * 100) }))
    .sort((a, b) => b.pct - a.pct)
  const strong = ranked.slice(0, 3)
  const weak = ranked.slice(-3).reverse()

  // Manager-facing search + sort over the group list.
  const groupPct = (g: Group) => (g.goal_amount || 0) > 0 ? (g.raised_amount || 0) / g.goal_amount : 0
  const q = groupSearch.trim().toLowerCase()
  const visibleGroups = groups
    .filter(g => !q || `${g.name} ${g.manager_name || ''} ${g.slug || ''}`.toLowerCase().includes(q))
    .sort((a, b) => {
      switch (sortBy) {
        case 'amount_desc': return (b.raised_amount || 0) - (a.raised_amount || 0)
        case 'amount_asc': return (a.raised_amount || 0) - (b.raised_amount || 0)
        case 'pct_desc': return groupPct(b) - groupPct(a)
        case 'pct_asc': return groupPct(a) - groupPct(b)
        default: return 0
      }
    })

  return (
    <div className="max-w-2xl mx-auto space-y-5" dir="rtl">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-xl font-bold text-gray-900">קבוצות גיוס</h1>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setShowWelcome(true)}
            title="ערוך את ההודעה שנשלחת למקים קבוצה דרך האתר"
            className="inline-flex items-center gap-1.5 text-sm font-medium border border-gray-200 hover:border-blue-300 hover:text-blue-600 text-gray-600 px-3 py-2 rounded-xl transition-colors"
          >
            <MessageSquare className="w-4 h-4" />
            הודעת פתיחה
          </button>
          {withPhone.length > 0 && (
            <button
              onClick={() => setBulkSms(true)}
              className="inline-flex items-center gap-1.5 text-sm font-medium border border-gray-200 hover:border-blue-300 hover:text-blue-600 text-gray-600 px-3 py-2 rounded-xl transition-colors"
            >
              <Send className="w-4 h-4" />
              SMS לכולם
            </button>
          )}
          <button
            onClick={toggleForm}
            className="inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-4 py-2 rounded-xl transition-colors"
          >
            + קבוצה חדשה
          </button>
        </div>
      </div>

      {/* Pre-launch share link - community opens their own groups before launch */}
      <JoinLinkCard slug={campaignInfo?.campaign_slug} />

      {/* Create form */}
      {showForm && (
        <div className="bg-white border border-gray-200 rounded-2xl p-5 space-y-4">
          <h2 className="font-bold text-gray-800">קבוצה חדשה</h2>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>שם הקבוצה</Label>
                <Input value={form.name} onChange={e => set('name', e.target.value)} required />
              </div>
              <div className="space-y-1">
                <Label>כתובת (slug)</Label>
                <Input value={form.slug} onChange={e => set('slug', e.target.value)} dir="ltr" required />
                <p className="text-[11px] text-gray-400">ברירת מחדל: מספר אקראי. אפשר לשנות לכתובת קריאה (עברית/אנגלית).</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>יעד גיוס (₪) *</Label>
                <Input type="number" value={form.goal_amount} onChange={e => set('goal_amount', e.target.value)} dir="ltr" required min="1" />
              </div>
              <div className="space-y-1">
                <Label>שפת הקבוצה</Label>
                <div className="grid grid-cols-2 gap-2">
                  {([['he', 'עברית'], ['en', 'English']] as const).map(([val, lbl]) => (
                    <button key={val} type="button" onClick={() => set('default_lang', val)}
                      className={`rounded-xl border py-2 text-sm font-bold transition-colors ${form.default_lang === val ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-gray-200 text-gray-500 hover:border-gray-300'}`}>
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>ראש קבוצה</Label>
                <Input value={form.manager_name} onChange={e => set('manager_name', e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>טלפון</Label>
                <Input type="tel" value={form.manager_phone} onChange={e => set('manager_phone', e.target.value)} dir="ltr" />
              </div>
            </div>
            <div className="flex gap-2">
              <button type="submit" disabled={loading}
                className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold px-4 py-2.5 rounded-xl text-sm transition-colors">
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                {loading ? 'יוצר...' : 'צור קבוצה'}
              </button>
              <button type="button" onClick={() => setShowForm(false)}
                className="px-4 py-2.5 rounded-xl border border-gray-200 text-gray-500 hover:bg-gray-50 text-sm font-medium transition-colors">
                ביטול
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Groups list */}
      {/* Commitments overview */}
      {groups.length > 0 && (
        <div className="space-y-3">
          <div className="bg-white border border-gray-200 rounded-2xl p-4">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div>
                <div className="text-[11px] text-gray-400">סה״כ התחייבויות</div>
                <div className="text-base sm:text-lg font-black text-gray-900">₪{totalCommit.toLocaleString('he-IL')}</div>
              </div>
              <div>
                <div className="text-[11px] text-gray-400">גויס דרך הקבוצות</div>
                <div className="text-base sm:text-lg font-black text-green-600">₪{totalRaised.toLocaleString('he-IL')}</div>
              </div>
              <div>
                <div className="text-[11px] text-gray-400">אחוז השגה</div>
                <div className="text-base sm:text-lg font-black text-blue-600">{overallPct}%</div>
              </div>
            </div>
            <div className="mt-3 h-2 bg-gray-100 rounded-full overflow-hidden">
              <div className="h-full bg-blue-500 rounded-full transition-all" style={{ width: `${Math.min(100, overallPct)}%` }} />
            </div>
            <p className="text-[11px] text-gray-400 text-center mt-2">
              סה״כ שגויס בקמפיין (כולל תרומות ישירות): <span className="font-bold text-gray-600">₪{campaignTotal.toLocaleString('he-IL')}</span>
            </p>
          </div>

          {ranked.length > 1 && (
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="min-w-0 bg-white border border-gray-200 rounded-2xl p-4">
                <div className="flex items-center gap-1.5 text-sm font-bold text-green-700 mb-2">
                  <TrendingUp className="w-4 h-4" /> החזקים ביותר
                </div>
                <ul className="space-y-1.5">
                  {strong.map(g => (
                    <li key={g.id} className="flex items-center justify-between gap-2 text-sm">
                      <span className="min-w-0 truncate text-gray-700">{g.name}</span>
                      <span className="font-bold text-green-600 shrink-0">{g.pct}%</span>
                    </li>
                  ))}
                </ul>
              </div>
              {ranked.length > 3 && (
                <div className="bg-white border border-gray-200 rounded-2xl p-4">
                  <div className="flex items-center gap-1.5 text-sm font-bold text-amber-700 mb-2">
                    <TrendingDown className="w-4 h-4" /> טעונים חיזוק
                  </div>
                  <ul className="space-y-1.5">
                    {weak.map(g => (
                      <li key={g.id} className="flex items-center justify-between gap-2 text-sm">
                        <span className="min-w-0 truncate text-gray-700">{g.name}</span>
                        <span className="font-bold text-amber-600 shrink-0">{g.pct}%</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* חיפוש + מיון */}
      {groups.length > 0 && (
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" aria-hidden />
            <input
              value={groupSearch}
              onChange={e => setGroupSearch(e.target.value)}
              placeholder="חיפוש קבוצה / ראש קבוצה…"
              aria-label="חיפוש קבוצות"
              className="w-full border border-gray-200 rounded-xl pr-9 pl-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-400"
            />
          </div>
          <select
            value={sortBy}
            onChange={e => setSortBy(e.target.value as typeof sortBy)}
            aria-label="מיון קבוצות"
            className="border border-gray-200 rounded-xl px-3 py-2 text-sm text-gray-700 bg-white outline-none focus:ring-2 focus:ring-blue-400"
          >
            <option value="default">מיון: ברירת מחדל</option>
            <option value="amount_desc">סכום: גבוה לנמוך</option>
            <option value="amount_asc">סכום: נמוך לגבוה</option>
            <option value="pct_desc">קרוב ליעד: גבוה לנמוך</option>
            <option value="pct_asc">קרוב ליעד: נמוך לגבוה</option>
          </select>
        </div>
      )}

      <div className="space-y-3">
        {groups.length === 0 && (
          <div className="text-center py-14 text-gray-400">
            <p className="text-4xl mb-3"></p>
            <p>אין קבוצות עדיין</p>
          </div>
        )}
        {groups.length > 0 && visibleGroups.length === 0 && (
          <div className="text-center py-10 text-gray-400 text-sm">לא נמצאו קבוצות התואמות לחיפוש</div>
        )}

        {visibleGroups.map((g) => {
          const pct = g.goal_amount > 0 ? Math.min(100, Math.round((g.raised_amount / g.goal_amount) * 100)) : 0
          const groupUrl = campaignInfo ? `https://kafool.com/${campaignInfo.campaign_slug}/${g.slug}` : null

          return (
            <div key={g.id} className="bg-white border border-gray-200 rounded-2xl p-4 hover:border-gray-300 transition-colors">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 sm:gap-3">
                <div className="flex items-start gap-3 sm:flex-1 min-w-0">
                  {g.image_url && (
                    <img src={g.image_url} alt="" className="w-11 h-11 rounded-full object-cover shrink-0 border border-gray-100" />
                  )}
                  <div className="flex-1 min-w-0">
                  <div className="font-semibold text-gray-900">{g.name}</div>
                  {g.manager_name && (
                    <div className="text-sm text-gray-500 mt-0.5">
                      ראש קבוצה: {g.manager_name}
                      {g.manager_phone && <span className="text-gray-400 mr-2" dir="ltr">{g.manager_phone}</span>}
                    </div>
                  )}
                  {groupUrl && (
                    <a href={groupUrl} target="_blank" rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-blue-500 hover:underline mt-1">
                      {campaignInfo?.campaign_slug}/{g.slug}
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0 max-sm:justify-between max-sm:[&>*]:min-h-10 max-sm:[&>*]:min-w-10 max-sm:[&>*]:inline-flex max-sm:[&>*]:items-center max-sm:[&>*]:justify-center">
                  <GroupSmsButton group={g} campaignInfo={campaignInfo} />
                  <button
                    onClick={() => setEditGroup(g)}
                    title="ערוך קבוצה"
                    className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-700 transition-colors"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <Link
                    href={`/campaigns/${campaignId}/groups/${g.id}/customize`}
                    title="התאמה אישית - באנרים, כפתורים, אודות וצבע לדף הקבוצה"
                    className="p-1.5 rounded-lg text-gray-400 hover:bg-purple-50 hover:text-purple-600 transition-colors"
                  >
                    <Palette className="w-4 h-4" />
                  </Link>
                  <button
                    onClick={() => setDeleteGroup(g)}
                    title="מחק קבוצה"
                    className="p-1.5 rounded-lg text-gray-400 hover:bg-red-50 hover:text-red-600 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                  {groupUrl && (
                    <a href={groupUrl} target="_blank" rel="noopener noreferrer"
                      title="פתח דף קבוצה"
                      className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-100 hover:text-blue-600 transition-colors">
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  )}
                </div>
              </div>

              {/* Progress */}
              <div className="mt-3 space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-gray-500">₪{(g.raised_amount || 0).toLocaleString('he-IL')}</span>
                  <span className="font-semibold text-blue-600">₪{(g.goal_amount || 0).toLocaleString('he-IL')} יעד</span>
                </div>
                <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                  <div className="h-full bg-blue-500 rounded-full transition-all" style={{ width: `${pct}%` }} />
                </div>
                <div className="text-[10px] text-gray-400">{pct}%</div>
              </div>
            </div>
          )
        })}
      </div>

      {/* Edit modal */}
      {editGroup && (
        <EditModal group={editGroup} onClose={() => setEditGroup(null)} onSaved={() => { load(); revalidatePublic() }} />
      )}

      {/* Delete modal */}
      {deleteGroup && (
        <DeleteModal group={deleteGroup} onClose={() => setDeleteGroup(null)} onDeleted={() => { load(); revalidatePublic() }} />
      )}

      {/* Bulk SMS modal */}
      {bulkSms && (
        <BulkSmsModal groups={groups} campaignInfo={campaignInfo} onClose={() => setBulkSms(false)} />
      )}

      {/* Welcome SMS modal */}
      {showWelcome && (
        <WelcomeSmsModal
          campaignId={campaignId}
          campaignInfo={campaignInfo}
          initialValue={welcomeSms}
          onClose={() => setShowWelcome(false)}
          onSaved={setWelcomeSms}
        />
      )}
    </div>
  )
}
