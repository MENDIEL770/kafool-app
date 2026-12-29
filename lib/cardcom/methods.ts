// Which payment options a CardCom terminal offers, as set by the manager. Card is
// always on. Shared by the settings screen, the public page and the checkout API.
export const CARDCOM_METHODS = ['hok', 'bit', 'apple_pay', 'google_pay'] as const
export type CardcomMethod = typeof CARDCOM_METHODS[number]
/** Not payment methods: future_date lets the donor postpone the (first) charge;
 *  receipt has CardCom issue a receipt with every payment. */
export type CardcomOption = 'future_date' | 'receipt'
export type CardcomMethods = Record<CardcomMethod | CardcomOption, boolean>

const ilDay = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem' }).format(d)
/** Allowed future charge dates (yyyy-mm-dd, Israel time): tomorrow up to six months ahead. */
export function chargeDateRange(): { min: string; max: string } {
  const day = 86_400_000
  return { min: ilDay(new Date(Date.now() + day)), max: ilDay(new Date(Date.now() + 183 * day)) }
}
export function validChargeDate(v: unknown): v is string {
  const { min, max } = chargeDateRange()
  return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v)) && v >= min && v <= max
}

export function cardcomMethods(raw: unknown): CardcomMethods {
  const m = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  return { hok: m.hok === true, bit: m.bit === true, apple_pay: m.apple_pay === true, google_pay: m.google_pay === true, future_date: m.future_date === true, receipt: m.receipt === true }
}
