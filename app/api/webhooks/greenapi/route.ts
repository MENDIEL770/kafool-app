import { NextRequest, NextResponse } from 'next/server'
import { timingSafeEqual } from 'crypto'
import { createServiceClient } from '@/lib/supabase/server'
import { greenInstanceId } from '@/lib/whatsapp'
import { handleWhatsAppStatus } from '@/lib/whatsapp-outbox'

export const dynamic = 'force-dynamic'

function safeEq(a: string, b: string): boolean {
  const x = Buffer.from(a), y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}

// GreenAPI notifications for the platform number. Only delivery statuses are
// acted on: noAccount / failed → the SMS fallback (see handleWhatsAppStatus).
// GreenAPI sends the instance's webhookUrlToken as "Authorization: Bearer …";
// without GREENAPI_WEBHOOK_TOKEN set, every call is rejected.
export async function POST(req: NextRequest) {
  const secret = process.env.GREENAPI_WEBHOOK_TOKEN
  const auth = req.headers.get('authorization') || ''
  if (!secret || !safeEq(auth.replace(/^Bearer\s+/i, ''), secret)) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  }

  const ev = await req.json().catch(() => null) as {
    typeWebhook?: string; instanceData?: { idInstance?: number | string }
    idMessage?: string; status?: string; description?: string
  } | null
  // Ack everything else so GreenAPI doesn't retry.
  if (!ev || ev.typeWebhook !== 'outgoingMessageStatus') return NextResponse.json({ ok: true })
  if (String(ev.instanceData?.idInstance ?? '') !== (greenInstanceId() || '')) return NextResponse.json({ ok: true })

  const supabase = await createServiceClient()
  await handleWhatsAppStatus(supabase, ev).catch(e => console.error('whatsapp webhook error:', e))
  return NextResponse.json({ ok: true })
}
