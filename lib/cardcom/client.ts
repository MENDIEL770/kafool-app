// CardCom API v11 (JSON) client - LowProfile hosted payment page + result lookup.
// Docs: https://secure.cardcom.solutions/api/v11/DOCS
// Auth lives in the request body (TerminalNumber + ApiName); ApiPassword only for
// refunds. There is no Authorization header.

import { request } from 'node:https'

const BASE = 'https://secure.cardcom.solutions/api/v11'

export interface CardcomCreds {
  terminal: number
  apiName: string
  apiPassword?: string
}

export interface LowProfileParams {
  operation?: 'ChargeOnly' | 'ChargeAndCreateToken' | 'CreateTokenOnly' | 'SuspendedDeal'
  amount: number
  coinId?: number            // 1 = ILS, 2 = USD
  language?: 'he' | 'en'
  productName?: string
  returnValue?: string       // our order id - echoed back in the result
  successRedirectUrl: string
  failedRedirectUrl: string
  webHookUrl: string
  name?: string
  email?: string
  phone?: string
  receipt?: { description: string; name: string; email?: string; phone?: string }   // issue a receipt with the charge
  authorizeOnly?: boolean    // CreateTokenOnly: have the issuer approve Amount now (J5), without charging
  maxPayments?: number       // number-of-payments dropdown (installments)
  customFields?: { Id: number; Value: string }[]
}

export interface LowProfileResult {
  ResponseCode: number
  Description?: string
  LowProfileId?: string
  Url?: string
  UrlToBit?: string
  UrlToPayPal?: string
}

export interface LpResult {
  ResponseCode: number
  Description?: string
  TranzactionId?: number
  ReturnValue?: string
  Operation?: string
  TranzactionInfo?: {
    ResponseCode?: number; Amount?: number; CoinId?: number; ApprovalNumber?: string; Last4CardDigitsString?: string
    CardName?: string; Brand?: string; NumberOfPayments?: number
    CardOwnerName?: string; CardOwnerEmail?: string; CardOwnerPhone?: string; IsRefund?: boolean
  } | null
  UIValues?: { CardOwnerName?: string; CardOwnerEmail?: string; CardOwnerPhone?: string } | null
  DocumentInfo?: { ResponseCode?: number; DocumentUrl?: string | null; DocumentNumber?: number } | null
  ExternalPaymentVector?: string | null   // Bit / ApplePay / GooglePay…, empty for a card
  TokenInfo?: { Token?: string; TokenExDate?: string; CardYear?: number; CardMonth?: number } | null
}

async function post<T>(path: string, body: Record<string, unknown>): Promise<T> {
  const res = await fetch(`${BASE}/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20_000),
  })
  if (!res.ok) throw new Error(`CardCom HTTP ${res.status}`)
  return res.json() as Promise<T>
}

/** Create a hosted payment page. Returns the Url to load in an iframe. */
export async function createLowProfile(creds: CardcomCreds, p: LowProfileParams): Promise<LowProfileResult> {
  return post<LowProfileResult>('LowProfile/Create', {
    TerminalNumber: creds.terminal,
    ApiName: creds.apiName,
    Operation: p.operation || 'ChargeOnly',
    Amount: p.amount,
    ISOCoinId: p.coinId ?? 1,
    Language: p.language || 'he',
    ProductName: (p.productName || '').slice(0, 50) || undefined,
    ReturnValue: (p.returnValue || '').slice(0, 250) || undefined,
    SuccessRedirectUrl: p.successRedirectUrl,
    FailedRedirectUrl: p.failedRedirectUrl,
    WebHookUrl: p.webHookUrl,
    UIDefinition: {
      ...(p.name ? { CardOwnerNameValue: p.name } : {}),
      ...(p.email ? { CardOwnerEmailValue: p.email } : {}),
      ...(p.phone ? { CardOwnerPhoneValue: p.phone } : {}),
      ...(p.customFields?.length ? { CustomFields: p.customFields } : {}),
    },
    // Document type is left to the terminal's own setting (Auto): the kind of receipt
    // an organization may issue is its accountant's call, not ours.
    ...(p.receipt ? { Document: {
      DocumentTypeToCreate: 'Auto', Name: p.receipt.name.slice(0, 50), IsVatFree: true,
      ...(p.receipt.email ? { Email: p.receipt.email, IsSendByEmail: true } : {}),
      ...(p.receipt.phone ? { Mobile: p.receipt.phone } : {}),
      Products: [{ Description: p.receipt.description.slice(0, 250), Quantity: 1, UnitCost: p.amount, IsVatFree: true }],
    } } : {}),
    ...(p.authorizeOnly ? { AdvancedDefinition: { JValidateType: 5 } } : {}),
    ...(p.maxPayments && p.maxPayments > 1 ? { AdvancedDefinition: { MaxNumOfPayments: p.maxPayments } } : {}),
  })
}

/** Source of truth: verify a transaction result by its LowProfileId. */
export async function getLpResult(creds: CardcomCreds, lowProfileId: string): Promise<LpResult> {
  return post<LpResult>('LowProfile/GetLpResult', {
    TerminalNumber: creds.terminal,
    ApiName: creds.apiName,
    LowProfileId: lowProfileId,
  })
}

export interface RecurringParams {
  lowProfileId: string       // the completed page that saved the card - CardCom takes the card from it
  monthly: number
  charges: number            // how many future monthly charges
  firstCharge: string        // dd/MM/yyyy
  description: string
  returnValue: string        // max 50 chars, echoed in CardCom's standing-order reports
  name: string
  email?: string | null
  phone?: string | null
}

/** Next monthly charge date (Israel time) as dd/MM/yyyy, clamped to the month's last day. */
export function nextMonthlyDate(from: Date): string {
  const [y, m, d] = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem' }).format(from).split('-').map(Number)
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate()   // last day of the following month
  const t = new Date(Date.UTC(y, m, Math.min(d, last)))
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(t.getUTCDate())}/${p(t.getUTCMonth() + 1)}/${t.getUTCFullYear()}`
}

/** Open a standing order at CardCom (its "Name to Value" interface; v11 can only
 *  read them). CardCom then charges the card every month by itself. NOT idempotent:
 *  every call opens another standing order, so callers must run it once per payment. */
export async function createRecurring(creds: CardcomCreds, p: RecurringParams): Promise<{ ok: boolean; recurringId?: string; accountId?: string; error?: string }> {
  const form = new URLSearchParams({
    TerminalNumber: String(creds.terminal),
    UserName: creds.apiName,
    codepage: '65001',
    Operation: 'NewAndUpdate',
    LowProfileDealGuid: p.lowProfileId,
    'Account.CompanyName': p.name.slice(0, 50),
    // Donors share phones and emails - never merge two of them into one customer card.
    'Account.DontCheckForDuplicate': 'true',
    'RecurringPayments.InternalDecription': p.description.slice(0, 50),
    'RecurringPayments.NextDateToBill': p.firstCharge,
    'RecurringPayments.TotalNumOfBills': String(p.charges),
    'RecurringPayments.FinalDebitCoinId': '1',
    'RecurringPayments.TimeIntervalId': '1',
    'RecurringPayments.ReturnValue': p.returnValue.slice(0, 50),
    'RecurringPayments.FlexItem.InvoiceDescription': p.description.slice(0, 50),
    'RecurringPayments.FlexItem.Price': String(p.monthly),
    'RecurringPayments.FlexItem.IsPriceIncludeVat': 'true',
  })
  if (p.email) form.set('Account.Email', p.email)
  if (p.phone) form.set('Account.PhMobile', p.phone)
  const res = await fetch('https://secure.cardcom.solutions/interface/RecurringPayment.aspx', { method: 'POST', body: form, signal: AbortSignal.timeout(20_000) })
  const out = new URLSearchParams(await res.text())
  if (out.get('ResponseCode') !== '0') return { ok: false, error: out.get('Description') || `code ${out.get('ResponseCode')}` }
  return { ok: true, recurringId: out.get('Recurring0.RecurringId') || undefined, accountId: out.get('AccountId') || undefined }
}

export interface RecurringCharge { RowID?: number; RecurringId?: number; PaymentNum?: number; Status?: string; SumToBill?: number }

/** Look up one actual monthly charge. CardCom defines this as a GET with a JSON
 *  body, which fetch() refuses to send - hence node:https. Needs the API password. */
export function getRecurringCharge(creds: CardcomCreds, rowId: number): Promise<RecurringCharge | null> {
  const body = JSON.stringify({ apiUserName: creds.apiName, apiPassword: creds.apiPassword, RowId: rowId })
  return new Promise((resolve, reject) => {
    const req = request(`${BASE}/RecuringPayments/GetRecurringPaymentHistory`, {
      method: 'GET', timeout: 15_000,
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) },
    }, res => {
      let out = ''
      res.setEncoding('utf8').on('data', c => { out += c }).on('error', reject).on('end', () => {
        try {
          const d = JSON.parse(out) as { ResponseCode?: number; RecurringPaymentHistory?: RecurringCharge[] | null }
          resolve(d.ResponseCode === 0 ? (d.RecurringPaymentHistory || []).find(r => r.RowID === rowId) || null : null)
        } catch (e) { reject(e) }
      })
    })
    req.on('timeout', () => req.destroy(new Error('timeout'))).on('error', reject)
    req.end(body)
  })
}

/** Link to an issued document (receipt). Needs the API password. */
export async function getDocumentUrl(creds: CardcomCreds, docType: string, docNumber: number): Promise<string | null> {
  const r = await post<{ ResponseCode?: number; DocUrl?: string | null }>('Documents/CreateDocumentUrl', {
    ApiName: creds.apiName, ApiPassword: creds.apiPassword, DocumentType: docType, DocumentNumber: docNumber,
  })
  return r.ResponseCode === 0 ? r.DocUrl || null : null
}
