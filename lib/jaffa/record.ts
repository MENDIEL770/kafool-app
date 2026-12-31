import type { SupabaseClient } from '@supabase/supabase-js'
import { decryptSecret } from '../crypto'
import { attachCustomData, recomputeCampaignRaised } from '../donations'
import { getJaffaPayments, type JaffaPayment } from './client'

export async function getJaffaGuid(supabase: SupabaseClient, campaignId: string): Promise<string | null> {
  const { data } = await supabase.from('jaffa_pages').select('page_guid').eq('campaign_id', campaignId).maybeSingle()
  return (decryptSecret((data as { page_guid?: string } | null)?.page_guid) || '').trim() || null
}

interface Checkout {
  id: string; campaign_id: string; low_profile_code: string | null; amount: number | string; months: number; method: string
  group_slug: string | null; anonymous: boolean; donor_name: string | null; donor_phone: string | null; donor_email: string | null
}
const num = (v: unknown) => Number(v) || 0
const same = (a: number, b: number) => Math.abs(a - b) < 0.01

/** The row that proves a charge: a real CardCom deal number, for the amount we asked for.
 *  A row on its own is not proof (JAFFA docs), so anything else is left unrecorded. */
export function paidRow(rows: JaffaPayment[], code: string, amount: number, months: number): JaffaPayment | null {
  return rows.find(r => num(r.DealNumber) > 0
    && (!r.txtLowProfileCode || r.txtLowProfileCode.toLowerCase() === code.toLowerCase())
    && [r.FullAmount, r.FullAmountNIS, r.AmountDonated, r.AmountOnTheReceipt].some(v => same(num(v), amount) || (months > 1 && same(num(v), amount * months)))) || null
}

/** Verify a checkout with JAFFA and record its donation once. Safe to call repeatedly. */
export async function recordJaffaCheckout(supabase: SupabaseClient, checkoutId: string): Promise<string> {
  const { data } = await supabase.from('jaffa_checkouts').select('*').eq('id', checkoutId).maybeSingle()
  const c = data as Checkout | null
  if (!c?.low_profile_code) return 'jaffa: unknown checkout'
  const guid = await getJaffaGuid(supabase, c.campaign_id)
  if (!guid) return 'jaffa: campaign not connected'

  const code = c.low_profile_code
  const amount = num(c.amount)
  const rows = await getJaffaPayments(guid, code)
  const row = paidRow(rows, code, amount, c.months)
  if (!row) {
    // Amounts and flags only, never donor details: enough to see why it didn't match.
    const seen = rows.slice(0, 3).map(r => `deal=${num(r.DealNumber) > 0} full=${r.FullAmount} nis=${r.FullAmountNIS} donated=${r.AmountDonated} receipt=${r.AmountOnTheReceipt}`).join(' | ')
    return `jaffa ${code}: ${rows.length ? `no matching charge for ${amount} (${seen})` : 'JAFFA shows no payment'}`
  }

  const isHok = c.months > 1
  // The whole commitment counts once JAFFA shows the rest of the standing order.
  const committed = isHok && num(row.RestOfPaymentsInKeva) > 0
  const totals = isHok
    ? { amount: committed ? amount * c.months : amount, monthly_amount: amount, installments: committed ? c.months : 1 }
    : { amount }
  const receiptUrl = row.ShortLink?.startsWith('https://') ? row.ShortLink : null
  const txn = `jf:${code}`
  const settle = () => supabase.from('jaffa_checkouts').update({ recorded_at: new Date().toISOString() }).eq('id', c.id)

  const { data: old } = await supabase.from('donations').select('id, installments, receipt_url, custom_data, payment_status').eq('kesher_transaction_id', txn).maybeSingle()
  if (old) {
    // The receipt and the standing order may appear a little after the charge.
    const e = old as { id: string; installments: number | null; receipt_url: string | null; custom_data: Record<string, unknown> | null; payment_status: string }
    const grow = committed && e.payment_status === 'completed' && num(e.installments) < c.months
    const patch: Record<string, unknown> = { ...(!e.receipt_url && receiptUrl ? { receipt_url: receiptUrl } : {}), ...(grow ? totals : {}) }
    if (grow) { const cd = { ...(e.custom_data || {}) }; delete cd['הוראת קבע']; patch.custom_data = cd }
    if (Object.keys(patch).length) await supabase.from('donations').update(patch).eq('id', e.id)
    if (grow) await recomputeCampaignRaised(supabase, c.campaign_id)
    if ((e.receipt_url || receiptUrl) && (!isHok || committed)) await settle()
    return `jaffa: duplicate ${txn}`
  }

  const { data: campaign } = await supabase.from('campaigns').select('org_id').eq('id', c.campaign_id).maybeSingle()
  if (!campaign) return 'jaffa: campaign not found'
  let groupId: string | null = null
  if (c.group_slug) {
    const { data: g } = await supabase.from('groups').select('id').eq('campaign_id', c.campaign_id).eq('slug', c.group_slug).maybeSingle()
    groupId = (g as { id?: string } | null)?.id ?? null
  }
  // Kept for an anonymous donor too: the flag below hides the name from the public pages.
  const [name, phone, email] = [c.donor_name, c.donor_phone, c.donor_email]
  const { data: inserted, error } = await supabase.from('donations').insert({
    campaign_id: c.campaign_id, org_id: (campaign as { org_id: string }).org_id, currency: 'ILS', ...totals,
    donor_name: name, donor_phone: phone, donor_email: email, group_id: groupId,
    payment_status: 'completed', payment_type: isHok ? 'hok' : 'one_time', kesher_transaction_id: txn, receipt_url: receiptUrl,
    ...(c.anonymous ? { custom_data: { anonymous: 'true' } } : {}),
    kesher_raw: { lowProfileId: code, DealNumber: row.DealNumber, RowID: row.RowID, ReceiptNo: row.ReceiptNo, FullAmount: row.FullAmount, RestOfPaymentsInKeva: row.RestOfPaymentsInKeva, Last4: row.Credit4Digit, Brand: row.CreditCardType },
  }).select('id').single()
  // The report and the thank-you page race; the unique transaction id lets one win.
  if (error) return error.code === '23505' ? `jaffa: duplicate ${txn}` : `jaffa insert error: ${error.message}`
  const donationId = (inserted as { id: string }).id

  await attachCustomData(supabase, { donationId, campaignId: c.campaign_id, phone, amount, donorEmail: email })
  const { data: now } = await supabase.from('donations').select('custom_data').eq('id', donationId).maybeSingle()
  await supabase.from('donations').update({
    custom_data: {
      ...((now as { custom_data?: Record<string, unknown> | null } | null)?.custom_data || {}),
      payment_method: isHok ? 'hok' : c.method === 'bit' ? 'bit' : 'credit',
      ...(c.anonymous ? { anonymous: 'true' } : {}),
      ...(isHok && !committed ? { 'הוראת קבע': `נגבה חודש אחד מתוך ${c.months}, ההמשך עוד לא אושר בג׳אפה` } : {}),
    },
  }).eq('id', donationId)
  await recomputeCampaignRaised(supabase, c.campaign_id)
  if (receiptUrl && (!isHok || committed)) await settle()
  return `jaffa recorded ${txn}: ₪${amount}${isHok ? ` × ${c.months}` : ''}`
}

/** Donors who paid and closed the page before we heard back: re-check a few open checkouts. */
export async function sweepJaffaCheckouts(supabase: SupabaseClient, campaignId?: string): Promise<void> {
  const ago = (min: number) => new Date(Date.now() - min * 60_000).toISOString()
  let q = supabase.from('jaffa_checkouts').select('id').is('recorded_at', null).not('low_profile_code', 'is', null)
    .lt('created_at', ago(3)).gt('created_at', ago(3 * 24 * 60))
  if (campaignId) q = q.eq('campaign_id', campaignId)
  const { data } = await q.order('created_at', { ascending: false }).limit(8)
  for (const c of (data || []) as { id: string }[]) {
    const note = await recordJaffaCheckout(supabase, c.id).catch(jaffaError)
    if (!/duplicate|shows no payment/.test(note)) await logJaffa(supabase, c.id, `sweep: ${note}`)
  }
}

export const jaffaError = (e: unknown) => `jaffa error: ${e instanceof Error ? e.message : String(e)}`

export async function logJaffa(supabase: SupabaseClient, ref: string, note: string, extra: Record<string, unknown> = {}): Promise<void> {
  await supabase.from('webhook_logs').insert({ source: 'jaffa', ip: 'server', body: { ref, ...extra }, note })
}

/** Our checkout for a CardCom LowProfileCode, as it appears in JAFFA's redirects and reports. */
export async function checkoutByCode(supabase: SupabaseClient, code: string | undefined): Promise<string | null> {
  if (!code || !/^[0-9a-f-]{36}$/i.test(code)) return null
  const { data } = await supabase.from('jaffa_checkouts').select('id').ilike('low_profile_code', code).limit(1)
  return (data as { id: string }[] | null)?.[0]?.id ?? null
}
