import { after } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { sweepJaffaCheckouts } from '@/lib/jaffa/record'
import { notFound } from 'next/navigation'
import DonorsClient from './DonorsClient'

export default async function CampaignDonorsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ add?: string }> }) {
  const { id } = await params
  const supabase = await createClient()

  const { data: campaign } = await supabase
    .from('campaigns')
    .select('id, title, slug, raised_amount, goal_amount, org_id, settings')
    .eq('id', id)
    .single()

  if (!campaign) notFound()

  // JAFFA: catch payments whose donor never made it back to the thank-you page.
  if ((campaign.settings as { payment?: { provider?: string } } | null)?.payment?.provider === 'jaffa') {
    after(async () => sweepJaffaCheckouts(await createServiceClient(), id))
  }

  // Donation button plans configured for this campaign (fallback to plain amounts)
  const settings = (campaign.settings || {}) as {
    donation_plans?: { amount: number; label?: string | null }[]
    donation_amounts?: number[]
  }
  const plans = settings.donation_plans?.length
    ? settings.donation_plans.filter(p => p.amount > 0).map(p => ({ amount: p.amount, label: p.label ?? null }))
    : (settings.donation_amounts || []).map(amount => ({ amount, label: null }))

  // receipt_url is a dedicated column (added by migration); the receipt also lives
  // in kesher_raw.receiptLink, so fall back gracefully if the column isn't there yet.
  const donBase = 'id, amount, donor_name, donor_phone, donor_email, dedication, payment_status, created_at, kesher_transaction_id, group_id, payment_type, installments, monthly_amount, custom_data, kesher_raw'
  // Paged: PostgREST returns at most 1000 rows per request, and a busy campaign
  // has more. Archived (soft-deleted) donations are left out of the list.
  async function loadAll(cols: string) {
    const rows: unknown[] = []
    for (let from = 0; ; from += 1000) {
      const r = await supabase.from('donations').select(cols)
        .eq('campaign_id', id).neq('payment_status', 'archived')
        .order('created_at', { ascending: false }).order('id')
        .range(from, from + 999)
      if (r.error) return { rows: null, error: r.error }
      rows.push(...(r.data ?? []))
      if (!r.data || r.data.length < 1000) return { rows, error: null }
    }
  }
  let donations: unknown[] | null = null
  {
    const r = await loadAll(donBase + ', receipt_url')
    if (r.error && /receipt_url/i.test(r.error.message)) {
      donations = (await loadAll(donBase)).rows
    } else {
      donations = r.rows
    }
  }

  const { data: groups } = await supabase
    .from('groups')
    .select('id, name')
    .eq('campaign_id', id)
    .order('created_at')

  // Org payment provider - distinguishes Kesher vs Nedarim as the donation source.
  const { data: org } = await supabase
    .from('organizations')
    .select('payment_provider')
    .eq('id', campaign.org_id)
    .maybeSingle()

  return <DonorsClient openAdd={!!(await searchParams).add} campaign={campaign} donations={(donations || []) as Parameters<typeof DonorsClient>[0]['donations']} groups={groups || []} plans={plans} paymentProvider={(org?.payment_provider as string) || 'kesher'} />
}
