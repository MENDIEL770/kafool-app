import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { recordJaffaCheckout } from '@/lib/jaffa/record'
import { rateLimit, clientIp } from '@/lib/rate-limit'

export const runtime = 'nodejs'

// Called by the thank-you page with the checkout id the donation form kept.
export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => ({}))
  const id = String(b.lowProfileId || '')
  if (!/^[0-9a-f-]{36}$/i.test(id) || !rateLimit(`jf-verify:${clientIp(req)}`, 60, 60_000)) return NextResponse.json({ confirmed: false })
  const supabase = await createServiceClient()
  const note = await recordJaffaCheckout(supabase, id).catch(() => 'error')
  if (!/recorded|duplicate/.test(note)) return NextResponse.json({ confirmed: false })
  const { data: c } = await supabase.from('jaffa_checkouts').select('low_profile_code').eq('id', id).maybeSingle()
  const { data: d } = await supabase.from('donations').select('receipt_url').eq('kesher_transaction_id', `jf:${(c as { low_profile_code?: string } | null)?.low_profile_code}`).maybeSingle()
  return NextResponse.json({ confirmed: true, receiptUrl: (d as { receipt_url?: string | null } | null)?.receipt_url || null })
}
