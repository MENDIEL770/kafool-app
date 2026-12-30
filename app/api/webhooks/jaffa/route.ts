import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { checkoutByCode, jaffaError, logJaffa, recordJaffaCheckout } from '@/lib/jaffa/record'

export const runtime = 'nodejs'

// JAFFA reports here after a payment. The report is unsigned, so it is only a trigger for
// a payment page we opened ourselves: the payment is read back from JAFFA. Only field names
// are logged, because the body holds donor details and its exact shape isn't documented.
async function handle(req: NextRequest) {
  const raw = req.method === 'POST' ? await req.text().catch(() => '') : ''
  const all = `${[...req.nextUrl.searchParams].map(p => p.join('=')).join(' ')} ${raw}`
  let fields: string[] = []
  try { fields = Object.keys(JSON.parse(raw)) } catch { fields = [...new URLSearchParams(raw).keys()].map(k => k.slice(0, 60)) }

  const supabase = await createServiceClient()
  let ref = all.match(/ref=([0-9a-f-]{36})/i)?.[1] ?? null
  if (!ref) ref = await checkoutByCode(supabase, all.match(/LowProfile(?:Code|Id)\W{1,8}([0-9a-f-]{36})/i)?.[1])
  if (!ref) return NextResponse.json({ ok: true })
  const note = await recordJaffaCheckout(supabase, ref).catch(jaffaError)
  if (!note.includes('unknown checkout')) await logJaffa(supabase, ref, `report: ${note}`, { method: req.method, fields: fields.slice(0, 60) })
  return NextResponse.json({ ok: true })
}
export const GET = handle
export const POST = handle
