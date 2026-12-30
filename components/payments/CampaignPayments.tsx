'use client'

import { useEffect, useImperativeHandle, useRef, useState, type Dispatch, type Ref, type SetStateAction } from 'react'
import Link from 'next/link'
import { ChevronDown } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import CardcomConnectCard from './CardcomConnectCard'
import StripeConnectCard from './StripeConnectCard'
import { PaymentGuide, PROVIDER_NAMES, ProviderTiles, StatusLine, StripeTile, WebhookField, WEBHOOKS, type CredentialsHandle, type Provider } from './providers'

export type PayLinks = { one_time: string; hok: string; bit: string; bank: string }
/** The payment part of the campaign settings form. */
export interface PayForm {
  title: string
  pay_provider: '' | Provider
  pay_one_time: string; pay_hok: string; pay_bit: string; pay_bank: string
  /** Links of the providers not currently selected, so switching back brings them back. */
  pay_links: Partial<Record<'kesher' | 'nedarim', PayLinks>>
  pay_nedarim_mosad: string; nedarim_category: string
  pay_disable_one_time: boolean; pay_disable_hok: boolean; pay_disable_bit: boolean; pay_disable_bank: boolean
  jaffa_hok: boolean; jaffa_bit: boolean; jaffa_google_pay: boolean
  stripe_enabled: boolean; stripe_ils_rate: string
  default_currency: string; allow_usd: boolean; allow_eur: boolean; allow_gbp: boolean
  kafool_plus_sync: boolean
  bank_account_name: string; bank_name: string; bank_branch: string; bank_account_number: string; bank_note: string
}

type OrgPay = { payment_provider: string | null; kesher_page_url: string | null; nedarim_page_url: string | null; nedarim_mosad: string | null }
const CURRENCIES = [['allow_usd', 'usd', '$ דולר'], ['allow_eur', 'eur', '€ אירו'], ['allow_gbp', 'gbp', '£ ליש״ט']] as const
const check = 'flex min-h-11 items-center gap-2 text-sm text-gray-700 cursor-pointer'
const summary = 'flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 px-4 text-sm font-bold text-gray-800 [&::-webkit-details-marker]:hidden'

/** Payments tab: pick a provider, then see only that provider's guide and fields. */
export default function CampaignPayments<F extends PayForm>({ campaignId, form, setForm, isProducts, ref }: {
  campaignId: string; form: F; setForm: Dispatch<SetStateAction<F>>; isProducts: boolean; ref?: Ref<CredentialsHandle>
}) {
  const patch = (p: Partial<PayForm>) => setForm(prev => ({ ...prev, ...p }))
  const [org, setOrg] = useState<OrgPay | null>(null)
  const [cardcomReady, setCardcomReady] = useState(false)
  const [stripeReady, setStripeReady] = useState(false)
  const [jaffaGuid, setJaffaGuid] = useState('')
  const [jaffaReady, setJaffaReady] = useState<boolean | null>(null)
  const [jaffaError, setJaffaError] = useState('')
  const cardcomRef = useRef<CredentialsHandle>(null)
  const stripeRef = useRef<CredentialsHandle>(null)

  useEffect(() => {
    let off = false
    ;(async () => {
      const supabase = createClient()
      const { data: c } = await supabase.from('campaigns').select('org_id').eq('id', campaignId).single()
      if (!c) return
      const { data } = await supabase.from('organizations').select('payment_provider, kesher_page_url, nedarim_page_url, nedarim_mosad').eq('id', c.org_id).single()
      if (!off && data) setOrg(data as OrgPay)
    })()
    const get = (u: string) => fetch(`/api/org/${u}?campaignId=${campaignId}`).then(r => (r.ok ? r.json() : null)).catch(() => null)
    get('cardcom').then(d => { if (!off && d) setCardcomReady(!!(d.terminal && d.hasApiName)) })
    get('jaffa').then(d => { if (!off && d) setJaffaReady(!!d.connected) })
    return () => { off = true }
  }, [campaignId])

  // The campaign's save button also saves whatever credentials were typed here.
  useImperativeHandle(ref, () => ({
    save: async () => {
      if (form.pay_provider === 'jaffa' && jaffaGuid.trim()) {
        const r = await fetch('/api/org/jaffa', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ campaignId, guid: jaffaGuid.trim() }) }).catch(() => null)
        if (!r?.ok) { setJaffaError((await r?.json().catch(() => null))?.error || 'שמירת הקוד נכשלה, נסו שוב'); return false }
        setJaffaError(''); setJaffaGuid(''); setJaffaReady(true)
      }
      if (cardcomRef.current && !(await cardcomRef.current.save())) return false
      if (stripeRef.current && !(await stripeRef.current.save())) return false
      return true
    },
  }))

  const orgProvider: Provider = org?.payment_provider === 'nedarim' || org?.payment_provider === 'cardcom' ? org.payment_provider : 'kesher'
  const inherits = form.pay_provider === ''
  const provider: Provider = form.pay_provider || orgProvider
  const usesLinks = provider === 'kesher' || provider === 'nedarim'
  // Empty links fall back to the organization's, which only fits when it uses the same provider.
  const sameAsOrg = provider === orgProvider
  const orgLink = !sameAsOrg ? '' : provider === 'nedarim' ? org?.nedarim_page_url || org?.kesher_page_url || '' : org?.kesher_page_url || ''
  const mosad = form.pay_nedarim_mosad.trim() || org?.nedarim_mosad || ''
  const name = PROVIDER_NAMES[provider]

  const problem = provider === 'jaffa' ? (jaffaReady || jaffaGuid.trim() ? '' : 'חסר קוד הדף של ג׳אפה.')
    : provider === 'cardcom' ? (cardcomReady ? '' : 'חסרים פרטי המסוף של קארדקום.')
    : !form.pay_one_time.trim() && !orgLink ? `חסר קישור לדף התשלום של ${name}.`
    : provider === 'nedarim' && !mosad ? 'חסר מספר מוסד. בלעדיו התרומות לא יירשמו באתר.' : ''
  const loaded = !!org && (provider !== 'jaffa' || jaffaReady !== null)

  function pick(next: '' | Provider) {
    setForm(prev => {
      const from = prev.pay_provider || orgProvider
      const to = next || orgProvider
      const links = { ...prev.pay_links }
      const out = { ...prev, pay_provider: next }
      // Each link-based provider keeps its own links, so one never opens the other's page.
      if (from !== to) {
        if (from === 'kesher' || from === 'nedarim') links[from] = { one_time: prev.pay_one_time, hok: prev.pay_hok, bit: prev.pay_bit, bank: prev.pay_bank }
        const l = to === 'kesher' || to === 'nedarim' ? links[to] : undefined
        Object.assign(out, { pay_links: links, pay_one_time: l?.one_time || '', pay_hok: l?.hok || '', pay_bit: l?.bit || '', pay_bank: l?.bank || '' })
      }
      return out
    })
  }

  const foreign = CURRENCIES.filter(([k]) => form[k])
  function toggleStripe(on: boolean) {
    patch({ stripe_enabled: on, ...(on && !foreign.length ? { allow_usd: true } : {}) })
  }

  const linkFields = (
    <div className="space-y-3">
      {([
        ['pay_one_time', 'קישור לתרומה חד־פעמית', !orgLink],
        ['pay_hok', 'קישור להוראת קבע', false],
        ['pay_bit', 'קישור לביט', false],
        ['pay_bank', 'קישור להעברה בנקאית', false],
      ] as const).map(([key, label, must]) => (
        <div key={key} className="space-y-1">
          <Label htmlFor={key}>{label} <span className={must ? 'text-xs text-red-600' : 'text-xs font-normal text-gray-500'}>{must ? 'חובה' : sameAsOrg ? 'ריק = כמו הארגון' : 'לא חובה'}</span></Label>
          <Input id={key} type="url" inputMode="url" value={form[key]} onChange={e => patch({ [key]: e.target.value })} dir="ltr" placeholder="https://…" />
        </div>
      ))}
    </div>
  )
  const nedarimFields = (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="space-y-1">
        <Label htmlFor="pay_mosad">מספר מוסד</Label>
        <Input id="pay_mosad" inputMode="numeric" value={form.pay_nedarim_mosad} onChange={e => patch({ pay_nedarim_mosad: e.target.value })} dir="ltr" placeholder={org?.nedarim_mosad ? `ריק = ${org.nedarim_mosad}` : '7010401'} />
      </div>
      <div className="space-y-1">
        <Label htmlFor="pay_category">שם הקטגוריה בנדרים</Label>
        <Input id="pay_category" value={form.nedarim_category} onChange={e => patch({ nedarim_category: e.target.value })} placeholder={form.title || 'שם הקמפיין'} />
        <p className="text-xs text-gray-600">בדיוק כמו שכתוב בנדרים. ריק = שם הקמפיין.</p>
      </div>
    </div>
  )

  return (
    // Enter in a field here must not submit half-typed credentials.
    <div className="space-y-6" onKeyDown={e => { if (e.key === 'Enter' && e.target instanceof HTMLInputElement) e.preventDefault() }}>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">דרך מי גובים את התרומות?</CardTitle>
          <p className="mt-1 text-sm text-gray-600">בוחרים ספק אחד, וממלאים רק את מה שנפתח מתחתיו.</p>
        </CardHeader>
        <CardContent className="space-y-4">
          <ProviderTiles<'' | Provider>
            value={form.pay_provider}
            onChange={pick}
            options={[
              { key: '', label: 'כמו הארגון', note: org ? `כרגע: ${PROVIDER_NAMES[orgProvider]}` : undefined },
              { key: 'kesher', label: 'קשר' },
              { key: 'nedarim', label: 'נדרים פלוס' },
              // Product-sales pages have no CardCom checkout.
              ...(!isProducts || form.pay_provider === 'cardcom' ? [{ key: 'cardcom' as const, label: 'קארדקום' }] : []),
              ...(!isProducts || form.pay_provider === 'jaffa' ? [{ key: 'jaffa' as const, label: 'ג׳אפה', note: 'JAFFA' }] : []),
            ]}
          />
          <StripeTile on={form.stripe_enabled} onChange={toggleStripe} label="להוסיף גם Stripe" note="לתרומות מחו״ל בדולר, אירו או ליש״ט. עובד יחד עם הספק שבחרתם." />
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">{inherits ? `החיבור של הארגון: ${name}` : `חיבור ${name}`}</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          {loaded && <StatusLine ok={!problem}>{problem ? `${problem} עד אז אי אפשר לתרום כראוי בקמפיין הזה.` : inherits ? 'מחובר. אין צורך למלא כאן כלום.' : 'כל הפרטים מולאו. אחרי השמירה עשו תרומת ניסיון קטנה.'}</StatusLine>}

          {inherits ? (<>
            <Link href="/settings/kesher" className="inline-flex min-h-11 items-center rounded-full border border-blue-200 px-5 text-sm font-bold text-blue-700">להגדרות החיבור של הארגון</Link>
            {provider === 'nedarim' && nedarimFields}
            {usesLinks && (
              <details open={!!(form.pay_one_time || form.pay_hok || form.pay_bit || form.pay_bank)} className="group rounded-xl border border-gray-200">
                <summary className={summary}>קישורים אחרים רק לקמפיין הזה <ChevronDown className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" /></summary>
                <div className="px-4 pb-4">{linkFields}</div>
              </details>
            )}
          </>) : (<>
            {provider === 'cardcom' && <CardcomConnectCard campaignId={campaignId} ref={cardcomRef} onStatus={setCardcomReady} />}

            {provider !== 'cardcom' && loaded && <PaymentGuide provider={provider} open={!!problem} />}

            {provider === 'jaffa' && (<>
              <div className="space-y-1">
                <Label htmlFor="jaffa-guid">קוד הדף (THE_PAGE_GUID)</Label>
                <Input id="jaffa-guid" type="password" autoComplete="off" value={jaffaGuid} onChange={e => { setJaffaGuid(e.target.value); setJaffaError('') }} dir="ltr" placeholder={jaffaReady ? '•••••••• (שמור, מזינים רק כדי להחליף)' : 'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx'} />
                {jaffaError && <p role="alert" className="text-sm font-semibold text-red-700">{jaffaError}</p>}
                <p className="text-xs text-gray-600">הקוד נשמר בשרת בלבד ולא יוצג שוב.</p>
              </div>
              <fieldset>
                <legend className="text-sm font-medium text-gray-700">מה להציג לתורם חוץ מאשראי?</legend>
                <div className="flex flex-wrap gap-x-6">
                  {([['jaffa_hok', 'הוראת קבע'], ['jaffa_bit', 'ביט'], ['jaffa_google_pay', 'Google Pay']] as const).map(([key, label]) => (
                    <label key={key} className={check}>
                      <input type="checkbox" checked={form[key]} onChange={e => patch({ [key]: e.target.checked })} className="h-5 w-5 accent-blue-600" />{label}
                    </label>
                  ))}
                </div>
              </fieldset>
            </>)}

            {usesLinks && (<>
              {linkFields}
              {provider === 'nedarim' && nedarimFields}
              <WebhookField url={WEBHOOKS[provider as 'kesher' | 'nedarim']} where={provider === 'nedarim' ? 'מדביקים בהגדרות המוסד בנדרים פלוס, בשדה CallBack.' : 'מדביקים בקשר: הגדרות חברה ← שירותי MRC כללי ← Webhook URL.'} />
            </>)}
          </>)}

          {/* With JAFFA the buttons are chosen above, so there is nothing to hide. */}
          {provider !== 'jaffa' && (
            <details open={form.pay_disable_one_time || form.pay_disable_hok || form.pay_disable_bit || form.pay_disable_bank} className="group rounded-xl border border-gray-200">
              <summary className={summary}>להסתיר אמצעי תשלום בקמפיין הזה <ChevronDown className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" /></summary>
              <div className="grid grid-cols-2 gap-x-3 px-4 pb-3">
                {([['pay_disable_one_time', 'תשלום חד־פעמי'], ['pay_disable_hok', 'הוראת קבע'], ['pay_disable_bit', 'ביט'], ...(usesLinks ? [['pay_disable_bank', 'העברה בנקאית'] as const] : [])] as const).map(([key, label]) => (
                  <label key={key} className={check}>
                    <input type="checkbox" checked={form[key]} onChange={e => patch({ [key]: e.target.checked })} className="h-5 w-5 accent-red-600" />להסתיר {label}
                  </label>
                ))}
              </div>
            </details>
          )}
        </CardContent>
      </Card>

      {form.stripe_enabled && (
        <Card>
          <CardHeader><CardTitle className="text-base">חיבור Stripe: תרומות מחו״ל</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <StatusLine ok={stripeReady}>{stripeReady ? 'מחובר לחשבון ה-Stripe של הארגון.' : 'חסרים מפתחות של Stripe. עד אז תרומה במטבע זר לא תעבוד.'}</StatusLine>
            <fieldset>
              <legend className="text-sm font-medium text-gray-700">באילו מטבעות אפשר לתרום, חוץ משקל?</legend>
              <div className="flex flex-wrap gap-x-6">
                {CURRENCIES.map(([key, code, label]) => (
                  <label key={key} className={check}>
                    {/* At least one stays on: Stripe with no foreign currency does nothing. */}
                    <input type="checkbox" checked={form[key]} disabled={form[key] && foreign.length === 1}
                      onChange={e => patch({ [key]: e.target.checked, ...(!e.target.checked && form.default_currency === code ? { default_currency: 'ils' } : {}) })} className="h-5 w-5 accent-blue-600" />{label}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="default_currency">הטופס נפתח במטבע</Label>
                <select id="default_currency" value={form.default_currency} onChange={e => patch({ default_currency: e.target.value })} className="min-h-11 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm">
                  <option value="ils">₪ שקל ({name})</option>
                  {foreign.map(([, code, label]) => <option key={code} value={code}>{label} (Stripe)</option>)}
                </select>
                <p className="text-xs text-gray-600">באתר באנגלית הטופס נפתח תמיד במטבע זר.</p>
              </div>
              <div className="space-y-1">
                <Label htmlFor="ils_rate">שער גיבוי לשקל</Label>
                <Input id="ils_rate" type="number" step="0.1" value={form.stripe_ils_rate} onChange={e => patch({ stripe_ils_rate: e.target.value })} dir="ltr" />
                <p className="text-xs text-gray-600">לחישוב הסכום שגויס, רק אם השער היומי לא זמין.</p>
              </div>
            </div>
            <div className="border-t border-gray-100 pt-4">
              <StripeConnectCard campaignId={campaignId} ref={stripeRef} onStatus={setStripeReady} />
            </div>
          </CardContent>
        </Card>
      )}

      {/* Bank transfer exists only on the link-based donation form. */}
      {usesLinks && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">פרטי העברה בנקאית</CardTitle>
            <p className="mt-1 text-sm text-gray-600">יוצגו לתורם שבוחר העברה בנקאית. לא צריך? השאירו ריק.</p>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-1"><Label htmlFor="b1">שם בעל החשבון</Label><Input id="b1" value={form.bank_account_name} onChange={e => patch({ bank_account_name: e.target.value })} placeholder="לדוגמה: עמותת חב״ד סקיה" /></div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1"><Label htmlFor="b2">בנק</Label><Input id="b2" value={form.bank_name} onChange={e => patch({ bank_name: e.target.value })} placeholder="לאומי" /></div>
              <div className="space-y-1"><Label htmlFor="b3">סניף</Label><Input id="b3" value={form.bank_branch} onChange={e => patch({ bank_branch: e.target.value })} dir="ltr" placeholder="123" /></div>
              <div className="space-y-1"><Label htmlFor="b4">חשבון</Label><Input id="b4" value={form.bank_account_number} onChange={e => patch({ bank_account_number: e.target.value })} dir="ltr" placeholder="456789" /></div>
            </div>
            <div className="space-y-1"><Label htmlFor="b5">הערה לתורם</Label><Textarea id="b5" value={form.bank_note} onChange={e => patch({ bank_note: e.target.value })} rows={2} placeholder="לדוגמה: נא לציין את שם התורם בהעברה" /></div>
          </CardContent>
        </Card>
      )}

      <details open={form.kafool_plus_sync} className="group rounded-2xl border border-gray-200 bg-white">
        <summary className={summary}>הגדרות נוספות <ChevronDown className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" /></summary>
        <div className="px-4 pb-4">
          <label className={check}>
            <input type="checkbox" checked={form.kafool_plus_sync} onChange={e => patch({ kafool_plus_sync: e.target.checked })} className="h-5 w-5 accent-blue-600" />לשלוח את התרומות גם ל-Kafool+
          </label>
          <p className="text-xs text-gray-600">כל תרומה תעבור למערכת השגרירים לפי מספר הטלפון של התורם.</p>
        </div>
      </details>
    </div>
  )
}
