import type { SupabaseClient } from '@supabase/supabase-js'
import { intentCompleted } from './abandoned'

const DAY = 86_400_000
const TZ = 'Asia/Jerusalem'
// 'YYYY-MM-DD' of the Israeli calendar day (the server runs in UTC).
const dayKey = (d: Date | string) => new Date(d).toLocaleDateString('en-CA', { timeZone: TZ })

export interface DayTotal { key: string; label: string; full: string; amount: number; count: number }

/**
 * Completed donations per Israeli day, oldest first, ending today.
 * Pages through the rows: PostgREST returns at most 1000 per request.
 */
export async function dailyTotals(
  supabase: SupabaseClient, by: { org_id: string } | { campaign_id: string }, days = 14,
): Promise<DayTotal[]> {
  const now = Date.now()
  const [column, id] = Object.entries(by)[0]
  const totals = new Map<string, DayTotal>()
  // Step back from midday, so a clock change never skips or repeats a day.
  const noon = new Date(`${dayKey(new Date(now))}T12:00:00Z`).getTime()
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(noon - i * DAY)
    const key = dayKey(d)
    totals.set(key, {
      key, amount: 0, count: 0,
      label: d.toLocaleDateString('he-IL', { timeZone: TZ, day: 'numeric', month: 'numeric' }),
      full: i === 0 ? 'היום' : d.toLocaleDateString('he-IL', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long' }),
    })
  }
  const since = new Date(now - (days + 1) * DAY).toISOString()
  const PAGE = 1000
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from('donations').select('id, amount, created_at')
      .eq(column, id).eq('payment_status', 'completed').gte('created_at', since)
      .order('created_at', { ascending: false }).order('id')
      .range(from, from + PAGE - 1)
    if (error) { console.error('dailyTotals:', error); break }
    for (const d of data ?? []) {
      const t = totals.get(dayKey(d.created_at))
      if (t) { t.amount += Number(d.amount) || 0; t.count++ }
    }
    if (!data || data.length < PAGE) break
  }
  return [...totals.values()]
}

/**
 * Donors who started and didn't finish in the last 7 days, per campaign.
 * `admin` must be the service client (donation_intents is RLS-locked), so pass
 * only campaign ids the signed-in user was already allowed to read.
 */
export async function openCarts(admin: SupabaseClient, campaignIds: string[]): Promise<Map<string, number>> {
  const out = new Map<string, number>()
  if (campaignIds.length === 0) return out
  const now = Date.now()
  const since = new Date(now - 7 * DAY).toISOString()
  const { data: intents } = await admin
    .from('donation_intents').select('campaign_id, phone, amount, custom_data, donor_email, created_at')
    .in('campaign_id', campaignIds).gte('created_at', since)
    .lt('created_at', new Date(now - 30 * 60_000).toISOString())   // Bit can take up to half an hour
    .order('created_at', { ascending: false }).limit(1000)
  if (!intents?.length) return out
  const { data: done } = await admin
    .from('donations').select('campaign_id, donor_phone, donor_name, donor_email, amount, created_at')
    .in('campaign_id', campaignIds).eq('payment_status', 'completed').gte('created_at', since)
    .order('created_at', { ascending: false }).limit(1000)
  for (const it of intents) {
    const cd = (it.custom_data || {}) as Record<string, unknown>
    const completed = intentCompleted(
      { phone: it.phone, donor_email: it.donor_email, name: cd.__name, amount: it.amount, created_at: it.created_at },
      (done ?? []).filter(d => d.campaign_id === it.campaign_id),
    )
    if (!completed) out.set(it.campaign_id, (out.get(it.campaign_id) ?? 0) + 1)
  }
  return out
}

export function timeAgo(iso: string): string {
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000))
  if (mins < 1) return 'עכשיו'
  if (mins < 60) return `לפני ${mins} דק׳`
  const hrs = Math.round(mins / 60)
  if (hrs < 24) return hrs === 1 ? 'לפני שעה' : hrs === 2 ? 'לפני שעתיים' : `לפני ${hrs} שעות`
  const days = Math.round(hrs / 24)
  if (days < 7) return days === 1 ? 'אתמול' : days === 2 ? 'לפני יומיים' : `לפני ${days} ימים`
  return new Date(iso).toLocaleDateString('he-IL', { timeZone: TZ, day: 'numeric', month: 'short' })
}
