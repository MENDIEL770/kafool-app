'use client'

import { useEffect, useState } from 'react'
import { MessageCircle, CheckCircle2, XCircle, Send, RefreshCw, Settings2, Loader2 } from 'lucide-react'

type Status = {
  provider: string | null
  state: string
  number: string
  webhookToken: boolean
  sms: boolean
  week: { sent: number; failed: number; sms: number }
}

// GreenAPI stateInstance → Hebrew label + whether it can send.
const STATE: Record<string, { label: string; ok: boolean }> = {
  authorized: { label: 'מחובר ושולח', ok: true },
  notAuthorized: { label: 'לא מחובר — צריך לסרוק QR ב-Green API', ok: false },
  blocked: { label: 'המספר חסום בוואטסאפ', ok: false },
  suspended: { label: 'הגבלה זמנית מוואטסאפ', ok: false },
  yellowCard: { label: 'הגבלה זמנית מוואטסאפ', ok: false },
  starting: { label: 'מופעל מחדש (עד כ-5 דקות)', ok: false },
  sleepMode: { label: 'הטלפון כבוי', ok: false },
  'not-configured': { label: 'לא הוגדר — חסרים פרטי Green API ב-Vercel', ok: false },
}

export default function WhatsAppClient() {
  const [st, setSt] = useState<Status | null>(null)
  const [loading, setLoading] = useState(true)
  const [featureOn, setFeatureOn] = useState(true)
  const [toggling, setToggling] = useState(false)
  const [delay, setDelay] = useState('10')
  const [setupBusy, setSetupBusy] = useState(false)
  const [setupMsg, setSetupMsg] = useState<{ ok: boolean; msg: string } | null>(null)
  const [to, setTo] = useState('')
  const [testing, setTesting] = useState(false)
  const [testMsg, setTestMsg] = useState<{ ok: boolean; msg: string } | null>(null)
  // full sample: donor thank-you → share (with image) → ambassador
  const [demo, setDemo] = useState({ kind: 'hok' as 'one_time' | 'hok', anonymous: false, donorPhone: '', ambassadorPhone: '', ambassadorName: '', donorName: '', monthly: '350', months: '12', campaignSlug: 'einav', imageUrl: 'https://www.kafool.com/marketing/einav.jpg' })
  const [demoBusy, setDemoBusy] = useState(false)
  const [demoMsg, setDemoMsg] = useState<{ ok: boolean; msg: string } | null>(null)

  async function sendDemo() {
    setDemoBusy(true); setDemoMsg(null)
    try {
      const res = await fetch('/api/super-admin/whatsapp/demo', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...demo, monthly: Number(demo.monthly), months: Number(demo.months) }),
      })
      const d = await res.json().catch(() => ({})) as { error?: string; results?: { label: string; ok: boolean; error?: string }[] }
      setDemoMsg(d.results
        ? { ok: d.results.every(r => r.ok), msg: d.results.map(r => `${r.ok ? '✓' : '✗'} ${r.label}${r.error ? ` (${r.error})` : ''}`).join(' · ') }
        : { ok: false, msg: d.error || 'השליחה נכשלה' })
    } catch { setDemoMsg({ ok: false, msg: 'השליחה נכשלה' }) }
    setDemoBusy(false)
  }

  const load = () => fetch('/api/super-admin/whatsapp/status').then(x => x.json())
    .then(r => { if (!r.error) setSt(r) }).catch(() => {}).finally(() => setLoading(false))
  const refresh = () => { setLoading(true); load() }

  useEffect(() => {
    fetch('/api/super-admin/whatsapp/status').then(x => x.json())
      .then(r => { if (!r.error) setSt(r) }).catch(() => {}).finally(() => setLoading(false))
    fetch('/api/super-admin/whatsapp/settings').then(r => r.json()).then(d => { if (d && !d.error) setFeatureOn(d.featureEnabled !== false) }).catch(() => {})
  }, [])

  async function toggleFeature() {
    const next = !featureOn
    setToggling(true); setFeatureOn(next)
    try {
      const r = await fetch('/api/super-admin/whatsapp/settings', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ feature_enabled: next }),
      }).then(x => x.json())
      if (r.error) setFeatureOn(!next)
    } catch { setFeatureOn(!next) }
    setToggling(false)
  }

  async function setup() {
    setSetupBusy(true); setSetupMsg(null)
    try {
      const res = await fetch('/api/super-admin/whatsapp/status', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ delaySec: Number(delay) }),
      })
      const d = await res.json().catch(() => ({}))
      setSetupMsg(res.ok ? { ok: true, msg: `הוגדר: ${d.delaySec} שניות בין הודעות, ודיווח על הודעות שלא הגיעו. המספר יופעל מחדש תוך כמה דקות.` } : { ok: false, msg: d.error || 'ההגדרה נכשלה' })
    } catch { setSetupMsg({ ok: false, msg: 'ההגדרה נכשלה' }) }
    setSetupBusy(false)
  }

  async function sendTest() {
    if (!to.trim()) return
    setTesting(true); setTestMsg(null)
    try {
      const res = await fetch('/api/super-admin/whatsapp/test', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ to: to.trim() }),
      })
      const d = await res.json().catch(() => ({}))
      setTestMsg(res.ok ? { ok: true, msg: 'נשלח! בדקו את הוואטסאפ.' } : { ok: false, msg: d.error || 'השליחה נכשלה' })
    } catch { setTestMsg({ ok: false, msg: 'השליחה נכשלה' }) }
    setTesting(false)
  }

  const state = st ? (STATE[st.state] || { label: st.state, ok: false }) : null
  const card = 'bg-white rounded-2xl border border-gray-100 shadow-sm p-5'
  const field = 'w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-emerald-400'
  const note = (m: { ok: boolean; msg: string }) => (
    <div className={`mt-3 text-sm rounded-xl px-3 py-2 ${m.ok ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' : 'bg-red-50 text-red-700 border border-red-100'}`}>{m.msg}</div>
  )

  return (
    <div className="space-y-5" dir="rtl">
      <div>
        <h1 className="text-2xl font-black text-gray-900 flex items-center gap-2">
          <span className="w-10 h-10 rounded-2xl bg-emerald-500 text-white flex items-center justify-center"><MessageCircle className="w-5 h-5" /></span>
          וואטסאפ המערכת
        </h1>
        <p className="text-sm text-gray-400 mt-1">כל ההודעות של כל המוסדות יוצאות ממספר אחד של כפול. תורם בלי וואטסאפ, או כשהמספר מנותק, מקבל SMS במקום.</p>
      </div>

      {/* Connection state of the platform number */}
      <div className={`rounded-2xl border p-4 flex items-center justify-between gap-3 ${state?.ok ? 'bg-emerald-50 border-emerald-100' : 'bg-amber-50 border-amber-100'}`}>
        <div className="flex items-center gap-3">
          {loading ? <Loader2 className="w-6 h-6 animate-spin text-gray-400" /> : state?.ok ? <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" /> : <XCircle className="w-6 h-6 text-amber-600 shrink-0" />}
          <div>
            <div className="font-bold text-gray-900">המספר <span dir="ltr">{st?.number || '…'}</span></div>
            <div className="text-xs text-gray-500">{state?.label || 'בודק…'}</div>
          </div>
        </div>
        <button onClick={refresh} className="kf-tap text-gray-400 hover:text-gray-700" aria-label="רענון"><RefreshCw className="w-4 h-4" /></button>
      </div>

      {st && (
        <div className="grid grid-cols-3 gap-2 sm:gap-3 text-center">
          {[['נשלחו בוואטסאפ', st.week.sent], ['נכשלו', st.week.failed], ['נשלחו ב-SMS', st.week.sms]].map(([l, n]) => (
            <div key={l as string} className={`${card} max-sm:!px-1.5 max-sm:!py-3`}><div className="text-2xl font-black text-gray-900 tabular-nums">{n}</div><div className="text-[11px] text-gray-400">{l}<br className="sm:hidden" /><span className="max-sm:hidden"> · </span>7 ימים</div></div>
          ))}
        </div>
      )}

      {/* Global on/off */}
      <div className={`${card} flex items-center justify-between gap-4`}>
        <div>
          <h2 className="font-bold text-gray-900">שליחת הודעות לכל המוסדות</h2>
          <p className="text-xs text-gray-400 mt-0.5">{featureOn ? 'פעיל: נשלחות הודעות בכל הקמפיינים.' : 'כבוי: לא נשלח וואטסאפ וגם לא SMS גיבוי.'}</p>
        </div>
        <button onClick={toggleFeature} disabled={toggling} role="switch" aria-checked={featureOn}
          className={`relative w-14 h-8 rounded-full transition-colors shrink-0 disabled:opacity-50 ${featureOn ? 'bg-emerald-500' : 'bg-gray-300'}`}>
          <span className={`absolute top-1 w-6 h-6 bg-white rounded-full shadow transition-all ${featureOn ? 'left-1' : 'left-7'}`} />
        </button>
      </div>

      {/* One-click GreenAPI configuration */}
      <div className={card}>
        <h2 className="font-bold text-gray-800 flex items-center gap-2 mb-1"><Settings2 className="w-4 h-4 text-gray-400" /> הגדרת המספר ב-Green API</h2>
        <p className="text-xs text-gray-400 mb-3">קובע כמה שניות בין הודעה להודעה, ומחבר את הדיווח על הודעות שלא הגיעו (בשביל ה-SMS). לוחצים פעם אחת אחרי חיבור המספר.</p>
        {!st?.webhookToken && <p className="text-xs text-amber-700 mb-3">חסר GREENAPI_WEBHOOK_TOKEN ב-Vercel.</p>}
        {st && !st.sms && <p className="text-xs text-amber-700 mb-3">חסר YEMOT_API_KEY — גיבוי ה-SMS לא יעבוד.</p>}
        <div className="flex items-center gap-2">
          <label className="text-xs text-gray-500 whitespace-nowrap">שניות בין הודעות:</label>
          <input type="number" min={1} max={300} value={delay} onChange={e => setDelay(e.target.value)} dir="ltr" className="w-20 rounded-xl border border-gray-200 px-3 py-2 text-sm" />
          <button onClick={setup} disabled={setupBusy || !st?.webhookToken || st?.provider !== 'green'} className="shrink-0 whitespace-nowrap bg-gray-900 text-white text-sm font-bold px-4 py-2 rounded-xl disabled:opacity-40">
            {setupBusy ? 'מגדיר…' : 'החל הגדרות'}
          </button>
        </div>
        {setupMsg && note(setupMsg)}
      </div>

      {/* Test send */}
      <div className={card}>
        <h2 className="font-bold text-gray-800 mb-1">הודעת בדיקה</h2>
        <p className="text-xs text-gray-400 mb-3">שולח הודעת בדיקה ממספר המערכת (בלי גיבוי SMS).</p>
        <div className="flex gap-2">
          <input value={to} onChange={e => setTo(e.target.value)} dir="ltr" placeholder="0501234567" className={field} />
          <button onClick={sendTest} disabled={testing || !to.trim()} className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold px-4 py-2.5 rounded-xl disabled:opacity-50 whitespace-nowrap">
            <Send className="w-4 h-4" /> {testing ? 'שולח…' : 'שלח בדיקה'}
          </button>
        </div>
        {testMsg && note(testMsg)}
      </div>

      {/* Full sample of a donation's messages */}
      <div className={card}>
        <h2 className="font-bold text-gray-800 mb-1">דוגמה מלאה של תרומה</h2>
        <p className="text-xs text-gray-400 mb-3">שולח כמו בתרומה אמיתית (בנוסחים של הקמפיין): תודה לתורם, הודעה להעברה עם תמונה, ועדכון לשגריר — עם 8–14 שניות בין הודעה להודעה. לא נרשמת תרומה ואין גיבוי SMS. לוקח עד כחצי דקה.</p>
        <div className="flex gap-2 mb-3" role="radiogroup" aria-label="סוג התרומה">
          {([['one_time', 'תרומה חד״פ'], ['hok', 'הוראת קבע']] as const).map(([k, label]) => (
            <button key={k} type="button" role="radio" aria-checked={demo.kind === k} onClick={() => setDemo(d => ({ ...d, kind: k }))}
              className={`min-h-11 px-4 rounded-xl text-sm font-bold border transition-colors ${demo.kind === k ? 'bg-gray-900 text-white border-gray-900' : 'bg-white text-gray-600 border-gray-200'}`}>
              {label}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {([
            ['donorPhone', 'טלפון התורם', '0501234567', 'ltr'],
            ['ambassadorPhone', 'טלפון השגריר', '0501234567', 'ltr'],
            ['donorName', 'שם התורם', 'ישראל ישראלי', 'rtl'],
            ['ambassadorName', 'שם השגריר', 'הרב משה כהן', 'rtl'],
            ['campaignSlug', 'קמפיין (כתובת)', 'einav', 'ltr'],
            ['monthly', demo.kind === 'hok' ? 'סכום לחודש (₪)' : 'סכום התרומה (₪)', '350', 'ltr'],
            ...(demo.kind === 'hok' ? [['months', 'מספר חודשים (0 = ללא הגבלה)', '12', 'ltr'] as const] : []),
          ] as const).map(([k, label, ph, dir]) => (
            <div key={k} className="space-y-1">
              <label className="text-xs font-semibold text-gray-600">{label}</label>
              <input value={demo[k]} onChange={e => setDemo(d => ({ ...d, [k]: e.target.value }))} dir={dir} placeholder={ph} className={field} />
            </div>
          ))}
          <div className="space-y-1 sm:col-span-2">
            <label className="text-xs font-semibold text-gray-600">תמונה להודעת השיתוף (קישור)</label>
            <input value={demo.imageUrl} onChange={e => setDemo(d => ({ ...d, imageUrl: e.target.value }))} dir="ltr" className={field} />
          </div>
        </div>
        <label className="mt-3 flex items-center gap-2 min-h-11 text-sm text-gray-700 cursor-pointer">
          <input type="checkbox" checked={demo.anonymous} onChange={e => setDemo(d => ({ ...d, anonymous: e.target.checked }))} className="w-5 h-5 accent-emerald-600" />
          תורם אנונימי (השגריר לא יקבל את השם והטלפון)
        </label>
        {Number(demo.monthly) > 0 && (
          <p className="text-xs text-gray-500 mt-2">
            {demo.kind === 'one_time' || Number(demo.months) === 1
              ? `בהודעה: ₪${Number(demo.monthly).toLocaleString('he-IL')}`
              : Number(demo.months) > 0
                ? `בהודעה: ₪${Number(demo.monthly).toLocaleString('he-IL')} לחודש × ${demo.months} חודשים (סה״כ ₪${(Number(demo.monthly) * Number(demo.months)).toLocaleString('he-IL')})`
                : `בהודעה: ₪${Number(demo.monthly).toLocaleString('he-IL')} לחודש (הוראת קבע)`}
          </p>
        )}
        <button onClick={sendDemo} disabled={demoBusy || !demo.donorPhone.trim()} className="mt-3 inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold px-4 py-2.5 rounded-xl disabled:opacity-50">
          {demoBusy ? <><Loader2 className="w-4 h-4 animate-spin" /> שולח… (עד חצי דקה)</> : <><Send className="w-4 h-4" /> שליחת הדוגמה</>}
        </button>
        {demoMsg && note(demoMsg)}
      </div>
    </div>
  )
}
