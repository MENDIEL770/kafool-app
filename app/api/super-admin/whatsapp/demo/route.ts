import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { sendWhatsAppMedia, whatsappState } from '@/lib/whatsapp'
import { amountText, buildDonationMessages, type WaMessages } from '@/lib/whatsapp-messages'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms))

// Send a full sample of what a donation triggers - donor thank-you, the share
// message (with an image), and the ambassador's update - built by the same code
// as real donations, for a real campaign's title and wording. Sample donor /
// ambassador data only; nothing is recorded and there is no SMS fallback.
// Messages are spaced out (random 8-14s) on top of GreenAPI's own send delay.
export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single()
  if (profile?.role !== 'super_admin') return NextResponse.json({ error: 'אין הרשאה' }, { status: 403 })

  const b = await req.json().catch(() => ({})) as {
    donorPhone?: string; ambassadorPhone?: string; donorName?: string
    monthly?: number; months?: number; campaignSlug?: string; imageUrl?: string; kind?: 'one_time' | 'hok'
    ambassadorName?: string; anonymous?: boolean
  }
  const hok = b.kind === 'hok'
  const donorPhone = String(b.donorPhone || '').trim()
  const ambassadorPhone = String(b.ambassadorPhone || '').trim()
  if (donorPhone.replace(/\D/g, '').length < 9) return NextResponse.json({ error: 'מספר התורם לא תקין' }, { status: 400 })
  const monthly = Math.max(1, Number(b.monthly) || 0)
  const months = Math.max(0, Math.round(Number(b.months) || 0))

  const state = await whatsappState(true)
  if (state !== 'authorized') return NextResponse.json({ error: `המספר לא מחובר (${state})` }, { status: 400 })

  const svc = await createServiceClient()
  const { data: c } = await svc.from('campaigns').select('title, slug, org_id').eq('slug', String(b.campaignSlug || 'einav')).maybeSingle()
  if (!c) return NextResponse.json({ error: 'הקמפיין לא נמצא' }, { status: 400 })
  let messages: WaMessages | undefined
  if (c.org_id) {
    const { data: org } = await svc.from('organizations').select('whatsapp_config').eq('id', c.org_id).maybeSingle()
    messages = (org as { whatsapp_config?: { messages?: WaMessages } } | null)?.whatsapp_config?.messages
  }

  const base = process.env.NEXT_PUBLIC_BASE_URL || 'https://www.kafool.com'
  const total = hok && months > 0 ? monthly * months : monthly
  const msgs = buildDonationMessages(messages, {
    donorName: String(b.donorName || 'ישראל ישראלי'), donorPhone, anonymous: !!b.anonymous,
    campaignTitle: c.title || '', link: `${base}/${c.slug}`,
    amount: hok ? amountText({ total, paymentType: 'hok', monthly, installments: months }) : amountText({ total }),
    group: { name: 'קבוצת ההדגמה', managerName: String(b.ambassadorName || '').trim() || null, raised: 6000, goal: 10000 },
  })
  const image = String(b.imageUrl || '').trim() || msgs.share.media_url

  const plan: { to: string; label: string; text: string; media: string | null }[] = [
    { to: donorPhone, label: 'תודה לתורם', text: msgs.donor.text, media: msgs.donor.media_url },
    { to: donorPhone, label: 'הודעה להעברה לחברים', text: msgs.share.text, media: image },
  ]
  if (ambassadorPhone.replace(/\D/g, '').length >= 9 && msgs.ambassador) {
    plan.push({ to: ambassadorPhone, label: 'עדכון לשגריר', text: msgs.ambassador.text, media: msgs.ambassador.media_url })
  }

  const results: { label: string; ok: boolean; error?: string }[] = []
  for (let i = 0; i < plan.length; i++) {
    if (i > 0) await sleep(8000 + Math.floor(Math.random() * 6000))
    const p = plan[i]
    const r = await sendWhatsAppMedia(p.to, p.text, p.media)
    results.push({ label: p.label, ok: r.success, error: r.error })
  }
  return NextResponse.json({ ok: results.every(r => r.ok), results })
}
