'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { getClientOrgId } from '@/lib/tenancy-client'
import { Check, ExternalLink } from 'lucide-react'
import StripeConnectCard from '@/components/payments/StripeConnectCard'
import CardcomConnectCard from '@/components/payments/CardcomConnectCard'
import { PaymentGuide, PROVIDER_NAMES, ProviderTiles, StripeTile, WebhookField, WEBHOOKS } from '@/components/payments/providers'

// Generic payment-link fields. Each provider keeps its own copy of these,
// stored in provider-specific DB columns (see COLUMNS below).
const PAYMENT_METHODS = [
  { key: 'one_time',    label: 'תרומה חד"פ',   required: true,  hint: 'קישור לדף תשלום רגיל' },
  { key: 'hok',         label: 'הוראת קבע',    required: false, hint: 'קישור לדף הוראת קבע' },
  { key: 'bit',         label: 'ביט',           required: false, hint: 'קישור לדף תשלום ביט' },
  { key: 'bank',        label: 'העברה בנקאית', required: false, hint: 'קישור לדף העברה בנקאית' },
  { key: 'one_time_en', label: 'תרומה חד"פ — אנגלית', required: false, hint: 'דף תשלום באנגלית לחד"פ — מוצג כשהתורם עובר לאנגלית' },
  { key: 'hok_en',      label: 'הוראת קבע — אנגלית',  required: false, hint: 'דף תשלום באנגלית להו"ק' },
] as const

type PaymentKey = typeof PAYMENT_METHODS[number]['key']
type Provider = 'kesher' | 'nedarim' | 'cardcom'
type UrlProvider = 'kesher' | 'nedarim'   // providers configured via payment-page URLs

// Maps the generic field key → the DB column for each URL-based provider.
const COLUMNS: Record<UrlProvider, Record<PaymentKey, string>> = {
  kesher: {
    one_time: 'kesher_page_url', hok: 'kesher_url_hok', bit: 'kesher_url_bit',
    bank: 'kesher_url_bank', one_time_en: 'kesher_page_url_en', hok_en: 'kesher_url_hok_en',
  },
  nedarim: {
    one_time: 'nedarim_page_url', hok: 'nedarim_url_hok', bit: 'nedarim_url_bit',
    bank: 'nedarim_url_bank', one_time_en: 'nedarim_page_url_en', hok_en: 'nedarim_url_hok_en',
  },
}

const emptyUrls = (): Record<PaymentKey, string> => ({
  one_time: '', hok: '', bit: '', bank: '', one_time_en: '', hok_en: '',
})

export default function KesherSettingsPage() {
  const [loading, setLoading] = useState(false)
  const [saved, setSaved] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [orgId, setOrgId] = useState<string | null>(null)
  // The provider currently in force, as opposed to the one being looked at.
  const [active, setActive] = useState<Provider | ''>('')
  const [stripeOpen, setStripeOpen] = useState(false)
  // '' = no provider chosen yet → the form stays hidden until the user picks one.
  const [provider, setProvider] = useState<Provider | ''>('')
  const [nedarim, setNedarim] = useState({ mosad: '', apiValid: '' })
  // Each provider keeps its own set of links, so switching tabs never mixes them up.
  const [urls, setUrls] = useState<Record<UrlProvider, Record<PaymentKey, string>>>({
    kesher: emptyUrls(),
    nedarim: emptyUrls(),
  })

  useEffect(() => {
    async function load() {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      const { data: profile } = await supabase.from('profiles').select('org_id, role').eq('id', user.id).single()
      const ctxOrgId = getClientOrgId(profile)
      if (!ctxOrgId) return
      setOrgId(ctxOrgId)

      const { data: org } = await supabase
        .from('organizations')
        .select('kesher_page_url, kesher_url_hok, kesher_url_bit, kesher_url_bank, kesher_page_url_en, kesher_url_hok_en, nedarim_page_url, nedarim_url_hok, nedarim_url_bit, nedarim_url_bank, nedarim_page_url_en, nedarim_url_hok_en, payment_provider, nedarim_mosad, nedarim_api_valid')
        .eq('id', ctxOrgId)
        .single()

      if (org) {
        const o = org as Record<string, string>
        const saved = o.payment_provider
        const current = saved === 'kesher' || saved === 'nedarim' || saved === 'cardcom' ? saved : ''
        setProvider(current)
        setActive(current)
        setNedarim({ mosad: o.nedarim_mosad || '', apiValid: o.nedarim_api_valid || '' })
        const fill = (p: UrlProvider): Record<PaymentKey, string> => {
          const out = emptyUrls()
          for (const m of PAYMENT_METHODS) out[m.key] = o[COLUMNS[p][m.key]] || ''
          return out
        }
        setUrls({ kesher: fill('kesher'), nedarim: fill('nedarim') })
      }
    }
    load()
    fetch('/api/org/stripe').then(r => (r.ok ? r.json() : null)).then(d => { if (d?.connected) setStripeOpen(true) }).catch(() => {})
  }, [])

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    if (!orgId || !provider) return
    setLoading(true)
    const supabase = createClient()
    // Persist both providers' columns so each tab keeps its own links.
    const payload: Record<string, string | boolean | null> = {
      payment_provider:  provider,
      nedarim_mosad:     nedarim.mosad.trim() || null,
      nedarim_api_valid: nedarim.apiValid.trim() || null,
      nedarim_active:    provider === 'nedarim',
      kesher_active:     provider === 'kesher',
      cardcom_active:    provider === 'cardcom',
    }
    for (const p of ['kesher', 'nedarim'] as UrlProvider[]) {
      for (const m of PAYMENT_METHODS) {
        payload[COLUMNS[p][m.key]] = urls[p][m.key] || null
      }
    }
    const { error } = await supabase.from('organizations').update(payload).eq('id', orgId)
    setLoading(false)
    if (error) { setSaveError(error.message); return }
    setSaveError(null)
    setActive(provider)
    setSaved(true)
    setTimeout(() => setSaved(false), 3000)
  }

  // URL-based providers connect once a one-time payment URL is set (CardCom manages
  // its own connection state inside its card).
  const isConnected = (provider === 'kesher' || provider === 'nedarim') && !!urls[provider].one_time
  return (
    <div className="max-w-2xl mx-auto space-y-6" dir="rtl">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">חיבור לתשלום</h1>
        <p className="text-sm text-gray-600 mt-1">החיבור של כל הארגון. קמפיינים שלא בחרו ספק משלהם משתמשים בו.</p>
      </div>

      <div className="space-y-3">
        <h2 className="text-base font-bold text-gray-900">דרך מי גובים את התרומות?</h2>
        <ProviderTiles<Provider | ''>
          value={provider}
          onChange={setProvider}
          options={(['kesher', 'nedarim', 'cardcom'] as const).map(key => ({ key, label: PROVIDER_NAMES[key], note: active === key ? '✓ בשימוש עכשיו' : undefined }))}
        />
        <StripeTile on={stripeOpen} onChange={setStripeOpen} label="Stripe לתרומות מחו״ל" note="דולר, אירו או ליש״ט. עובד יחד עם הספק שבחרתם." />
        <p className="text-sm text-gray-600">ג׳אפה מתחברת לכל קמפיין בנפרד: פותחים את הקמפיין ← הגדרות ← תשלומים ומטבעות.</p>
        {active && provider && active !== provider && (
          <p className="rounded-xl bg-amber-50 px-3 py-2.5 text-sm font-semibold text-amber-900">שמירה תעביר מ{PROVIDER_NAMES[active]} ל{PROVIDER_NAMES[provider]} את כל הקמפיינים שמוגדרים &quot;כמו הארגון&quot;. רוצים לשנות רק קמפיין אחד? עושים זאת בהגדרות של אותו קמפיין.</p>
        )}
      </div>

      {/* CardCom — server credentials (its own card, no payment-page URLs) */}
      {provider === 'cardcom' && <CardcomConnectCard />}

      {/* Everything below is for the URL-based providers (Kesher / Nedarim) */}
      {provider && provider !== 'cardcom' && (<>
      {/* Status pill */}
      <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold border ${
        isConnected
          ? 'bg-green-50 border-green-100 text-green-700'
          : 'bg-amber-50 border-amber-100 text-amber-700'
      }`}>
        <span className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500 animate-pulse' : 'bg-amber-400'}`} />
        {isConnected ? `מחובר ל${provider === 'kesher' ? 'קשר' : 'נדרים פלוס'}` : 'לא מוגדר עדיין'}
      </div>

      <PaymentGuide provider={provider} open={!isConnected} />

      {/* Payment form */}
      <form onSubmit={handleSave} className="space-y-5">
        {/* ─── קישורי דפי התשלום (לשני הספקים) ─── */}
        <div className="bg-white border border-gray-100 rounded-2xl p-6 space-y-5 shadow-sm">
          <div>
            <h2 className="font-bold text-gray-800">קישורי דפי התשלום</h2>
            <p className="text-xs text-gray-400 mt-1">
              הדבק את הקישורים לדפי הסליקה שלך מ{provider === 'nedarim' ? 'נדרים פלוס' : 'קשר'}. תרומה חד&quot;פ הוא חובה, השאר מופיעים כאפשרויות נוספות בדף הגיוס.
            </p>
          </div>

          <div className="space-y-4">
            {provider === 'nedarim' && (
              <div className="space-y-1.5">
                <label htmlFor="mosad" className="text-sm font-semibold text-gray-700">מספר מוסד <span className="text-red-600 text-xs font-medium">חובה</span></label>
                <p className="text-xs text-gray-600">בלעדיו התרומות לא יירשמו באתר.</p>
                <input id="mosad" type="text" inputMode="numeric" value={nedarim.mosad} onChange={e => setNedarim(p => ({ ...p, mosad: e.target.value.trim() }))} dir="ltr" placeholder="7010401"
                  className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm font-mono outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400" />
              </div>
            )}
            {PAYMENT_METHODS.map(m => (
              <div key={m.key} className="space-y-1.5">
                <label className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                  {m.label}
                  {m.required
                    ? <span className="text-red-400 text-xs font-medium">חובה</span>
                    : <span className="text-gray-300 text-xs font-normal">אופציונלי</span>
                  }
                  {urls[provider][m.key] && (
                    <a href={urls[provider][m.key]} target="_blank" rel="noopener noreferrer" className="mr-auto text-blue-400 hover:text-blue-600 transition-colors">
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </label>
                <p className="text-[11px] text-gray-400">{m.hint}</p>
                <input
                  type="url"
                  value={urls[provider][m.key]}
                  onChange={e => setUrls(prev => ({ ...prev, [provider]: { ...prev[provider], [m.key]: e.target.value.trim() } }))}
                  required={m.required}
                  dir="ltr"
                  placeholder="https://..."
                  className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm font-mono outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400 transition placeholder:text-gray-300"
                />
              </div>
            ))}
          </div>
        </div>

        <WebhookField url={WEBHOOKS[provider]} where={provider === 'nedarim' ? 'מדביקים בהגדרות המוסד בנדרים פלוס, בשדה CallBack.' : 'מדביקים בקשר: הגדרות חברה ← שירותי MRC כללי ← Webhook URL.'} />

        {saveError && (
          <div className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-xl px-4 py-2.5">
            השמירה נכשלה: {saveError}
            {/column .* does not exist|schema cache/i.test(saveError) && ' — צריך להריץ את מיגרציית קישורי האנגלית ב-Supabase.'}
          </div>
        )}

        <button
          type="submit"
          disabled={loading || !isConnected}
          className="w-full py-3 rounded-2xl font-bold text-white text-sm transition-all flex items-center justify-center gap-2 disabled:opacity-50"
          style={{ background: '#14204A' }}
        >
          {saved
            ? <><Check className="w-4 h-4" /> נשמר בהצלחה!</>
            : loading ? 'שומר...' : 'שמור הגדרות'
          }
        </button>
      </form>
      </>)}

      {stripeOpen && <StripeConnectCard />}
    </div>
  )
}
