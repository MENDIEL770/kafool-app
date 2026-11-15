// WhatsApp message templates, three preset variants per category. Messages go
// out from Kafool's shared number, so every preset names the campaign — the
// recipient must know who it's from.
//
// A manager may write their own text (stored per-org in
// organizations.whatsapp_config.messages). If they haven't — the stored text is
// empty or one of the presets — each send picks a preset at random, so the
// shared number isn't sending one identical text over and over.
//
// Variables (Hebrew, double-brace): {{שם}} donor name, {{סכום}} amount,
// {{קמפיין}} campaign, {{קבוצה}} group, {{קישור}} link (the ambassador's page
// when the donation came through one), {{סיבה}} failure reason, and for the
// ambassador: {{נאסף}} raised, {{יעד}} goal, {{נשאר}} left to the goal,
// {{התקדמות}} a ready-made progress line (see progressLine).

export type WaMsgCategory = 'donation_success' | 'donor_share' | 'donation_failed' | 'group_manager'

export interface WaMessage { text?: string; media_url?: string | null }
export type WaMessages = Partial<Record<WaMsgCategory, WaMessage>>

export const MESSAGE_PRESETS: Record<WaMsgCategory, { label: string; hint: string; vars: string[]; variants: string[] }> = {
  donation_success: {
    label: 'תודה לתורם — לאחר תרומה מוצלחת',
    hint: 'נשלח לתורם מיד לאחר שהתרומה נקלטה.',
    vars: ['{{שם}}', '{{סכום}}', '{{קמפיין}}', '{{קישור}}'],
    variants: [
      'שלום {{שם}} 🙏\nתרומתך על סך ₪{{סכום}} ל{{קמפיין}} התקבלה בהצלחה.\nתודה רבה על השותפות!',
      '{{שם}} יקר/ה 💙\nקיבלנו את תרומתך בסך ₪{{סכום}} ל{{קמפיין}}. יישר כוח!',
      'תודה {{שם}}!\nהתרומה שלך ל{{קמפיין}} (₪{{סכום}}) נקלטה בהצלחה 🙏',
    ],
  },
  donor_share: {
    label: 'לתורם — הודעה להעברה לחברים',
    hint: 'נשלחת מיד אחרי התודה, בוואטסאפ בלבד, כדי שהתורם יעביר אותה הלאה. הקישור מוביל לדף השגריר שדרכו תרם (אם יש), אחרת לדף הקמפיין.',
    vars: ['{{קמפיין}}', '{{קישור}}'],
    variants: [
      'תרמתי ל{{קמפיין}} ואני מזמין/ה גם אותך להצטרף 🙏\nכל תרומה עוזרת:\n{{קישור}}',
      'הצטרפתי ל{{קמפיין}} 💙\nרוצה להיות שותף/ה גם? זה לוקח דקה:\n{{קישור}}',
      'אני שותף/ה ב{{קמפיין}}, מצטרפים? 👇\n{{קישור}}',
    ],
  },
  donation_failed: {
    label: 'לתורם — לאחר תרומה שנכשלה',
    hint: 'נשלח לתורם אם התשלום לא הושלם, עם הסיבה וקישור לניסיון חוזר.',
    vars: ['{{שם}}', '{{סכום}}', '{{קמפיין}}', '{{סיבה}}', '{{קישור}}'],
    variants: [
      'שלום {{שם}}, התרומה על סך ₪{{סכום}} ל{{קמפיין}} לא הושלמה.\nהסיבה: {{סיבה}}\nאפשר לנסות שוב כאן:\n{{קישור}}',
      '{{שם}}, התשלום לתרומה ל{{קמפיין}} לא עבר ({{סיבה}}).\nנשמח אם תנסה/י שוב 🙏\n{{קישור}}',
      'היי {{שם}}, התרומה ל{{קמפיין}} לא נקלטה.\nסיבה: {{סיבה}}\nלניסיון נוסף:\n{{קישור}}',
    ],
  },
  group_manager: {
    label: 'לשגריר — תרומה שנכנסה דרכו',
    hint: 'נשלח לשגריר (מנהל הקבוצה) כשנכנסת תרומה דרכו, עם המצב מול היעד שלו.',
    vars: ['{{שם}}', '{{סכום}}', '{{קמפיין}}', '{{קבוצה}}', '{{התקדמות}}', '{{נאסף}}', '{{יעד}}', '{{נשאר}}'],
    variants: [
      '🎉 {{שם}} תרם/ה ₪{{סכום}} דרכך ל{{קמפיין}}!\n{{התקדמות}}',
      'עדכון מ{{קמפיין}}: נכנסה תרומה של ₪{{סכום}} מ{{שם}} לקבוצה "{{קבוצה}}".\n{{התקדמות}}',
      'כל הכבוד! {{שם}} הצטרף/ה עם ₪{{סכום}} 💪\n{{התקדמות}}',
    ],
  },
}

// Earlier preset wordings — a manager who saved one of these never customised
// the text, so it still rotates.
const LEGACY_PRESETS = [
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
  const t = (text || '').trim()
  return !!t && !MESSAGE_PRESETS[cat].variants.includes(t) && !LEGACY_PRESETS.includes(t)
}

/** The text to send for a category: the manager's own, else a random preset. */
export function messageFor(messages: WaMessages | undefined, cat: WaMsgCategory): { text: string; media_url: string | null } {
  const m = messages?.[cat]
  const variants = MESSAGE_PRESETS[cat].variants
  const text = isCustomText(cat, m?.text) ? m!.text!.trim() : variants[Math.floor(Math.random() * variants.length)]
  return { text, media_url: m?.media_url || null }
}

const ils = (n: number) => '₪' + n.toLocaleString('he-IL')

/** {{התקדמות}} for the ambassador: left to the goal / goal passed / no goal. */
export function progressLine(raised: number, goal: number): string {
  if (goal <= 0) return `סך הכול נאספו דרכך ${ils(raised)}.`
  if (raised >= goal) return `עברת את היעד של ${ils(goal)}! נאספו כבר ${ils(raised)} 🎉`
  return `נאספו ${ils(raised)} מתוך ${ils(goal)}, נשארו עוד ${ils(goal - raised)} ליעד.`
}

/** {{סיבה}}: the payment provider's own text when it sent one, else a general line. */
export function failureReason(providerText?: string | null): string {
  const t = (providerText || '').trim()
  return t && t.length <= 120 ? t : 'התשלום לא אושר על ידי חברת האשראי'
}
