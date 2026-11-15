import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { greenSetup, whatsappProvider, whatsappSenderNumber, whatsappState } from '@/lib/whatsapp'

async function requireSuperAdmin() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) }
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single()
  if (profile?.role !== 'super_admin') return { error: NextResponse.json({ error: 'אין הרשאה' }, { status: 403 }) }
  return { ok: true }
}

// GET → the platform number's connection state, what's configured, and the
// last 7 days of sends (WhatsApp / failed / SMS fallbacks).
export async function GET() {
  const g = await requireSuperAdmin(); if ('error' in g) return g.error
  const svc = await createServiceClient()
  const since = new Date(Date.now() - 7 * 86_400_000).toISOString()
  const week = () => svc.from('whatsapp_outbox').select('id', { count: 'exact', head: true }).gte('created_at', since)
  const [s, f, m] = await Promise.all([
    week().eq('status', 'sent'),
    week().eq('status', 'failed'),
    week().gt('sms_at', new Date(0).toISOString()), // epoch = "no fallback wanted"
  ])
  const sent = s.count ?? 0, failed = f.count ?? 0, sms = m.count ?? 0

  return NextResponse.json({
    provider: whatsappProvider(),
    state: await whatsappState(true),
    number: whatsappSenderNumber(),
    webhookToken: !!process.env.GREENAPI_WEBHOOK_TOKEN,
    sms: !!process.env.YEMOT_API_KEY,
    week: { sent, failed, sms },
  })
}

// POST { delaySec } → configure the GreenAPI instance: message spacing + the
// delivery-status webhook (for the SMS fallback). The instance reboots (~5 min).
export async function POST(req: NextRequest) {
  const g = await requireSuperAdmin(); if ('error' in g) return g.error
  const token = process.env.GREENAPI_WEBHOOK_TOKEN
  if (!token) return NextResponse.json({ error: 'הגדירו קודם את GREENAPI_WEBHOOK_TOKEN ב-Vercel' }, { status: 400 })
  const { delaySec } = await req.json().catch(() => ({}))
  const delayMs = Math.min(300, Math.max(1, Number(delaySec) || 10)) * 1000
  const base = process.env.NEXT_PUBLIC_BASE_URL || 'https://www.kafool.com'
  const r = await greenSetup(`${base}/api/webhooks/greenapi`, token, delayMs)
  if (!r.success) return NextResponse.json({ error: r.error || 'ההגדרה נכשלה' }, { status: 500 })
  return NextResponse.json({ ok: true, delaySec: delayMs / 1000 })
}
