import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { webhookAuthorized } from '@/lib/webhook-auth'
import { recordJaffaCheckout } from '@/lib/jaffa/record'

export const runtime = 'nodejs'

// JAFFA posts here after a payment. The report is unsigned, so it is only a trigger:
// the payment itself is read back from JAFFA. Only field names are logged, because
// the body holds donor details and its exact shape isn't documented.
export async function POST(req: NextRequest) {
  const ref = req.nextUrl.searchParams.get('ref') || ''
  if (!webhookAuthorized(req) || !/^[0-9a-f-]{36}$/i.test(ref)) return NextResponse.json({ ok: true })
  const raw = await req.text().catch(() => '')
  let fields: string[] = []
  try { fields = Object.keys(JSON.parse(raw)) } catch { fields = [...new URLSearchParams(raw).keys()].map(k => k.slice(0, 60)) }
  const supabase = await createServiceClient()
  const note = await recordJaffaCheckout(supabase, ref).catch(e => `jaffa error: ${e instanceof Error ? e.message : String(e)}`)
  await supabase.from('webhook_logs').insert({ source: 'jaffa', ip: req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown', body: { ref, fields: fields.slice(0, 60) }, note })
  return NextResponse.json({ ok: true })
}
