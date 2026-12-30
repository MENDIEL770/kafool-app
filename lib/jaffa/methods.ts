import type { CardcomMethods } from '../cardcom/methods'

/** Payment buttons of a JAFFA page, in the shape the donation form already uses for
 *  CardCom. JAFFA has no Apple Pay and no donor-chosen charge date; receipts are its own. */
export function jaffaMethods(settings: unknown): CardcomMethods {
  const m = ((settings as { payment?: { jaffa?: Record<string, unknown> | null } | null } | null)?.payment?.jaffa) || {}
  return { hok: m.hok === true, bit: m.bit === true, google_pay: m.google_pay === true, apple_pay: false, future_date: false, receipt: false }
}
