// Send a WhatsApp message from the platform number, with an SMS fallback.
//
// Spacing between messages is done by GreenAPI itself (its send queue +
// delaySendMessagesMilliseconds, set from the super-admin page), so a burst of
// donations never fires at once. Every send is logged to `whatsapp_outbox`.
//
// The SMS fallback (Yemot, same text without emoji) goes out — at most once per
// message — when:
//   • the platform number isn't connected (blocked / logged out / suspended),
//   • the send call itself fails, or
//   • GreenAPI later reports the message as noAccount / failed (the recipient
//     has no WhatsApp, e.g. a kosher phone) — see handleWhatsAppStatus.
// When WhatsApp isn't configured at all nothing is sent (no surprise SMSes).

import type { SupabaseClient } from '@supabase/supabase-js'
import { sendWhatsAppMedia, whatsappEnabled, whatsappState, type WaResult } from './whatsapp'
import { sendYemotSms } from './sms/yemot'

export interface SendArgs {
  orgId: string
  to: string
  message: string
  mediaUrl?: string | null
  smsFallback?: boolean // default true
}

// SMS can't carry emoji reliably — drop them and tidy the leftover spacing.
export function smsText(message: string): string {
  return message
    .replace(/[\p{Extended_Pictographic}\u{1F3FB}-\u{1F3FF}️‍]/gu, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim()
}

async function sendSms(to: string, message: string): Promise<boolean> {
  const key = process.env.YEMOT_API_KEY
  if (!key) return false
  const r = await sendYemotSms(key, to, smsText(message)).catch(() => ({ success: false }))
  return !!r.success
}

/**
 * Claim the fallback for an outbox row (only one caller wins) and send the SMS.
 * Without a row id (logging failed) the SMS is sent directly.
 */
async function smsFallback(supabase: SupabaseClient, rowId: string | null, to: string, message: string): Promise<void> {
  if (rowId) {
    const { data } = await supabase
      .from('whatsapp_outbox').update({ sms_at: new Date().toISOString() })
      .eq('id', rowId).is('sms_at', null).select('id')
    if (!data?.length) return // already sent by someone else
  }
  const ok = await sendSms(to, message)
  if (!ok) console.error('whatsapp SMS fallback failed for', to)
}

/**
 * Send to a donor / group manager. Best-effort — never throws, so it can't
 * break a donation flow.
 */
export async function sendWhatsAppOrSms(supabase: SupabaseClient, a: SendArgs): Promise<void> {
  try {
    if (!whatsappEnabled()) return
    const state = await whatsappState()
    const r: WaResult = state === 'authorized'
      ? await sendWhatsAppMedia(a.to, a.message, a.mediaUrl).catch((e): WaResult => ({ success: false, error: String(e) }))
      : { success: false, error: `whatsapp ${state}` }

    let rowId: string | null = null
    try {
      const { data } = await supabase.from('whatsapp_outbox').insert({
        org_id: a.orgId, to_phone: a.to, message: a.message, media_url: a.mediaUrl ?? null,
        status: r.success ? 'sent' : 'failed', sent_at: r.success ? new Date().toISOString() : null,
        error: r.success ? null : (r.error ?? null), attempts: 1, wa_message_id: r.id ?? null,
        // No fallback wanted → pre-claim it, so a later noAccount webhook skips it too.
        sms_at: a.smsFallback === false ? new Date(0).toISOString() : null,
      }).select('id').single()
      rowId = (data as { id?: string } | null)?.id ?? null
    } catch { /* logging is best-effort */ }

    if (!r.success && a.smsFallback !== false) await smsFallback(supabase, rowId, a.to, a.message)
  } catch (e) {
    console.error('sendWhatsAppOrSms error:', e)
  }
}

// GreenAPI statuses meaning the message will never arrive.
const UNDELIVERABLE = new Set(['noAccount', 'failed'])

/**
 * Delivery-status webhook: when GreenAPI reports a message as undeliverable,
 * mark it failed and send the SMS fallback (once).
 */
export async function handleWhatsAppStatus(
  supabase: SupabaseClient,
  ev: { idMessage?: string; status?: string; description?: string },
): Promise<void> {
  if (!ev.idMessage || !ev.status || !UNDELIVERABLE.has(ev.status)) return
  const { data } = await supabase
    .from('whatsapp_outbox').select('id, to_phone, message')
    .eq('wa_message_id', ev.idMessage).maybeSingle()
  const row = data as { id: string; to_phone: string; message: string } | null
  if (!row) return
  await supabase.from('whatsapp_outbox')
    .update({ status: 'failed', error: ev.status + (ev.description ? `: ${ev.description}` : '') })
    .eq('id', row.id)
  await smsFallback(supabase, row.id, row.to_phone, row.message)
}
