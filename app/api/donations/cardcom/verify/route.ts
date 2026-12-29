import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { recordCardcomDonation } from '@/lib/cardcom/record'
import { rateLimit, clientIp } from '@/lib/rate-limit'

export const runtime = 'nodejs'

// Called from the /thanks page (with the LowProfileId the modal stashed) to
// confirm + record the CardCom donation — a fast, idempotent backstop to the
// webhook so the donor sees confirmation even if the webhook lags.
export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => ({}))
  const lowProfileId = String(b.lowProfileId || '').trim()
  const campaignId = String(b.campaignId || '').trim()
  if (!lowProfileId || !campaignId || !rateLimit(`cc-verify:${clientIp(req)}`, 60, 60_000)) return NextResponse.json({ confirmed: false })

  const supabase = await createServiceClient()
  const note = await recordCardcomDonation(supabase, { lowProfileId, campaignId }).catch(() => 'error')
  const confirmed = /recorded|duplicate/.test(note)
  // Postponed charge: tell the donor when the card will actually be charged.
  let startsAt: string | null = null
  let receiptUrl: string | null = null
  if (confirmed) {
    const { data } = await supabase.from('donations').select('custom_data, receipt_url').eq('campaign_id', campaignId).eq('kesher_raw->>lowProfileId', lowProfileId).maybeSingle()
    const d = data as { custom_data?: Record<string, unknown> | null; receipt_url?: string | null } | null
    startsAt = String(d?.custom_data?.__starts_at || '') || null
    receiptUrl = d?.receipt_url || null
  }
  return NextResponse.json({ confirmed, startsAt, receiptUrl })
}
