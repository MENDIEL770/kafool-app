import type { SupabaseClient } from '@supabase/supabase-js'
import { getOrgCardcom } from './org'
import { createRecurring, getDocumentUrl, getLpResult, getRecurringCharge, nextMonthlyDate } from './client'
import { attachCustomData, recomputeCampaignRaised } from '../donations'

const httpsUrl = (u: unknown) => (typeof u === 'string' && u.startsWith('https://') ? u : null)

/** Record a CardCom donation from its LowProfileId - the source of truth is
 *  GetLpResult (never the webhook/redirect payload). Idempotent on the CardCom
 *  transaction id. Called from both the webhook and the /thanks verify endpoint. */
export async function recordCardcomDonation(
  supabase: SupabaseClient,
  args: { lowProfileId: string; campaignId: string },
): Promise<string> {
  if (!args.lowProfileId || !args.campaignId) return 'cardcom: missing lp/campaign'

  const { data: campaign } = await supabase
    .from('campaigns').select('org_id, title').eq('id', args.campaignId).maybeSingle()
  if (!campaign) return `cardcom: campaign ${args.campaignId} not found`
  const orgId = (campaign as { org_id: string }).org_id

  const creds = await getOrgCardcom(supabase, orgId)
  if (!creds) return 'cardcom: org not configured'

  const r = await getLpResult(creds, args.lowProfileId)
  if (r.ResponseCode !== 0) return `cardcom lp ${args.lowProfileId}: not approved (${r.Description || r.ResponseCode})`

  // What this payment is for was fixed by our server when the page was created and
  // comes back signed by CardCom - never trust the campaign/months a caller sends.
  const [rvCampaign, groupSlug = '', monthsRaw = '0', anonRaw = '', chargeDate = '', amountRaw = ''] = String(r.ReturnValue || '').split('|')
  if (rvCampaign !== args.campaignId) return `cardcom lp ${args.lowProfileId}: belongs to another campaign`
  const months = Math.max(0, Math.round(Number(monthsRaw)) || 0)

  const t = r.TranzactionInfo
  // Future date: nothing is charged now. The issuer approved the amount (701 = J5
  // approval) and the card was saved; the amount comes from our own ReturnValue.
  const future = !!chargeDate
  const paid = future ? Number(amountRaw) || 0 : Number(t?.Amount) || 0
  if (paid <= 0 || t?.IsRefund) return `cardcom lp ${args.lowProfileId}: no charge`
  if (future && (!r.TokenInfo?.Token || (t?.ResponseCode != null && ![0, 700, 701].includes(t.ResponseCode)))) return `cardcom lp ${args.lowProfileId}: card not approved for a future charge`

  const txn = `cc:${future ? args.lowProfileId : r.TranzactionId || args.lowProfileId}`
  const receiptUrl = httpsUrl(r.DocumentInfo?.DocumentUrl)
  const { data: existing } = await supabase.from('donations').select('id, payment_status, receipt_url').eq('kesher_transaction_id', txn).maybeSingle()
  if (existing) {
    const e = existing as { id: string; payment_status?: string; receipt_url?: string | null }
    // The receipt can be ready a moment after the charge - pick it up on the next call.
    if (!e.receipt_url && receiptUrl) await supabase.from('donations').update({ receipt_url: receiptUrl }).eq('id', e.id)
    const st = e.payment_status
    return st === 'pending' || st === 'failed' ? `cardcom: ${txn} is ${st}` : `cardcom: duplicate ${txn}`
  }

  const anon = anonRaw === 'anon'   // the donor asked not to be named: kept for the org, hidden on the public pages
  const name = (r.UIValues?.CardOwnerName || t?.CardOwnerName || '').trim() || null
  const phone = (r.UIValues?.CardOwnerPhone || t?.CardOwnerPhone || '').trim() || null
  const email = (r.UIValues?.CardOwnerEmail || t?.CardOwnerEmail || '').trim() || null

  let groupId: string | null = null
  if (groupSlug.trim()) {
    const { data: g } = await supabase.from('groups').select('id').eq('campaign_id', args.campaignId).eq('slug', groupSlug.trim()).maybeSingle()
    groupId = (g as { id?: string })?.id ?? null
  }

  // Keep the reference data only: no card token, no ID number (donation rows are
  // readable by more people than the card vault is).
  const raw = {
    lowProfileId: args.lowProfileId, TranzactionId: r.TranzactionId, ReturnValue: r.ReturnValue, Operation: r.Operation,
    ExternalPaymentVector: r.ExternalPaymentVector, Amount: t?.Amount, ApprovalNumber: t?.ApprovalNumber,
    Last4: t?.Last4CardDigitsString, Brand: t?.Brand, NumberOfPayments: t?.NumberOfPayments,
  }

  // A standing order is recorded at first with only what was really paid (month 1).
  const isHok = months > 1
  const { data: inserted, error } = await supabase.from('donations').insert({
    campaign_id: args.campaignId, org_id: orgId, amount: paid, currency: 'ILS',
    donor_name: name, donor_phone: phone, donor_email: email,
    group_id: groupId, payment_status: future ? 'pending' : 'completed',   // future: until the charge is really scheduled
    payment_type: isHok ? 'hok' : 'one_time',
    ...(isHok ? { monthly_amount: paid, installments: 1 } : {}),
    kesher_transaction_id: txn, kesher_raw: raw, receipt_url: receiptUrl,
    ...(anon ? { custom_data: { anonymous: 'true' } } : {}),
  }).select('id').single()
  // The webhook and the thank-you page race; the unique transaction id lets one win.
  if (error) return error.code === '23505' ? `cardcom: ${future ? `${txn} is being handled` : `duplicate ${txn}`}` : `cardcom insert error: ${error.message}`
  const donationId = (inserted as { id: string }).id

  // Only the winner of the insert gets here, so the standing order opens once.
  let hokNote = ''
  let hokData: Record<string, string> = {}
  if (isHok || future) {
    const [y, m, d] = chargeDate.split('-')
    const firstCharge = future ? `${d}/${m}/${y}` : nextMonthlyDate(new Date())
    const total = isHok ? months : 1
    const res = await createRecurring(creds, {
      lowProfileId: args.lowProfileId, monthly: paid, charges: future ? total : months - 1, firstCharge,
      description: `תרומה - ${(campaign as { title?: string }).title || ''}`.trim(),
      returnValue: donationId, name: name || 'תורם', email, phone,
    }).catch((e: unknown) => ({ ok: false as const, recurringId: undefined, accountId: undefined, error: e instanceof Error ? e.message : String(e) }))
    if (res.ok) {
      // Approved for the whole commitment → it counts now, even before the money moves.
      await supabase.from('donations').update({
        payment_status: 'completed', amount: paid * total, ...(isHok ? { installments: months } : {}),
        kesher_obligation_ref: res.recurringId || null,
        kesher_raw: { ...raw, cardcomAccountId: res.accountId },   // links later monthly receipts to this donation
      }).eq('id', donationId)
      if (future) hokData = { __starts_at: firstCharge }
      hokNote = `, standing order ${res.recurringId || '?'} opened, next charge ${firstCharge}`
    } else if (future) {
      // No charge was scheduled and none was made - this must not count as a donation.
      await supabase.from('donations').update({ payment_status: 'failed', custom_data: { ...(anon ? { anonymous: 'true' } : {}), 'חיוב עתידי': 'הכרטיס אושר אך תזמון החיוב נכשל. יש לבדוק בקארדקום' } }).eq('id', donationId)
      return `cardcom ${txn}: SCHEDULING FAILED: ${res.error}`
    } else {
      hokData = { 'הוראת קבע': `לא אושרה (נגבה חודש אחד מתוך ${months}). יש לבדוק ולהקים בקארדקום` }
      hokNote = `, STANDING ORDER FAILED: ${res.error}`
    }
  }

  await attachCustomData(supabase, { donationId, campaignId: args.campaignId, phone, amount: paid, donorEmail: email })

  // attachCustomData replaces custom_data with the donor's form - add ours on top.
  const vector = String(r.ExternalPaymentVector || '').toLowerCase()
  const wallet = /apple|^11$/.test(vector) ? 'apple_pay' : /google|^15$/.test(vector) ? 'google_pay' : /bit|^(12|14|104)$/.test(vector) ? 'bit' : null
  const { data: now } = await supabase.from('donations').select('custom_data').eq('id', donationId).maybeSingle()
  const cd = ((now as { custom_data?: Record<string, unknown> | null } | null)?.custom_data) || {}
  await supabase.from('donations').update({
    custom_data: { ...cd, payment_method: wallet || (isHok ? 'hok' : 'credit'), ...(anon ? { anonymous: 'true' } : {}), ...hokData },
  }).eq('id', donationId)

  await recomputeCampaignRaised(supabase, args.campaignId)
  return `cardcom recorded ${txn}: ₪${paid}${isHok ? ` × ${months}` : ''} -> ${args.campaignId}${hokNote}`
}

/** CardCom reports every actual standing-order charge. The donation was already
 *  counted when it was approved, so this only notes on it how the charges are going.
 *  The report is unsigned: it is used as a pointer, and the status is read from CardCom. */
export async function noteCardcomCharge(supabase: SupabaseClient, args: { recurringId: string; rowId: number }): Promise<string> {
  const { data } = await supabase.from('donations').select('id, org_id, custom_data, kesher_transaction_id')
    .eq('kesher_obligation_ref', args.recurringId).like('kesher_transaction_id', 'cc:%').limit(5)
  for (const d of (data || []) as { id: string; org_id: string; custom_data: Record<string, unknown> | null }[]) {
    const creds = await getOrgCardcom(supabase, d.org_id)
    if (!creds?.apiPassword) continue
    const row = await getRecurringCharge(creds, args.rowId)
    if (!row || String(row.RecurringId) !== args.recurringId) continue
    const cd: Record<string, unknown> = { ...(d.custom_data || {}) }
    const num = Number(row.PaymentNum) || 1
    if (row.Status === 'SUCCESSFUL') {
      cd.__charges_done = String(Math.max(num, Number(cd.__charges_done) || 0))
      delete cd.__charge_problem
    } else if (row.Status !== 'PENDINGFORPROCESSING') cd.__charge_problem = `חיוב ${num} לא עבר`
    await supabase.from('donations').update({ custom_data: cd }).eq('id', d.id)
    return `cardcom standing order ${args.recurringId}: charge ${num} ${row.Status}`
  }
  return `cardcom standing order ${args.recurringId}: charge ${args.rowId} not matched (logged only)`
}

/** CardCom reports every document it issues. Monthly receipts of a standing order (and
 *  the receipt of a postponed charge) only arrive this way, after the charge itself.
 *  The link is fetched from CardCom, never taken from the unsigned report. */
export async function noteCardcomReceipt(supabase: SupabaseClient, args: { accountId: string; docType: string; docNumber: number }): Promise<string> {
  const label = `cardcom receipt ${args.docNumber}`
  const { data } = await supabase.from('donations').select('id, org_id, custom_data')
    .eq('kesher_raw->>cardcomAccountId', args.accountId).like('kesher_transaction_id', 'cc:%').limit(5)
  for (const d of (data || []) as { id: string; org_id: string; custom_data: Record<string, unknown> | null }[]) {
    const creds = await getOrgCardcom(supabase, d.org_id)
    if (!creds?.apiPassword) continue
    const url = httpsUrl(await getDocumentUrl(creds, args.docType, args.docNumber))
    if (!url) continue
    const kept = Array.isArray(d.custom_data?.__receipts) ? d.custom_data.__receipts as string[] : []
    // receipt_url always shows the latest one; every link is kept.
    await supabase.from('donations').update({
      receipt_url: url, custom_data: { ...(d.custom_data || {}), __receipts: kept.includes(url) ? kept : [...kept, url] },
    }).eq('id', d.id)
    return `${label} saved`
  }
  return `${label}: no matching standing order (logged only)`
}
