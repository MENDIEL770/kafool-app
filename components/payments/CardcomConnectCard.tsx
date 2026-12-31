'use client'

import { useCallback, useEffect, useImperativeHandle, useState, type Ref } from 'react'
import { CalendarClock, Check, ReceiptText, RefreshCw } from 'lucide-react'
import { ApplePayLogo, BitLogo, GoogleG } from '@/components/ui/PayLogos'
import type { CardcomMethods } from '@/lib/cardcom/methods'
import { PaymentGuide, WebhookField, type CredentialsHandle } from './providers'

const METHODS: { key: keyof CardcomMethods; label: string; note: string; icon: React.ReactNode }[] = [
  { key: 'hok', label: 'הוראת קבע', note: 'דורש במסוף: אסימונים + הוראות קבע', icon: <RefreshCw className="w-5 h-5 text-blue-600" /> },
  { key: 'bit', label: 'ביט', note: 'דורש ביט פעיל במסוף', icon: <BitLogo className="w-6 h-6" /> },
  { key: 'apple_pay', label: 'Apple Pay', note: 'מוצג רק במכשירי אפל', icon: <ApplePayLogo className="w-8 text-black" /> },
  { key: 'google_pay', label: 'Google Pay', note: 'דורש Google Pay פעיל במסוף', icon: <GoogleG className="w-5 h-5" /> },
  { key: 'future_date', label: 'בחירת תאריך חיוב', note: 'דורש במסוף: אסימונים + הוראות קבע', icon: <CalendarClock className="w-5 h-5 text-blue-600" /> },
  { key: 'receipt', label: 'קבלה אוטומטית', note: 'דורש מודול מסמכים; סוג הקבלה נקבע בקארדקום', icon: <ReceiptText className="w-5 h-5 text-blue-600" /> },
]

// Per-org CardCom connection. Terminal is a plain identifier; API name + password
// are write-only (encrypted server-side), we only report whether they're set.
// Inside a campaign (campaignId) it saves with the campaign's own button, and never
// switches the whole organization over to CardCom.
export default function CardcomConnectCard({ campaignId, ref, onStatus }: { campaignId?: string; ref?: Ref<CredentialsHandle>; onStatus?: (ready: boolean) => void }) {
  const api = `/api/org/cardcom${campaignId ? `?campaignId=${campaignId}` : ''}`
  const [loaded, setLoaded] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [terminal, setTerminal] = useState('')
  const [apiName, setApiName] = useState('')
  const [apiPassword, setApiPassword] = useState('')
  const [hasApiName, setHasApiName] = useState(false)
  const [hasApiPassword, setHasApiPassword] = useState(false)
  const [active, setActive] = useState(false)
  const [methods, setMethods] = useState<CardcomMethods>({ hok: false, bit: false, apple_pay: false, google_pay: false, future_date: false, receipt: false })
  const [webhookUrl, setWebhookUrl] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const loadStatus = useCallback(async () => {
    try {
      const d = await fetch(api).then(r => r.json())
      setTerminal(d.terminal || '')
      setHasApiName(!!d.hasApiName)
      setHasApiPassword(!!d.hasApiPassword)
      setActive(!!d.active)
      if (d.methods) setMethods(d.methods)
      setWebhookUrl(d.webhookUrl || '')
      setDirty(false)
      setLoaded(true)
      onStatus?.(!!(d.terminal && d.hasApiName))
    } catch { /* ignore */ }
  }, [api, onStatus])
  useEffect(() => { loadStatus() }, [loadStatus])
  const connected = hasApiName && !!terminal && (!!campaignId || active)

  async function save(): Promise<boolean> {
    setSaving(true); setError(null); setSaved(false)
    try {
      const payload: Record<string, string | boolean | CardcomMethods> = { terminal: terminal.trim(), methods, ...(campaignId ? {} : { active: true }) }
      if (apiName.trim()) payload.apiName = apiName.trim()
      if (apiPassword.trim()) payload.apiPassword = apiPassword.trim()
      const r = await fetch(api, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) { setError(d.error || 'השמירה נכשלה'); setSaving(false); return false }
      setApiPassword(''); setApiName(''); setSaved(true)
      await loadStatus()
      setTimeout(() => setSaved(false), 2500)
      setSaving(false)
      return true
    } catch { setError('השמירה נכשלה') }
    setSaving(false)
    return false
  }
  useImperativeHandle(ref, () => ({ save: async () => (dirty ? save() : true) }))

  return (
    <div className={campaignId ? 'space-y-4' : 'bg-white rounded-2xl border border-gray-100 p-4 sm:p-6 space-y-4'} dir="rtl" onChange={() => setDirty(true)}>
      <div className="flex items-center justify-between">
        <h3 className="text-base font-bold text-gray-900 flex items-center gap-2">פרטי המסוף בקארדקום</h3>
        <span className={`inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full ${connected ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-500'}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${connected ? 'bg-emerald-500' : 'bg-gray-300'}`} />
          {connected ? 'מחובר' : 'לא מחובר'}
        </span>
      </div>
      {loaded && <PaymentGuide provider="cardcom" open={!connected} />}
      {campaignId && <p className="text-xs leading-relaxed text-gray-600">המסוף נשמר לארגון, ורק קמפיינים שבחרתם בהם קארדקום ישתמשו בו.</p>}

      <div className="space-y-3">
        <div className="space-y-1">
          <label className="text-sm font-medium text-gray-600">מספר מסוף (Terminal)</label>
          <input type="text" value={terminal} onChange={e => setTerminal(e.target.value.replace(/[^\d]/g, ''))} dir="ltr" placeholder="1000" className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-400" />
        </div>
        <div className="space-y-1">
          <label className="text-sm font-medium text-gray-600">שם API (ApiName)</label>
          <input type="password" value={apiName} onChange={e => setApiName(e.target.value)} dir="ltr" placeholder={hasApiName ? '•••••••• (שמור - הזן חדש כדי להחליף)' : 'ApiName'} className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-400" />
        </div>
        <div className="space-y-1">
          <label className="text-sm font-medium text-gray-600">סיסמת API (ApiPassword) - לבדיקה שהחיובים החודשיים עברו</label>
          <input type="password" value={apiPassword} onChange={e => setApiPassword(e.target.value)} dir="ltr" placeholder={hasApiPassword ? '•••••••• (שמור - הזן חדש כדי להחליף)' : 'ApiPassword (אופציונלי)'} className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-400" />
        </div>
      </div>

      <fieldset className="space-y-2 min-w-0">
        <legend className="text-sm font-medium text-gray-600">אפשרויות נוספות שיוצגו לתורם</legend>
        <p className="text-[11px] text-gray-500">אשראי מוצג תמיד. סמנו רק מה שקארדקום אישרו שפעיל במסוף.</p>
        <div className="grid sm:grid-cols-2 gap-2">
          {METHODS.map(m => (
            <label key={m.key} className="flex items-center gap-3 min-h-14 rounded-xl border border-gray-200 px-3 py-2 cursor-pointer">
              <input type="checkbox" checked={methods[m.key]} onChange={e => setMethods(p => ({ ...p, [m.key]: e.target.checked }))} className="w-5 h-5 accent-blue-600 shrink-0" />
              <span className="flex-1 min-w-0">
                <span className="block text-sm font-bold text-gray-800">{m.label}</span>
                <span className="block text-[11px] text-gray-500">{m.note}</span>
              </span>
              <span className="w-8 flex justify-center shrink-0">{m.icon}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <WebhookField url={webhookUrl} where="בתרומה רגילה היא נשלחת לבד. כדי לקבל עדכון על חיובים חודשיים מדביקים אותה בקארדקום: הגדרות ← הוראת קבע ← הגדרות כלליות ← דיווח למערכת חיצונית." />

      {error && <div className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-xl px-4 py-2.5">{error}</div>}

      {!campaignId && <button type="button" onClick={save} disabled={saving || !terminal.trim() || (!hasApiName && !apiName.trim())} className="w-full py-3 rounded-2xl font-bold text-white text-sm transition-all flex items-center justify-center gap-2 disabled:opacity-50 bg-blue-600 hover:bg-blue-700">
        {saved ? <><Check className="w-4 h-4" /> נשמר!</> : saving ? 'שומר...' : 'שמירה והפעלה לכל הארגון'}
      </button>}
    </div>
  )
}
