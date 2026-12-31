import type { SupabaseClient } from '@supabase/supabase-js'
import { sendThankYouEmail, renderKaparotHtml, sendHtmlEmail } from './email'
import { sendYemotSms } from './sms/yemot'
import { sendWhatsAppTemplate, whatsappEnabled } from './whatsapp'
import { sendWhatsAppOrSms } from './whatsapp-outbox'
import { messageFor, failureReason, amountText, renderWa, buildDonationMessages, type WaMessages } from './whatsapp-messages'
import { getWhatsappSettings } from './whatsapp-settings'
import { syncDonationToKafoolPlus } from './kafool-plus'

// A campaign's raised_amount is always defined as the sum of its COMPLETED
// donations - never an incremental add/subtract. This keeps the total drift-free
// and lets the thanks page and the webhook race without double-counting: whoever
// runs last recomputes the same correct total. (Same definition the donors page
// "תקן סכום" button uses.)

type DonationRow = { amount: number | null; payment_status: string | null; group_id: string | null }

function sumCompleted(rows: DonationRow[]): number {
  return rows
    .filter(d => d.payment_status === 'completed')
    .reduce((s, d) => s + (Number(d.amount) || 0), 0)
}

// Last 9 digits - so "050-353-5770", "0535035770" and "+972535035770" all match.
function normPhone(p: string | null | undefined): string {
  return (p || '').replace(/\D/g, '').slice(-9)
}

/**
 * Re-attach the custom-form values a donor filled before payment (stored in
 * donation_intents) to the donation the callback just recorded, and send the
 * thank-you email (per-form override from the intent, else the campaign default).
 * Matches on campaign + phone + amount within a recent window. No-op if the
 * table/columns aren't present yet.
 */
export async function attachCustomData(
  supabase: SupabaseClient,
  args: { donationId: string; campaignId: string; phone: string | null; amount: number; donorEmail?: string | null },
): Promise<void> {
  let intentTemplate: { subject?: string; body?: string; image?: string } | null = null
  let matchedCd: Record<string, unknown> | null = null   // the matched intent's custom_data (for kaparot names)
  try {
    const sinceIso = new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString() // last 6h
    const { data: intents } = await supabase
      .from('donation_intents')
      .select('id, phone, amount, custom_data, email_template')
      .eq('campaign_id', args.campaignId)
      .gte('created_at', sinceIso)
      .order('created_at', { ascending: false })
      .limit(50)

    const wantPhone = normPhone(args.phone)
    const strongMatch = (intents || []).find(i => {
      const phoneOk = wantPhone && normPhone(i.phone as string) === wantPhone
      const amountOk = Math.round(Number(i.amount) || 0) === Math.round(args.amount)
      return phoneOk && amountOk
    })
    const match = strongMatch || (intents || []).find(i => Math.round(Number(i.amount) || 0) === Math.round(args.amount))

    if (match) {
      matchedCd = (match.custom_data as Record<string, unknown>) || null
      if (match.custom_data) {
        // Drop reserved internal keys (__name / __method / __notified) - they're
        // for the abandoned-donation flow, not part of the donor's real data.
        const clean = Object.fromEntries(
          Object.entries(match.custom_data as Record<string, unknown>).filter(([k]) => !k.startsWith('__'))
        )
        // Persist the donor's chosen method (credit / Bit / bank / הו"ק) so the
        // orders view can show how the donation came in. Never overwrite one that
        // was already set (e.g. a manual order).
        const rawMethod = String((match.custom_data as Record<string, unknown>).__method || '')
        if (rawMethod && !clean.payment_method) clean.payment_method = rawMethod
        // What the payment itself recorded (anonymous, original currency) wins over the form.
        const { data: don } = await supabase.from('donations').select('custom_data').eq('id', args.donationId).maybeSingle()
        const own = (don as { custom_data?: Record<string, unknown> | null } | null)?.custom_data || {}
        await supabase.from('donations').update({ custom_data: { ...clean, ...own } }).eq('id', args.donationId)
      }
      // Only trust the intent's email template on a STRONG (phone+amount) match.
      // An amount-only match could be a different donor's planted intent, so we
      // fall back to the campaign's server-side template resolution instead.
      intentTemplate = strongMatch ? ((match.email_template as typeof intentTemplate) || null) : null
      await supabase.from('donation_intents').delete().eq('id', match.id)
    }
  } catch (e) {
    console.error('attachCustomData error:', e)
  }

  // Thank-you notifications after a confirmed donation.
  try {
    const { data: c } = await supabase.from('campaigns').select('slug, settings, title, org_id').eq('id', args.campaignId).single()
    const campaignTitle = c?.title || ''
    // WhatsApp sending is launched - all campaigns by default. Set
    // WHATSAPP_ENABLED_SLUGS (comma-separated slugs) only to RESTRICT it.
    const waSlugs = (process.env.WHATSAPP_ENABLED_SLUGS || '*').split(',').map(s => s.trim()).filter(Boolean)
    const waAllowed = waSlugs.includes('*') || waSlugs.includes((c as { slug?: string })?.slug || '')
    const cSettings = (c?.settings as { page_type?: string; manager_phone?: string; order_contact_phone?: string; kaparot?: { chabad_logo_url?: string; email?: { subject?: string; body?: string; image_url?: string } } } | null) || {}
    const isKaparot = cSettings.page_type === 'kaparot'
    const isProducts = cSettings.page_type === 'products'

    // WhatsApp thank-you via the official Meta template (only when a template is
    // configured - i.e. the Meta provider path).
    const waTemplate = process.env.WHATSAPP_THANKS_TEMPLATE
    if (waTemplate && args.phone) {
      await sendWhatsAppTemplate(args.phone, waTemplate, [campaignTitle, `₪${Math.round(args.amount)}`])
    }

    // WhatsApp free-text notifications from Kafool's shared number - a thank-you
    // to the donor and a heads-up to the group's manager (SMS fallback inside
    // sendWhatsAppOrSms). On for every org while the super-admin switch is on.
    if (waAllowed && c?.org_id && whatsappEnabled() && (await getWhatsappSettings(supabase)).featureEnabled) {
      let waMessages: WaMessages | undefined
      try {
        const { data: orgWa } = await supabase.from('organizations').select('whatsapp_config').eq('id', c.org_id).maybeSingle()
        waMessages = (orgWa as { whatsapp_config?: { messages?: WaMessages } } | null)?.whatsapp_config?.messages
      } catch { /* column not migrated yet → presets */ }
      const base = process.env.NEXT_PUBLIC_BASE_URL || 'https://www.kafool.com'
      const slug = (c as { slug?: string })?.slug || ''
      const { data: don } = await supabase
        .from('donations').select('donor_name, donor_phone, group_id, amount, payment_type, monthly_amount, installments, custom_data').eq('id', args.donationId).maybeSingle()
      const d = don as { donor_name?: string; donor_phone?: string | null; group_id?: string | null; amount?: number; payment_type?: string; monthly_amount?: number | null; installments?: number | null; custom_data?: Record<string, unknown> | null } | null
      const anonymous = String(d?.custom_data?.anonymous ?? '') === 'true'
      let link = `${base}/${slug}`

      const groupId = d?.group_id
      type Grp = { name?: string; slug?: string; manager_name?: string | null; manager_phone?: string; goal_amount?: number | null }
      let grp: Grp | null = null
      let group: { name: string; managerName: string | null; raised: number; goal: number } | null = null
      if (groupId) {
        const { data } = await supabase.from('groups').select('name, slug, manager_name, manager_phone, goal_amount').eq('id', groupId).maybeSingle()
        grp = data as Grp | null
        // Donations through an ambassador: share the ambassador's page, so the
        // friends' donations count toward the same ambassador.
        if (grp?.slug) link = `${base}/${slug}/${grp.slug}`
        const { data: gd } = await supabase.from('donations').select('amount').eq('group_id', groupId).eq('payment_status', 'completed')
        const raised = Math.round(((gd as { amount: number | null }[] | null) || []).reduce((s, x) => s + (Number(x.amount) || 0), 0))
        group = { name: grp?.name || '', managerName: grp?.manager_name || null, raised, goal: Math.round(Number(grp?.goal_amount) || 0) }
      }

      const msgs = buildDonationMessages(waMessages, {
        donorName: d?.donor_name || '', donorPhone: d?.donor_phone || args.phone, anonymous, campaignTitle, link, group,
        amount: amountText({ total: Number(d?.amount) || args.amount, paymentType: d?.payment_type, monthly: d?.monthly_amount, installments: d?.installments }),
      })
      // Donor thank-you (chosen template + optional media). Skipped when a Meta
      // template is configured, to avoid a duplicate message.
      if (args.phone && !waTemplate) {
        await sendWhatsAppOrSms(supabase, { orgId: c.org_id, to: args.phone, message: msgs.donor.text, mediaUrl: msgs.donor.media_url })
        // A second, self-contained message the donor can forward to friends.
        // WhatsApp only - an SMS copy of it wouldn't be forwarded.
        await sendWhatsAppOrSms(supabase, { orgId: c.org_id, to: args.phone, message: msgs.share.text, mediaUrl: msgs.share.media_url, smsFallback: false })
      }
      // Ambassador (group manager) heads-up, with the group's progress toward its goal.
      if (grp?.manager_phone && msgs.ambassador) {
        await sendWhatsAppOrSms(supabase, { orgId: c.org_id, to: grp.manager_phone, message: msgs.ambassador.text, mediaUrl: msgs.ambassador.media_url })
      }
    }

    // Product order confirmation SMS to the buyer (org name + contact number).
    if (isProducts && args.phone && process.env.YEMOT_API_KEY) {
      const { data: org } = c?.org_id
        ? await supabase.from('organizations').select('name').eq('id', c.org_id).single()
        : { data: null }
      const orgName = (org as { name?: string })?.name || campaignTitle
      const contact = (cSettings.order_contact_phone || cSettings.manager_phone || '').trim()
      const msg = `ההזמנה שלך מ${orgName} הושלמה בהצלחה.` + (contact ? `\nלפרטים ויצירת קשר: ${contact}` : '')
      await sendYemotSms(process.env.YEMOT_API_KEY, args.phone, msg).catch(() => {})
    }

    // Kaparot confirmation email - lists the redeemed souls + a Chabad-house block.
    if (isKaparot && args.donorEmail) {
      const { data: org } = c?.org_id
        ? await supabase.from('organizations').select('name, logo_url').eq('id', c.org_id).single()
        : { data: null }
      const namesStr = String(matchedCd?.['שמות הנפשות'] || '')
      const names = namesStr ? namesStr.split(' · ') : []
      const souls = Number(matchedCd?.['מספר נפשות']) || names.length || 1
      const kEmail = cSettings.kaparot?.email || {}
      const html = renderKaparotHtml({
        orgName: (org as { name?: string })?.name || campaignTitle,
        logoUrl: cSettings.kaparot?.chabad_logo_url || (org as { logo_url?: string })?.logo_url || null,
        souls, names, amount: args.amount,
        customBody: kEmail.body || null, imageUrl: kEmail.image_url || null,
      })
      await sendHtmlEmail(args.donorEmail, kEmail.subject?.trim() || `אישור פדיון כפרות - ${(org as { name?: string })?.name || campaignTitle}`, html)
    }
    // Thank-you email. Send when: the intent carried a content override (per-form /
    // per-button content) → use it; else this button opted-in via its checkbox → use
    // its content, or the default content; else the master default email is enabled.
    else if (args.donorEmail) {
      type Tpl = { enabled?: boolean; subject?: string; body?: string; image?: string }
      const s = (c?.settings as { thank_you_email?: Tpl; button_emails?: Record<string, Tpl> } | null) || {}
      const def = s.thank_you_email || {}
      const hasContent = (t?: Tpl) => !!(t && (t.subject || t.body || t.image))
      let tpl: Tpl | null = intentTemplate
      if (!tpl) {
        const btnE = s.button_emails?.[String(Math.round(args.amount))]
        if (btnE?.enabled === true) tpl = hasContent(btnE) ? btnE : (hasContent(def) ? def : {})
        else if (def.enabled) tpl = def
      }
      if (tpl) await sendThankYouEmail(args.donorEmail, tpl, campaignTitle)
    }
  } catch (e) {
    console.error('thank-you email error:', e)
  }

  // Outgoing sync to Kafool+ (only for campaigns flagged for sync; no-op until
  // KAFOOL_WEBHOOK_SECRET is set). Best-effort - never blocks the callback.
  await syncDonationToKafoolPlus(supabase, {
    donationId: args.donationId,
    campaignId: args.campaignId,
    phone: args.phone,
  })
}

/**
 * Send the donor a "donation failed" WhatsApp (chosen template + optional media),
 * with the reason and a retry link. Gated like the success path: slug
 * allow-list, a configured platform number, and the super-admin switch on.
 * Best-effort / no-op.
 */
export async function notifyDonationFailedWhatsApp(
  supabase: SupabaseClient,
  args: { campaignId: string; phone: string | null; donorName?: string | null; amount: number; reason?: string | null },
): Promise<void> {
  if (!args.phone) return
  try {
    const { data: c } = await supabase.from('campaigns').select('slug, title, org_id').eq('id', args.campaignId).single()
    if (!c) return
    const waSlugs = (process.env.WHATSAPP_ENABLED_SLUGS || '*').split(',').map(s => s.trim()).filter(Boolean)
    if (!(waSlugs.includes('*') || waSlugs.includes((c as { slug?: string }).slug || ''))) return
    if (!c.org_id || !whatsappEnabled() || !(await getWhatsappSettings(supabase)).featureEnabled) return
    // The failure page can be reloaded - one notice per phone per 15 minutes.
    const since = new Date(Date.now() - 15 * 60_000).toISOString()
    const { count } = await supabase.from('whatsapp_outbox').select('id', { count: 'exact', head: true })
      .eq('org_id', c.org_id).eq('to_phone', args.phone).gte('created_at', since)
    if ((count ?? 0) > 0) return
    let messages: WaMessages | undefined
    try {
      const { data: orgWa } = await supabase.from('organizations').select('whatsapp_config').eq('id', c.org_id).maybeSingle()
      messages = (orgWa as { whatsapp_config?: { messages?: WaMessages } } | null)?.whatsapp_config?.messages
    } catch { /* not migrated → presets */ }
    const base = process.env.NEXT_PUBLIC_BASE_URL || 'https://www.kafool.com'
    const vars = {
      donor_name: args.donorName || 'תורם', amount: amountText({ total: args.amount }), campaign_title: c.title || '',
      link: `${base}/${(c as { slug?: string }).slug || ''}`, reason: failureReason(args.reason),
    }
    const m = messageFor(messages, 'donation_failed')
    await sendWhatsAppOrSms(supabase, { orgId: c.org_id, to: args.phone, message: renderWa(m.text, vars), mediaUrl: m.media_url })
  } catch (e) { console.error('notifyDonationFailedWhatsApp error:', e) }
}

/** Recompute campaign.raised_amount (and every affected group) from donations. */
export async function recomputeCampaignRaised(
  supabase: SupabaseClient,
  campaignId: string,
): Promise<void> {
  // Page through every row: PostgREST returns at most 1000 per request, so a
  // single select would understate a campaign past 1000 donations. On any read
  // error, bail out instead of writing a too-low (or zero) total.
  const rows: DonationRow[] = []
  const PAGE = 1000
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from('donations')
      .select('amount, payment_status, group_id')
      .eq('campaign_id', campaignId)
      .order('id', { ascending: true })
      .range(from, from + PAGE - 1)
    if (error) {
      console.error('recomputeCampaignRaised: read failed, totals left unchanged', error)
      return
    }
    rows.push(...((data ?? []) as DonationRow[]))
    if (!data || data.length < PAGE) break
  }

  await supabase
    .from('campaigns')
    .update({ raised_amount: sumCompleted(rows) })
    .eq('id', campaignId)

  // refresh each group's total too
  const groupIds = Array.from(new Set(rows.map(r => r.group_id).filter(Boolean))) as string[]
  await Promise.all(
    groupIds.map(gid =>
      supabase
        .from('groups')
        .update({ raised_amount: sumCompleted(rows.filter(r => r.group_id === gid)) })
        .eq('id', gid)
    )
  )
}
