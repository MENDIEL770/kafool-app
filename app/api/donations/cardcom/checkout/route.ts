import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { getOrgCardcom } from '@/lib/cardcom/org'
import { createLowProfile } from '@/lib/cardcom/client'
import { CARDCOM_METHODS, cardcomMethods, validChargeDate, type CardcomMethod } from '@/lib/cardcom/methods'
import { rateLimit, clientIp } from '@/lib/rate-limit'

export const runtime = 'nodejs'

const BASE = process.env.NEXT_PUBLIC_BASE_URL || 'https://www.kafool.com'

// Create a CardCom hosted payment page (LowProfile) for a ₪ donation/order and
// return its URL to load in an iframe. The webhook + verify endpoint (GetLpResult)
// are the source of truth for recording.
export async function POST(req: NextRequest) {
  if (!rateLimit(`cc-checkout:${clientIp(req)}`, 20, 60_000)) return NextResponse.json({ error: 'יותר מדי ניסיונות, נסו שוב בעוד דקה' }, { status: 429 })
  // Service client: visitors can't read the org's CardCom credentials.
  const supabase = await createServiceClient()
  const b = await req.json().catch(() => ({}))
  const campaignId = String(b.campaignId || '')
  const amount = Math.round(Number(b.amount) || 0)
  if (!campaignId || amount <= 0) return NextResponse.json({ error: 'bad request' }, { status: 400 })

  const { data: campaign } = await supabase
    .from('campaigns').select('org_id, slug, title').eq('id', campaignId).maybeSingle()
  if (!campaign) return NextResponse.json({ error: 'campaign not found' }, { status: 404 })

  const creds = await getOrgCardcom(supabase, (campaign as { org_id: string }).org_id)
  if (!creds) return NextResponse.json({ error: 'CardCom לא מוגדר לארגון' }, { status: 400 })

  const { data: org } = await supabase.from('organizations').select('cardcom_methods').eq('id', (campaign as { org_id: string }).org_id).maybeSingle()
  const methods = cardcomMethods((org as { cardcom_methods?: unknown } | null)?.cardcom_methods)
  const method = String(b.method || 'one_time')
  if (method !== 'one_time' && !(CARDCOM_METHODS.includes(method as CardcomMethod) && methods[method as CardcomMethod])) return NextResponse.json({ error: 'אמצעי התשלום אינו זמין' }, { status: 400 })

  const slug = (campaign as { slug: string }).slug
  const groupSlug = String(b.groupSlug || '').trim()
  // Standing order: this page charges month 1; the rest open after it completes.
  const months = method === 'hok' ? Math.max(2, Math.min(60, Math.round(Number(b.months)) || 12)) : 0
  const chargeDate = b.chargeDate ? String(b.chargeDate) : ''
  if (chargeDate && (!methods.future_date || (method !== 'one_time' && method !== 'hok') || !validChargeDate(chargeDate))) return NextResponse.json({ error: 'תאריך החיוב אינו תקין' }, { status: 400 })
  // ReturnValue is echoed back in the webhook + GetLpResult - carry campaign + group + months + anonymity.
  const returnValue = `${campaignId}|${groupSlug}|${months}|${b.anonymous ? 'anon' : ''}${chargeDate ? `|${chargeDate}|${amount}` : ''}`
  const key = process.env.WEBHOOK_SECRET
  const webHookUrl = `${BASE}/api/webhooks/cardcom${key ? `?key=${encodeURIComponent(key)}` : ''}`

  try {
    const r = await createLowProfile(creds, {
      operation: chargeDate ? 'CreateTokenOnly' : months ? 'ChargeAndCreateToken' : 'ChargeOnly',
      amount,
      authorizeOnly: !!chargeDate,
      // No receipt for a postponed charge: nothing was paid yet.
      receipt: methods.receipt && !chargeDate ? {
        description: `תרומה - ${(campaign as { title?: string }).title || ''}`.trim(),
        name: b.anonymous ? 'תורם אנונימי' : String(b.name || '').trim() || 'תורם',
        email: String(b.email || '').trim() || undefined, phone: String(b.phone || '').trim() || undefined,
      } : undefined,
      coinId: 1,
      language: b.lang === 'en' ? 'en' : 'he',
      productName: months ? `הוראת קבע ₪${amount} × ${months} חודשים` : (campaign as { title?: string }).title || 'תרומה',
      returnValue,
      successRedirectUrl: `${BASE}/${slug}/thanks`,
      failedRedirectUrl: `${BASE}/${slug}`,
      webHookUrl,
      name: String(b.name || '').trim() || undefined,
      email: String(b.email || '').trim() || undefined,
      phone: String(b.phone || '').trim() || undefined,
    })
    if (r.ResponseCode !== 0 || !r.Url) {
      return NextResponse.json({ error: r.Description || 'CardCom error' }, { status: 502 })
    }
    if (method === 'bit' && !r.UrlToBit) return NextResponse.json({ error: 'ביט אינו זמין כרגע, אפשר לבחור אמצעי תשלום אחר' }, { status: 502 })
    return NextResponse.json({ url: method === 'bit' ? r.UrlToBit : r.Url, lowProfileId: r.LowProfileId })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'error' }, { status: 500 })
  }
}
