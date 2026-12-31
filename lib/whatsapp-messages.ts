// WhatsApp message templates, three preset variants per category. Messages go
// out from Kafool's shared number, so every preset names the campaign - the
// recipient must know who it's from.
//
// A manager may write their own text (stored per-org in
// organizations.whatsapp_config.messages). If they haven't - the stored text is
// empty or one of the presets - each send picks a preset at random, so the
// shared number isn't sending one identical text over and over.
//
// Variables (Hebrew, double-brace): {{שם}} donor name, {{סכום}} amount,
// {{קמפיין}} campaign, {{קבוצה}} group, {{קישור}} link (the ambassador's page
// when the donation came through one), {{סיבה}} failure reason, and for the
// ambassador: {{שגריר}} their name, {{נאסף}} raised, {{יעד}} goal, {{נשאר}}
// left to the goal, {{התקדמות}} a ready-made progress line (progressLine) and
// {{תודה לתורם}} a nudge to thank the donor personally (thankHint).
// Paragraphs are separated by an empty line - easier to read on a phone.

import { renderTemplate } from './sms/sender'

export type WaMsgCategory = 'donation_success' | 'donor_share' | 'donation_failed' | 'group_manager'

export interface WaMessage { text?: string; media_url?: string | null }
export type WaMessages = Partial<Record<WaMsgCategory, WaMessage>>

export const MESSAGE_PRESETS: Record<WaMsgCategory, { label: string; hint: string; vars: string[]; variants: string[] }> = {
  donation_success: {
    label: 'תודה לתורם - לאחר תרומה מוצלחת',
    hint: 'נשלח לתורם מיד לאחר שהתרומה נקלטה.',
    vars: ['{{שם}}', '{{סכום}}', '{{קמפיין}}', '{{קישור}}'],
    variants: [
      'שלום {{שם}} 🙏\n\nתרומתך ל{{קמפיין}} התקבלה בהצלחה.\nסכום: {{סכום}}\n\nתודה רבה על השותפות!',
      '{{שם}} יקר/ה 💙\n\nקיבלנו את תרומתך ל{{קמפיין}}.\nסכום: {{סכום}}\n\nיישר כוח!',
      'תודה {{שם}}!\n\nהתרומה שלך ל{{קמפיין}} נקלטה בהצלחה 🙏\nסכום: {{סכום}}',
    ],
  },
  donor_share: {
    label: 'לתורם - הודעה להעברה לחברים',
    hint: 'נשלחת מיד אחרי התודה, בוואטסאפ בלבד, כדי שהתורם יעביר אותה הלאה. הקישור מוביל לדף השגריר שדרכו תרם (אם יש), אחרת לדף הקמפיין.',
    vars: ['{{קמפיין}}', '{{קישור}}'],
    variants: [
      'תרמתי ל{{קמפיין}}, ואני מזמין/ה גם אותך להצטרף 🙏\n\nכל תרומה עוזרת:\n{{קישור}}',
      'הצטרפתי ל{{קמפיין}} 💙\n\nרוצה להיות שותף/ה גם? זה לוקח דקה:\n{{קישור}}',
      'אני שותף/ה ב{{קמפיין}}. מצטרפים? 👇\n\n{{קישור}}',
    ],
  },
  donation_failed: {
    label: 'לתורם - לאחר תרומה שנכשלה',
    hint: 'נשלח לתורם אם התשלום לא הושלם, עם הסיבה וקישור לניסיון חוזר.',
    vars: ['{{שם}}', '{{סכום}}', '{{קמפיין}}', '{{סיבה}}', '{{קישור}}'],
    variants: [
      'שלום {{שם}},\n\nהתרומה ל{{קמפיין}} לא הושלמה.\nסכום: {{סכום}}\nהסיבה: {{סיבה}}\n\nאפשר לנסות שוב כאן:\n{{קישור}}',
      '{{שם}}, התשלום לתרומה ל{{קמפיין}} לא עבר.\nהסיבה: {{סיבה}}\n\nנשמח אם תנסה/י שוב 🙏\n{{קישור}}',
      'היי {{שם}},\n\nהתרומה ל{{קמפיין}} לא נקלטה.\nהסיבה: {{סיבה}}\n\nלניסיון נוסף:\n{{קישור}}',
    ],
  },
  group_manager: {
    label: 'לשגריר - תרומה שנכנסה דרכו',
    hint: 'נשלח לשגריר (מנהל הקבוצה) כשנכנסת תרומה דרכו: המצב מול היעד, והצעה לשלוח לתורם תודה אישית עם הטלפון שלו. תורם אנונימי - בלי שם ובלי טלפון.',
    vars: ['{{שגריר}}', '{{שם}}', '{{סכום}}', '{{קמפיין}}', '{{קבוצה}}', '{{התקדמות}}', '{{תודה לתורם}}', '{{נאסף}}', '{{יעד}}', '{{נשאר}}'],
    variants: [
      '{{שגריר}} כל הכבוד! 🎉\n\n{{שם}} הצטרף/ה דרכך ל{{קמפיין}} עם {{סכום}} 💪\n\n{{התקדמות}}\n\n{{תודה לתורם}}',
      '{{שגריר}}, יש תרומה חדשה בקבוצה שלך! 🎉\n\n{{שם}} תרם/ה {{סכום}} ל{{קמפיין}}.\n\n{{התקדמות}}\n\n{{תודה לתורם}}',
      '{{שגריר}} כל הכבוד!\n\n{{שם}} הצטרף/ה עם {{סכום}} 💪\n\n{{התקדמות}}\n\n{{תודה לתורם}}',
    ],
  },
}

// Earlier preset wordings - a manager who saved one of these never customised
// the text, so it still rotates.
const LEGACY_PRESETS = [
  'שלום {{שם}} 🙏\nתרומתך על סך {{סכום}} ל{{קמפיין}} התקבלה בהצלחה.\nתודה רבה על השותפות!',
  '{{שם}} יקר/ה 💙\nקיבלנו את תרומתך בסך {{סכום}} ל{{קמפיין}}. יישר כוח!',
  'תודה {{שם}}!\nהתרומה שלך ל{{קמפיין}} נקלטה בהצלחה 🙏\nסכום: {{סכום}}',
  'תודה {{שם}}!\nהתרומה שלך ל{{קמפיין}} ({{סכום}}) נקלטה בהצלחה 🙏',
  'תרמתי ל{{קמפיין}} ואני מזמין/ה גם אותך להצטרף 🙏\nכל תרומה עוזרת:\n{{קישור}}',
  'הצטרפתי ל{{קמפיין}} 💙\nרוצה להיות שותף/ה גם? זה לוקח דקה:\n{{קישור}}',
  'אני שותף/ה ב{{קמפיין}}, מצטרפים? 👇\n{{קישור}}',
  'שלום {{שם}}, התרומה על סך {{סכום}} ל{{קמפיין}} לא הושלמה.\nהסיבה: {{סיבה}}\nאפשר לנסות שוב כאן:\n{{קישור}}',
  '{{שם}}, התשלום לתרומה ל{{קמפיין}} לא עבר ({{סיבה}}).\nנשמח אם תנסה/י שוב 🙏\n{{קישור}}',
  'היי {{שם}}, התרומה ל{{קמפיין}} לא נקלטה.\nסיבה: {{סיבה}}\nלניסיון נוסף:\n{{קישור}}',
  '🎉 {{שם}} תרם/ה {{סכום}} דרכך ל{{קמפיין}}!\n{{התקדמות}}',
  'עדכון מ{{קמפיין}}: נכנסה תרומה של {{סכום}} מ{{שם}} לקבוצה "{{קבוצה}}".\n{{התקדמות}}',
  'כל הכבוד! {{שם}} הצטרף/ה עם {{סכום}} 💪\n{{התקדמות}}',
  'שלום {{שם}} 🙏\nתרומתך על סך ₪{{סכום}} ל{{קמפיין}} התקבלה בהצלחה. תודה רבה על השותפות!',
  '{{שם}} יקר/ה 💙\nקיבלנו את תרומתך בסך ₪{{סכום}}. יישר כוח ותודה שאתם איתנו!',
  'תודה {{שם}}!\nהתרומה שלך (₪{{סכום}}) נקלטה בהצלחה. שנזכה יחד להמשך הצלחה 🙏',
  'שלום {{שם}}, נראה שהתרומה על סך ₪{{סכום}} לא הושלמה. אפשר לנסות שוב כאן:\n{{קישור}}',
  '{{שם}}, לצערנו התשלום לא עבר. נשמח אם תנסה/י שוב 🙏\n{{קישור}}',
  'היי {{שם}}, התרומה לא נקלטה. אם צריך עזרה אנחנו כאן, ואפשר לנסות שוב:\n{{קישור}}',
  '🎉 תרומה חדשה בקבוצה "{{קבוצה}}"!\n₪{{סכום}} מ{{שם}} · {{קמפיין}}',
  'מזל טוב! נכנסה תרומה של ₪{{סכום}} דרך {{שם}} לקבוצה שלך 💪',
  'עדכון: {{שם}} תרם/ה ₪{{סכום}} לקבוצה "{{קבוצה}}". כל הכבוד!',
]

/** Did the manager write their own text (vs. leaving / picking a preset)? */
export function isCustomText(cat: WaMsgCategory, text?: string | null): boolean {
  // Compare without ₪ - older presets wrote "₪{{סכום}}", today {{סכום}} carries it.
  const norm = (s: string) => s.replace(/₪/g, '').trim()
  const t = norm(text || '')
  return !!t && ![...MESSAGE_PRESETS[cat].variants, ...LEGACY_PRESETS].some(p => norm(p) === t)
}

/** The text to send for a category: the manager's own, else a random preset. */
export function messageFor(messages: WaMessages | undefined, cat: WaMsgCategory): { text: string; media_url: string | null } {
  const m = messages?.[cat]
  const variants = MESSAGE_PRESETS[cat].variants
  const text = isCustomText(cat, m?.text) ? m!.text!.trim() : variants[Math.floor(Math.random() * variants.length)]
  return { text, media_url: m?.media_url || null }
}

const ils = (n: number) => '₪' + Math.round(n).toLocaleString('he-IL')

/**
 * {{סכום}} - the amount as the donor should read it, ₪ included:
 *   one-time            → ₪180
 *   standing order (N)  → ₪350 לחודש × 12 חודשים (סה״כ ₪4,200)
 *   open standing order → ₪350 לחודש (הוראת קבע)
 */
export function amountText(d: { total: number; paymentType?: string | null; monthly?: number | null; installments?: number | null }): string {
  const monthly = Number(d.monthly) || 0
  const n = Number(d.installments) || 0
  if (d.paymentType === 'hok' && monthly > 0 && n !== 1) { // a single month is just a one-time amount
    return n > 0 ? `${ils(monthly)} לחודש × ${n} חודשים (סה״כ ${ils(monthly * n)})` : `${ils(monthly)} לחודש (הוראת קבע)`
  }
  return ils(d.total)
}

export interface DonationMsgContext {
  donorName: string
  donorPhone?: string | null
  anonymous?: boolean       // the donor asked to stay anonymous - the ambassador gets no name / phone
  amount: string            // amountText(...)
  campaignTitle: string
  link: string              // the ambassador's page when there is one, else the campaign's
  group?: { name: string; managerName?: string | null; raised: number; goal: number } | null
}
type Msg = { text: string; media_url: string | null }

const ANON = 'תורם/ת אנונימי/ת'

/** 0501234567 / 972501234567 → 050-123-4567 */
function prettyPhone(phone: string): string {
  const d = phone.replace(/\D/g, '').replace(/^972/, '0')
  return d.length === 10 ? `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}` : phone
}

/** {{תודה לתורם}}: nudge the ambassador to thank the donor personally, with a
 * one-tap WhatsApp link. An anonymous donor's details are never passed on. */
export function thankHint(donorName: string, donorPhone: string | null | undefined, anonymous: boolean): string {
  if (anonymous) return 'התורם/ת ביקש/ה להישאר אנונימי/ת, ולכן אין פרטי קשר.'
  const digits = (donorPhone || '').replace(/\D/g, '')
  if (digits.length < 9) return ''
  const wa = digits.startsWith('972') ? digits : '972' + digits.replace(/^0/, '')
  const first = (donorName || '').trim().split(/\s+/)[0]
  return `💌 מילה טובה ממך עושה את כל ההבדל. כדאי לשלוח ל${first || 'תורם'} הודעת תודה אישית:\n${prettyPhone(digits)}\nwa.me/${wa}`
}

/** The messages for one completed donation: thank-you + share (donor), and the
 * ambassador's heads-up when it came through a group. */
export function buildDonationMessages(messages: WaMessages | undefined, ctx: DonationMsgContext): { donor: Msg; share: Msg; ambassador: Msg | null } {
  const vars: Record<string, string> = { donor_name: ctx.donorName || 'תורם', amount: ctx.amount, campaign_title: ctx.campaignTitle, link: ctx.link }
  const pick = (cat: WaMsgCategory, v: Record<string, string>): Msg => {
    const m = messageFor(messages, cat)
    return { text: renderWa(m.text, v), media_url: m.media_url }
  }
  const g = ctx.group
  const anonymous = !!ctx.anonymous || !ctx.donorName.trim() || ctx.donorName.trim() === 'אנונימי'
  return {
    donor: pick('donation_success', vars),
    share: pick('donor_share', vars),
    ambassador: g ? pick('group_manager', {
      ...vars, group: g.name, ambassador: (g.managerName || '').trim(),
      donor_name: anonymous ? ANON : ctx.donorName,
      raised: g.raised.toLocaleString('he-IL'), goal: g.goal.toLocaleString('he-IL'),
      remaining: Math.max(0, g.goal - g.raised).toLocaleString('he-IL'), progress: progressLine(g.raised, g.goal),
      thank_hint: thankHint(ctx.donorName, ctx.donorPhone, anonymous),
    }) : null,
  }
}

/** Render a WhatsApp text. {{סכום}} already carries the ₪, so a custom text
 * written as "₪{{סכום}}" would print it twice - collapse that. */
export function renderWa(text: string, vars: Record<string, string>): string {
  return renderTemplate(text, vars)
    .replace(/₪\s*₪/g, '₪')
    // an empty variable (no ambassador name, no thank-you hint) must not leave
    // a stray ", " at a line start or a run of blank lines behind
    .split('\n').map(l => l.trim().replace(/^[,،]\s*/, '')).join('\n')
    .replace(/\n{3,}/g, '\n\n').trim()
}

/** {{התקדמות}} for the ambassador: left to the goal / goal passed / no goal. */
export function progressLine(raised: number, goal: number): string {
  if (goal <= 0) return `סה״כ נאספו דרכך ${ils(raised)}.`
  if (raised >= goal) return `עברת את היעד של ${ils(goal)}! נאספו כבר ${ils(raised)} 🎉`
  return `סה״כ נאספו ${ils(raised)} מתוך ${ils(goal)}, נשארו עוד ${ils(goal - raised)} ליעד.`
}

/** {{סיבה}}: the payment provider's own text when it sent one, else a general line. */
export function failureReason(providerText?: string | null): string {
  const t = (providerText || '').trim()
  return t && t.length <= 120 ? t : 'התשלום לא אושר על ידי חברת האשראי'
}
