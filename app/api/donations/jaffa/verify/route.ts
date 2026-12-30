import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { checkoutByCode, jaffaError, logJaffa, recordJaffaCheckout } from '@/lib/jaffa/record'
import { rateLimit, clientIp } from '@/lib/rate-limit'

export const runtime = 'nodejs'

// Called by the thank-you page with the checkout id the donation form kept, or with the
// LowProfileCode from the address when the donor came back in another browser (Bit app).
export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => ({}))
  if (!rateLimit(`jf-verify:${clientIp(req)}`, 60, 60_000)) return NextResponse.json({ confirmed: false })
  const supabase = await createServiceClient()
  const own = String(b.lowProfileId || '')
  const id = /^[0-9a-f-]{36}$/i.test(own) ? own : await checkoutByCode(supabase, String(b.code || ''))
  if (!id) return NextResponse.json({ confirmed: false })
  const note = await recordJaffaCheckout(supabase, id).catch(jaffaError)
  if (!/recorded|duplicate/.test(note)) {
    if (b.last === true) await logJaffa(supabase, id, `thanks page: ${note}`)
    return NextResponse.json({ confirmed: false })
  }
  const { data: c } = await supabase.from('jaffa_checkouts').select('low_profile_code').eq('id', id).maybeSingle()
  const { data: d } = await supabase.from('donations').select('receipt_url').eq('kesher_transaction_id', `jf:${(c as { low_profile_code?: string } | null)?.low_profile_code}`).maybeSingle()
  return NextResponse.json({ confirmed: true, receiptUrl: (d as { receipt_url?: string | null } | null)?.receipt_url || null })
}
