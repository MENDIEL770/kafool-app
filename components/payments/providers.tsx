'use client'

import { useState } from 'react'
import { Check, ChevronDown, Copy } from 'lucide-react'

export type Provider = 'kesher' | 'nedarim' | 'cardcom' | 'jaffa'
type GuideKey = Provider | 'stripe'
export const PROVIDER_NAMES: Record<GuideKey, string> = { kesher: 'קשר', nedarim: 'נדרים פלוס', cardcom: 'קארדקום', jaffa: 'ג׳אפה', stripe: 'Stripe' }

export const WEBHOOKS = {
  kesher: 'https://www.kafool.com/api/webhooks/kesher',
  nedarim: 'https://www.kafool.com/api/webhooks/nedarim',
}

/** Setup steps. `img` is an optional screenshot under /public/guides that shows where to click. */
type Step = { text: string; img?: string }
const GUIDES: Record<GuideKey, { need: string; steps: Step[] }> = {
  kesher: {
    need: 'קישור לדף תשלום מקשר, וגישה להגדרות החברה שם.',
    steps: [
      { text: 'בקשר, העתיקו את הקישור של דף התשלום לתרומה חד־פעמית.' },
      { text: 'רוצים גם הוראת קבע או ביט? לכל אחד יש קישור נפרד. העתיקו גם אותו.' },
      { text: 'הדביקו כל קישור בשדה המתאים כאן למטה.' },
      { text: 'העתיקו מכאן את "כתובת העדכון" והדביקו בקשר: הגדרות חברה ← שירותי MRC כללי ← Webhook URL. כך התרומות נרשמות באתר לבד.' },
      { text: 'שמרו, ועשו תרומת ניסיון קטנה.' },
    ],
  },
  nedarim: {
    need: 'קישור לדף התשלום, מספר המוסד ושם הקטגוריה מנדרים פלוס.',
    steps: [
      { text: 'בנדרים פלוס, העתיקו את הקישור לדף התשלום של המוסד והדביקו אותו כאן.' },
      { text: 'הזינו את מספר המוסד. לפיו התרומות משויכות אליכם.' },
      { text: 'בדקו מה שם הקטגוריה בנדרים. בהגדרות הקמפיין כותבים אותה באותו שם בדיוק, אחרת התרומות לא יירשמו.' },
      { text: 'העתיקו מכאן את "כתובת העדכון" והדביקו בהגדרות המוסד בנדרים, בשדה CallBack.' },
      { text: 'שמרו, ועשו תרומת ניסיון קטנה.' },
    ],
  },
  cardcom: {
    need: 'מספר מסוף, ApiName ו-ApiPassword מקארדקום. אין קישורים להדביק.',
    steps: [
      { text: 'בקארדקום, היכנסו לניהול מפתחות API והעתיקו את ApiName ו-ApiPassword.' },
      { text: 'הזינו אותם כאן יחד עם מספר המסוף.' },
      { text: 'שאלו את קארדקום מה פעיל במסוף: הוראת קבע, ביט, Apple Pay, Google Pay. סמנו כאן רק את מה שאישרו.' },
      { text: 'יש הוראות קבע? העתיקו מכאן את "כתובת העדכון" והדביקו בקארדקום: הגדרות ← הוראת קבע ← הגדרות כלליות ← דיווח למערכת חיצונית.' },
      { text: 'שמרו, ועשו תרומת ניסיון קטנה.' },
    ],
  },
  jaffa: {
    need: 'רק קוד הדף, THE_PAGE_GUID. אין קישורים להדביק.',
    steps: [
      { text: 'בקשו מג׳אפה או מהמוסד את קוד הדף, THE_PAGE_GUID.' },
      { text: 'הדביקו כאן את הקוד בלבד, בלי כתובת האתר.' },
      { text: 'סמנו הוראת קבע, ביט ו-Google Pay רק אם ג׳אפה אישרו שהם פעילים בדף.' },
      { text: 'שמרו, ועשו תרומת ניסיון קטנה.' },
    ],
  },
  stripe: {
    need: 'שלושה מפתחות מחשבון ה-Stripe של המוסד.',
    steps: [
      { text: 'ב-Stripe, פתחו Developers ואז API keys. העתיקו את Publishable key (מתחיל ב-pk_live) ואת Secret key (מתחיל ב-sk_live).' },
      { text: 'פתחו Developers ואז Webhooks, והוסיפו כתובת חדשה (Add endpoint). הדביקו שם את "כתובת העדכון" שמופיעה כאן.' },
      { text: 'בבחירת האירועים סמנו שניים: checkout.session.completed ו-invoice.paid.' },
      { text: 'אחרי השמירה ב-Stripe יופיע Signing secret (מתחיל ב-whsec). העתיקו גם אותו לכאן.' },
      { text: 'בכל קמפיין שבו רוצים תרומות מחו״ל: מסמנים Stripe ובוחרים מטבעות.' },
      { text: 'שמרו, ועשו תרומת ניסיון קטנה.' },
    ],
  },
}

/** Step-by-step setup help. Open while the provider isn't connected yet. */
export function PaymentGuide({ provider, open }: { provider: GuideKey; open: boolean }) {
  const g = GUIDES[provider]
  return (
    <details key={`${provider}-${open}`} open={open} className="group rounded-xl border border-amber-200 bg-amber-50/60">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 px-4 text-sm font-bold text-gray-900 [&::-webkit-details-marker]:hidden">
        מדריך: איך מחברים את {PROVIDER_NAMES[provider]}
        <ChevronDown className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="space-y-3 px-4 pb-4 text-sm leading-relaxed text-gray-700">
        <p><b>מה צריך להכין:</b> {g.need}</p>
        <ol className="space-y-2.5">
          {g.steps.map((s, i) => (
            <li key={i} className="flex gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-200 text-xs font-bold text-amber-900">{i + 1}</span>
              <span className="min-w-0 flex-1">
                {s.text}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {s.img && <img src={s.img} alt={`צילום מסך לשלב ${i + 1}`} loading="lazy" className="mt-2 w-full rounded-lg border border-gray-200" />}
              </span>
            </li>
          ))}
        </ol>
      </div>
    </details>
  )
}

/** The address the provider reports donations to. */
export function WebhookField({ url, where }: { url: string; where: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <div className="space-y-1.5 rounded-xl border border-blue-100 bg-blue-50/60 p-3">
      <p className="text-sm font-bold text-blue-900">כתובת העדכון (Webhook)</p>
      <p className="text-xs leading-relaxed text-gray-600">{where}</p>
      <div className="flex items-center gap-2">
        <input readOnly value={url} dir="ltr" aria-label="כתובת העדכון" onFocus={e => e.target.select()} className="min-h-11 min-w-0 flex-1 rounded-lg border border-gray-200 bg-white px-3 text-xs text-gray-700" />
        <button type="button" onClick={() => navigator.clipboard?.writeText(url).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1800) }).catch(() => {})}
          className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg border border-blue-200 bg-white px-3 text-xs font-bold text-blue-700">
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />} {copied ? 'הועתק' : 'העתק'}
        </button>
      </div>
    </div>
  )
}

export function StatusLine({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <p role="status" className={`flex items-start gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold leading-relaxed ${ok ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-800'}`}>
      <span aria-hidden="true">{ok ? '✓' : '!'}</span><span>{children}</span>
    </p>
  )
}

const tile = (on: boolean) => `relative flex min-h-16 flex-col justify-center rounded-2xl border-2 px-3 py-2 text-right transition-colors cursor-pointer has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-blue-400 ${on ? 'border-blue-600 bg-blue-50' : 'border-gray-200 bg-white'}`

/** Pick one provider; only its own form is shown afterwards. */
export function ProviderTiles<T extends string>({ value, options, onChange }: { value: T; options: { key: T; label: string; note?: string }[]; onChange: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label="ספק סליקה" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {options.map(o => (
        <label key={o.key || 'org'} className={tile(value === o.key)}>
          <input type="radio" name="pay-provider" value={o.key} checked={value === o.key} onChange={() => onChange(o.key)} className="sr-only" />
          <span className={`text-sm font-bold ${value === o.key ? 'text-blue-800' : 'text-gray-800'}`}>{o.label}</span>
          {o.note && <span className="text-xs text-gray-500">{o.note}</span>}
        </label>
      ))}
    </div>
  )
}

/** Stripe is an addition to the Israeli provider, never a replacement, so it is a checkbox. */
export function StripeTile({ on, onChange, label = 'Stripe', note }: { on: boolean; onChange: (v: boolean) => void; label?: string; note: string }) {
  return (
    <label className={`${tile(on)} !flex-row items-center !justify-start gap-3`}>
      <input type="checkbox" checked={on} onChange={e => onChange(e.target.checked)} className="h-5 w-5 shrink-0 accent-blue-600" />
      <span className="min-w-0">
        <span className="block text-sm font-bold text-gray-800">{label}</span>
        <span className="block text-xs text-gray-500">{note}</span>
      </span>
    </label>
  )
}

/** What a credentials card exposes to the campaign screen, whose own save button drives it. */
export type CredentialsHandle = { save: () => Promise<boolean> }
