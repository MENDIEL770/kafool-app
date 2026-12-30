// JAFFA web API (amax) v3.3.6. It opens CardCom payment pages and issues the receipts.
// The page GUID is the only credential, so it stays on the server.
const BASE = 'https://jaffawebapi.amax.co.il/Api/LandingPage'
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i

export interface JaffaPageParams {
  method: 'one_time' | 'hok' | 'bit' | 'google_pay'
  amount: number          // one charge
  months: number          // standing order only
  firstName: string; lastName: string; email: string; phone: string
  receiptName?: string
  product: string
  lang: 'he' | 'en'
  successUrl: string; errorUrl: string; postUrl: string
}
type Envelope<T> = { Data?: T; IsError?: boolean; ErrMsg?: string }

async function call<T>(url: string, body?: unknown): Promise<Envelope<T>> {
  const res = await fetch(url, {
    ...(body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}),
    cache: 'no-store', signal: AbortSignal.timeout(20_000),
  })
  if (!res.ok) throw new Error(`JAFFA HTTP ${res.status}`)
  return res.json() as Promise<Envelope<T>>
}

/** Open a payment page. This only opens it: nothing has been charged yet. */
export async function openJaffaPage(guid: string, p: JaffaPageParams): Promise<{ url: string; code: string }> {
  const hok = p.method === 'hok'
  const r = await call<string>(`${BASE}/SaveKevaInfo?urlAddr=${encodeURIComponent(guid)}`, {
    firstname: p.firstName, lastname: p.lastName, email: p.email, cellphone: p.phone,
    ...(p.receiptName ? { NameOnTheReciept: p.receiptName } : {}),
    kevaAmount: p.amount, CoinID: '1', ProductName: p.product, lng: p.lang, remark: '',
    TotalMonthtoCharge: hok ? p.months : 1, TotalMonthtoSplit: 1, MinNumOfPayments: 1,
    // Standing order: month 1 is charged now, the rest on the same day of each month.
    ...(hok ? { keva_ChargeDay: '1', paymentsFullAmount: p.amount * p.months } : {}),
    ...(p.method === 'bit' ? { ShowOnlyBitButton: true, ChargeOnly: true } : {}),
    ...(p.method === 'google_pay' ? { UseCombinedPaymentPage: true, GooglePayOneTime: true, ChargeOnly: true, ShowOnlyBitButton: false, UseMasavSave: 0 } : {}),
    SuccessRedirectUrl: p.successUrl, errorredirecturl: p.errorUrl, posturl: p.postUrl,
  })
  const data = typeof r.Data === 'string' ? r.Data : ''
  // With posturl the answer is "<page url>;<LowProfileCode>".
  const [url = '', extra = ''] = data.split(';').map(s => s.trim())
  const code = (extra.match(UUID) || url.match(/LowProfileCode=([^&]+)/i)?.[1].match(UUID) || url.match(UUID))?.[0]
  if (r.IsError || !url.startsWith('https://') || !code) throw new Error(r.ErrMsg || 'JAFFA did not return a payment page')
  return { url, code }
}

export interface JaffaPayment {
  RowID?: number; DealNumber?: number | string | null; FullAmount?: number | string | null
  FullAmountNIS?: number | string | null; AmountDonated?: number | string | null
  AmountOnTheReceipt?: number | string | null; RestOfPaymentsInKeva?: number | string | null
  ReceiptNo?: number | string | null; ShortLink?: string | null; txtLowProfileCode?: string | null
  Credit4Digit?: string | null; CreditCardType?: string | null
}

/** Payment rows of one page (cancelled ones are left out by JAFFA). */
export async function getJaffaPayments(guid: string, code: string): Promise<JaffaPayment[]> {
  const r = await call<{ PaymentInfoBytxtLowProfileCode?: JaffaPayment[] }>(
    `${BASE}/Get_PaymentInfoBytxtLowProfileCode_Ex?GUID=${encodeURIComponent(guid)}&LowProfileCode=${encodeURIComponent(code)}`)
  const rows = r.IsError ? null : r.Data?.PaymentInfoBytxtLowProfileCode
  return Array.isArray(rows) ? rows : []
}
