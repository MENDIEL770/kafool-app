'use client'

import { useCallback, useEffect, useImperativeHandle, useState, type Ref } from 'react'
import { Check } from 'lucide-react'
import { PaymentGuide, WebhookField, type CredentialsHandle } from './providers'

// Per-org Stripe connection (foreign-currency donations). Secret keys are
// write-only: we never read them back, only whether they're set.
export default function StripeConnectCard({ campaignId, ref, onStatus }: { campaignId?: string; ref?: Ref<CredentialsHandle>; onStatus?: (ready: boolean) => void }) {
  const api = `/api/org/stripe${campaignId ? `?campaignId=${campaignId}` : ''}`
  const [loaded, setLoaded] = useState(false)
  const [connected, setConnected] = useState(false)
  const [hasWebhook, setHasWebhook] = useState(false)
  const [hasPublishable, setHasPublishable] = useState(false)
  const [webhookUrl, setWebhookUrl] = useState('')
  const [secretKey, setSecretKey] = useState('')
  const [webhookSecret, setWebhookSecret] = useState('')
  const [publishableKey, setPublishableKey] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const loadStatus = useCallback(async () => {
    try {
      const r = await fetch(api)
      const d = await r.json()
      setConnected(!!d.connected)
      setHasWebhook(!!d.hasWebhook)
      setHasPublishable(!!d.hasPublishable)
      setWebhookUrl(d.webhookUrl || '')
      setLoaded(true)
      onStatus?.(!!(d.connected && d.hasPublishable && d.hasWebhook))
    } catch { /* ignore */ }
  }, [api, onStatus])
  useEffect(() => { loadStatus() }, [loadStatus])
  // All three keys are needed: without the signing secret donations aren't recorded.
  const ready = connected && hasPublishable && hasWebhook

  async function save(): Promise<boolean> {
    setSaving(true); setError(null); setSaved(false)
    try {
      const payload: Record<string, string> = {}
      if (secretKey.trim()) payload.secretKey = secretKey.trim()
      if (webhookSecret.trim()) payload.webhookSecret = webhookSecret.trim()
      if (publishableKey.trim()) payload.publishableKey = publishableKey.trim()
      if (Object.keys(payload).length === 0) { setSaving(false); return true }
      const r = await fetch(api, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
      })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) { setError(d.error || 'השמירה נכשלה'); setSaving(false); return false }
      setSecretKey(''); setWebhookSecret(''); setPublishableKey(''); setSaved(true)
      await loadStatus()
      setTimeout(() => setSaved(false), 2500)
      setSaving(false)
      return true
    } catch {
      setError('השמירה נכשלה')
    }
    setSaving(false)
    return false
  }
  useImperativeHandle(ref, () => ({ save }))

  return (
    <div className={campaignId ? 'space-y-4' : 'bg-white rounded-2xl border border-gray-100 p-4 sm:p-6 space-y-4'} dir="rtl">
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-base font-bold text-gray-900 flex items-center gap-2">
          המפתחות של Stripe
        </h3>
        <span className={`shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full ${ready ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-500'}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${ready ? 'bg-emerald-500' : 'bg-gray-300'}`} />
          {ready ? 'מחובר' : connected ? 'חסר מפתח' : 'לא מחובר'}
        </span>
      </div>
      {loaded && <PaymentGuide provider="stripe" open={!ready} />}

      <div className="space-y-3">
        <div className="space-y-1">
          <label className="text-sm font-medium text-gray-600">מפתח סודי (Secret key)</label>
          <input
            type="password"
            value={secretKey}
            onChange={e => setSecretKey(e.target.value)}
            dir="ltr"
            placeholder={connected ? '•••••••••• (שמור - הזן חדש כדי להחליף)' : 'sk_live_...'}
            className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-400"
          />
        </div>
        <div className="space-y-1">
          <label className="text-sm font-medium text-gray-600">סוד Webhook (Signing secret)</label>
          <input
            type="password"
            value={webhookSecret}
            onChange={e => setWebhookSecret(e.target.value)}
            dir="ltr"
            placeholder={hasWebhook ? '•••••••••• (שמור - הזן חדש כדי להחליף)' : 'whsec_...'}
            className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-400"
          />
        </div>
        <div className="space-y-1">
          <label className="text-sm font-medium text-gray-600">מפתח ציבורי (Publishable key)</label>
          <input
            type="text"
            value={publishableKey}
            onChange={e => setPublishableKey(e.target.value)}
            dir="ltr"
            placeholder={hasPublishable ? '•••••••••• (שמור - הזן חדש כדי להחליף)' : 'pk_live_...'}
            className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-400"
          />
          <p className="text-[11px] text-gray-400">ציבורי (לא סודי) - נדרש כדי לטעון את דף התשלום בתוך האתר.</p>
        </div>
      </div>

      <WebhookField url={webhookUrl} where="מדביקים ב-Stripe, תחת Developers ואז Webhooks. אירועים: checkout.session.completed ו-invoice.paid." />

      {error && <div className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-xl px-4 py-2.5">{error}</div>}

      {!campaignId && <button
        type="button"
        onClick={save}
        disabled={saving || (!secretKey.trim() && !webhookSecret.trim() && !publishableKey.trim())}
        className="w-full py-3 rounded-2xl font-bold text-white text-sm transition-all flex items-center justify-center gap-2 disabled:opacity-50"
        style={{ background: 'linear-gradient(135deg, #635bff, #4f46e5)' }}
      >
        {saved ? <><Check className="w-4 h-4" /> נשמר!</> : saving ? 'שומר...' : 'שמירת המפתחות של Stripe'}
      </button>}
    </div>
  )
}
