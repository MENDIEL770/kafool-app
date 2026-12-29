import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { webhookAuthorized } from '@/lib/webhook-auth'
import { noteCardcomCharge, noteCardcomReceipt, recordCardcomDonation } from '@/lib/cardcom/record'

export const runtime = 'nodejs'

// CardCom's numeric document codes → the names its v11 API takes (receipts only).
const DOC_TYPES: Record<string, string> = { '1': 'TaxInvoiceAndReceipt', '3': 'Receipt', '400': 'ReceiptForTaxInvoice', '405': 'DonationReceipt' }

// CardCom posts here (server→server) after a transaction. We treat it only as a
// trigger and verify via GetLpResult (lib/cardcom/record). Always return 200 fast
// so CardCom doesn't retry.
export async function POST(req: NextRequest) {
  if (!webhookAuthorized(req)) return NextResponse.json({ ok: true })

  let body: Record<string, unknown> = {}
  try {
    const ct = req.headers.get('content-type') || ''
    const raw = await req.text()
    if (ct.includes('application/json')) body = JSON.parse(raw)
    else { try { body = JSON.parse(raw) } catch { new URLSearchParams(raw).forEach((v, k) => { body[k] = v }) } }
  } catch { return NextResponse.json({ ok: true }) }

  const lowProfileId = String(body.LowProfileId || body.LowProfileCode || body.lowprofilecode || '').trim()
  const returnValue = String(body.ReturnValue || body.returnvalue || '')
  const [campaignId] = returnValue.split('|')

  // Never keep the reusable card token or the ID number in the log.
  const logged = JSON.parse(JSON.stringify(body, (k, v) => /token|identitynumber/i.test(k) && v ? '[removed]' : v))

  const supabase = await createServiceClient()
  // Log the raw call so we can see exactly what CardCom sends.
  let logId: string | null = null
  try {
    const { data } = await supabase.from('webhook_logs').insert({ source: 'cardcom', ip: req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown', body: logged }).select('id').single()
    logId = (data as { id?: string })?.id ?? null
  } catch { /* logging is best-effort */ }

  let note = 'cardcom: no lowProfileId'
  // Monthly standing-order reports (if the merchant turned them on). The full
  // commitment was already counted at signup, so these never add to the total.
  const rowId = Number(body.RowID ?? body.RowId) || 0
  if (body.RecordType) note = `cardcom standing order ${body.RecurringId}: ${body.RecordType} (logged only)`
  if (body.RecordType === 'DetailRecurring' && body.RecurringId && rowId) {
    try { note = await noteCardcomCharge(supabase, { recurringId: String(body.RecurringId), rowId }) }
    catch (e) { note = `cardcom charge report error: ${e instanceof Error ? e.message : String(e)}` }
  }
  // Document report ("Reporting document creation to an external system").
  const docNumber = Number(body.DocNumber) || 0
  const docType = DOC_TYPES[String(body.DocType)]
  const accountId = String(body.ExtReadInvoiceHead_CustomerNumber || '')
  if (docNumber && docType && accountId) {
    try { note = await noteCardcomReceipt(supabase, { accountId, docType, docNumber }) }
    catch (e) { note = `cardcom receipt error: ${e instanceof Error ? e.message : String(e)}` }
  }
  if (lowProfileId && campaignId) {
    try { note = await recordCardcomDonation(supabase, { lowProfileId, campaignId }) }
    catch (e) { note = `cardcom error: ${e instanceof Error ? e.message : String(e)}` }
  }
  console.log('CardCom webhook:', note)
  if (logId) { try { await supabase.from('webhook_logs').update({ note }).eq('id', logId) } catch { /* ignore */ } }

  return NextResponse.json({ ok: true })
}
