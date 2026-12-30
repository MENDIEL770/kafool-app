import { after, NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { openJaffaPage } from '@/lib/jaffa/client'
import { jaffaMethods } from '@/lib/jaffa/methods'
import { getJaffaGuid, sweepJaffaCheckouts } from '@/lib/jaffa/record'
import { rateLimit, clientIp } from '@/lib/rate-limit'

export const runtime = 'nodejs'
const BASE = process.env.NEXT_PUBLIC_BASE_URL || 'https://www.kafool.com'
const text = (v: unknown, max = 120) => String(v || '').trim().slice(0, max)

// Open a JAFFA payment page for a ₪ donation. Recording happens only after JAFFA confirms.
export async function POST(req: NextRequest) {
  if (!rateLimit(`jf-checkout:${clientIp(req)}`, 20, 60_000)) return NextResponse.json({ error: 'יותר מדי ניסיונות, נסו שוב בעוד דקה' }, { status: 429 })
  const b = await req.json().catch(() => ({}))
  const campaignId = text(b.campaignId), amount = Math.round(Number(b.amount) || 0)
  if (!campaignId || amount <= 0) return NextResponse.json({ error: 'bad request' }, { status: 400 })

  const supabase = await createServiceClient()
  const { data } = await supabase.from('campaigns').select('slug, title, settings').eq('id', campaignId).eq('status', 'active').is('archived_at', null).maybeSingle()
  const campaign = data as { slug: string; title: string | null; settings: { payment?: { provider?: string } } | null } | null
  if (!campaign || campaign.settings?.payment?.provider !== 'jaffa') return NextResponse.json({ error: 'התשלום אינו זמין בקמפיין הזה' }, { status: 404 })
  const guid = await getJaffaGuid(supabase, campaignId)
  if (!guid) return NextResponse.json({ error: 'דף התשלום עוד לא חובר' }, { status: 400 })

  const on = jaffaMethods(campaign.settings)
  const method = b.method === 'hok' || b.method === 'bit' || b.method === 'google_pay' ? b.method as 'hok' | 'bit' | 'google_pay' : 'one_time'
  if (method !== 'one_time' && !on[method]) return NextResponse.json({ error: 'אמצעי התשלום אינו זמין' }, { status: 400 })
  const months = method === 'hok' ? Math.max(2, Math.min(60, Math.round(Number(b.months)) || 12)) : 0
  const name = text(b.name), phone = text(b.phone, 30), email = text(b.email, 200)
  if (!name || !email) return NextResponse.json({ error: 'צריך למלא שם ואימייל' }, { status: 400 })

  const { data: row, error } = await supabase.from('jaffa_checkouts').insert({
    campaign_id: campaignId, amount, months, method, group_slug: text(b.groupSlug) || null,
    anonymous: !!b.anonymous, donor_name: name, donor_phone: phone || null, donor_email: email,
  }).select('id').single()
  if (error || !row) return NextResponse.json({ error: 'אירעה שגיאה, נסו שוב' }, { status: 500 })
  const id = (row as { id: string }).id

  const key = process.env.WEBHOOK_SECRET
  const [firstName, ...rest] = name.split(/\s+/)
  try {
    const page = await openJaffaPage(guid, {
      method, amount, months, firstName, lastName: rest.join(' '), email, phone,
      receiptName: b.anonymous ? undefined : name,
      product: `תרומה - ${campaign.title || ''}`.trim(), lang: b.lang === 'en' ? 'en' : 'he',
      successUrl: `${BASE}/${campaign.slug}/thanks`, errorUrl: `${BASE}/${campaign.slug}`,
      postUrl: `${BASE}/api/webhooks/jaffa?ref=${id}${key ? `&key=${encodeURIComponent(key)}` : ''}`,
    })
    const { error: e2 } = await supabase.from('jaffa_checkouts').update({ low_profile_code: page.code }).eq('id', id)
    // Without the code the payment could never be matched, so don't let the donor pay.
    if (e2) return NextResponse.json({ error: 'אירעה שגיאה, נסו שוב' }, { status: 500 })
    after(() => sweepJaffaCheckouts(supabase))
    return NextResponse.json({ url: page.url, lowProfileId: id })
  } catch (e) {
    console.error('JAFFA checkout:', e instanceof Error ? e.message : e)
    return NextResponse.json({ error: 'דף התשלום לא נפתח, נסו שוב בעוד רגע' }, { status: 502 })
  }
}
