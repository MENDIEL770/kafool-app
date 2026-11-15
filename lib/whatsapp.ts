// Provider-agnostic WhatsApp sender — ONE platform number for every org.
//
// All donor / group-manager messages go out from Kafool's own number, set once
// in the platform env (orgs no longer connect their own number):
//   • green / ultramsg — QR providers: a number connected by scanning a QR,
//     sends FREE TEXT. GreenAPI is the one in use.
//   • meta — the official WhatsApp Business Cloud API: business-initiated
//     messages must use a pre-approved TEMPLATE.
//
// The active provider is chosen by WHATSAPP_PROVIDER, or auto-detected from
// whichever credentials are present. Everything is a no-op (returns success:
// false) until one is configured, so the app keeps working meanwhile.

const GRAPH_VERSION = 'v21.0'

export type WaProvider = 'green' | 'ultramsg' | 'meta'
// `id` = the provider's message id (GreenAPI idMessage), used to match a later
// delivery-status webhook back to the message.
export interface WaResult { success: boolean; error?: string; id?: string }

type Resolved =
  | { provider: 'green'; id: string; token: string; host: string }
  | { provider: 'ultramsg'; instance: string; token: string }
  | { provider: 'meta'; token: string; phoneId: string }

/** The platform number, for display (e.g. "055-334-4882"). */
export function whatsappSenderNumber(): string {
  return process.env.WHATSAPP_SENDER_NUMBER || '055-334-4882'
}

/** Israeli/local number → WhatsApp E.164 digits (no +). 0501234567 → 972501234567. */
export function toWaNumber(phone: string): string {
  const d = (phone || '').replace(/\D/g, '')
  if (d.startsWith('972')) return d
  if (d.startsWith('0')) return '972' + d.slice(1)
  return d
}

// Resolve the platform provider + credentials from env. Only returns a provider
// whose required credentials are present.
function resolve(): Resolved | null {
  const explicit = (process.env.WHATSAPP_PROVIDER || '').toLowerCase()
  if ((explicit === 'green' || !explicit) && process.env.GREENAPI_ID_INSTANCE && process.env.GREENAPI_API_TOKEN)
    return { provider: 'green', id: process.env.GREENAPI_ID_INSTANCE, token: process.env.GREENAPI_API_TOKEN, host: (process.env.GREENAPI_HOST || 'https://api.green-api.com').replace(/\/$/, '') }
  if ((explicit === 'ultramsg' || !explicit) && process.env.ULTRAMSG_INSTANCE && process.env.ULTRAMSG_TOKEN)
    return { provider: 'ultramsg', instance: process.env.ULTRAMSG_INSTANCE, token: process.env.ULTRAMSG_TOKEN }
  if ((explicit === 'meta' || !explicit) && process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID)
    return { provider: 'meta', token: process.env.WHATSAPP_TOKEN, phoneId: process.env.WHATSAPP_PHONE_NUMBER_ID }
  return null
}

/** The active platform provider, or null. */
export function whatsappProvider(): WaProvider | null {
  return resolve()?.provider ?? null
}

export function whatsappEnabled(): boolean {
  return resolve() !== null
}

/** The GreenAPI instance id of the platform number (to validate webhooks). */
export function greenInstanceId(): string | null {
  const r = resolve()
  return r?.provider === 'green' ? r.id : null
}

// Connection state, cached briefly so a burst of donations doesn't add a state
// call per message. GreenAPI: authorized | notAuthorized | blocked | starting |
// suspended | sleepMode | yellowCard. Other providers are assumed authorized.
let stateCache: { at: number; state: string } | null = null
const STATE_TTL_MS = 30_000

export async function whatsappState(fresh = false): Promise<string> {
  const r = resolve()
  if (!r) return 'not-configured'
  if (r.provider !== 'green') return 'authorized'
  if (!fresh && stateCache && Date.now() - stateCache.at < STATE_TTL_MS) return stateCache.state
  let state = 'unknown'
  try {
    const res = await fetch(`${r.host}/waInstance${r.id}/getStateInstance/${r.token}`, { signal: AbortSignal.timeout(8000) })
    const d = await res.json().catch(() => null) as { stateInstance?: string } | null
    state = d?.stateInstance || 'unknown'
  } catch { /* network error → unknown */ }
  stateCache = { at: Date.now(), state }
  return state
}

/**
 * Configure the platform GreenAPI instance: space messages out by `delayMs`,
 * report delivery statuses (noAccount / failed) to our webhook, and ignore
 * everything incoming. GreenAPI reboots the instance on settings change (up to
 * ~5 min in "starting").
 */
export async function greenSetup(webhookUrl: string, webhookToken: string, delayMs: number): Promise<WaResult> {
  const r = resolve()
  if (r?.provider !== 'green') return { success: false, error: 'GreenAPI not configured' }
  try {
    const res = await fetch(`${r.host}/waInstance${r.id}/setSettings/${r.token}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        webhookUrl,
        webhookUrlToken: webhookToken,
        delaySendMessagesMilliseconds: delayMs,
        outgoingWebhook: 'yes',            // delivery statuses (needed for the SMS fallback)
        incomingWebhook: 'no',
        outgoingMessageWebhook: 'no',
        outgoingAPIMessageWebhook: 'no',
        stateWebhook: 'no',
        pollMessageWebhook: 'no',
        incomingCallWebhook: 'no',
        markIncomingMessagesReaded: 'no',
        keepOnlineStatus: 'no',
      }),
    })
    if (!res.ok) return { success: false, error: `HTTP ${res.status}: ${await res.text().catch(() => '')}` }
    stateCache = null
    return { success: true }
  } catch (e) {
    return { success: false, error: String(e) }
  }
}

async function greenSend(r: Extract<Resolved, { provider: 'green' }>, method: string, body: object): Promise<WaResult> {
  const res = await fetch(`${r.host}/waInstance${r.id}/${method}/${r.token}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!res.ok) return { success: false, error: `HTTP ${res.status}: ${await res.text().catch(() => '')}` }
  const d = await res.json().catch(() => null) as { idMessage?: string } | null
  return { success: true, id: d?.idMessage }
}

/**
 * Send a free-text WhatsApp message from the platform number. Works with the QR
 * providers (green / ultramsg). The official Meta API can't send arbitrary free
 * text outside a 24h window, so on `meta` this returns an error — use
 * sendWhatsAppTemplate there instead.
 */
export async function sendWhatsAppText(to: string, message: string): Promise<WaResult> {
  const r = resolve()
  if (!r) return { success: false, error: 'not configured' }
  const wa = toWaNumber(to)
  if (wa.length < 11) return { success: false, error: 'invalid phone' }

  try {
    if (r.provider === 'green') return await greenSend(r, 'sendMessage', { chatId: `${wa}@c.us`, message })

    if (r.provider === 'ultramsg') {
      const res = await fetch(`https://api.ultramsg.com/${r.instance}/messages/chat`, {
        method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ token: r.token, to: wa, body: message }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || (data as { error?: string }).error) return { success: false, error: (data as { error?: string }).error || `HTTP ${res.status}` }
      return { success: true }
    }

    // meta: no free-text outside a service window
    return { success: false, error: 'meta provider is template-only — use sendWhatsAppTemplate' }
  } catch (e) {
    console.error('sendWhatsAppText error:', e)
    return { success: false, error: String(e) }
  }
}

/**
 * Send a media file (image/PDF by public URL) with an optional caption. Falls
 * back to a plain text send when no media URL is given, or when the provider
 * can't do media. QR providers only.
 */
export async function sendWhatsAppMedia(to: string, caption: string, mediaUrl: string | null | undefined): Promise<WaResult> {
  if (!mediaUrl) return sendWhatsAppText(to, caption)
  const r = resolve()
  if (!r) return { success: false, error: 'not configured' }
  const wa = toWaNumber(to)
  if (wa.length < 11) return { success: false, error: 'invalid phone' }
  const fileName = (() => { try { return decodeURIComponent(new URL(mediaUrl).pathname.split('/').pop() || 'file') } catch { return 'file' } })()

  try {
    if (r.provider === 'green') return await greenSend(r, 'sendFileByUrl', { chatId: `${wa}@c.us`, urlFile: mediaUrl, fileName, caption })
    if (r.provider === 'ultramsg') {
      const res = await fetch(`https://api.ultramsg.com/${r.instance}/messages/image`, {
        method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ token: r.token, to: wa, image: mediaUrl, caption }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || (data as { error?: string }).error) return { success: false, error: (data as { error?: string }).error || `HTTP ${res.status}` }
      return { success: true }
    }
    return sendWhatsAppText(to, caption)
  } catch (e) {
    console.error('sendWhatsAppMedia error:', e)
    return { success: false, error: String(e) }
  }
}

/**
 * Send an approved WhatsApp TEMPLATE via the official Meta Cloud API.
 * `bodyParams` fill the template body's {{1}}, {{2}}… in order.
 */
export async function sendWhatsAppTemplate(
  to: string,
  templateName: string,
  bodyParams: string[] = [],
  languageCode = 'he',
): Promise<WaResult> {
  const token = process.env.WHATSAPP_TOKEN
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID
  if (!token || !phoneId) return { success: false, error: 'not configured' }
  const wa = toWaNumber(to)
  if (wa.length < 11) return { success: false, error: 'invalid phone' }

  const payload = {
    messaging_product: 'whatsapp',
    to: wa,
    type: 'template',
    template: {
      name: templateName,
      language: { code: languageCode },
      ...(bodyParams.length
        ? { components: [{ type: 'body', parameters: bodyParams.map(t => ({ type: 'text', text: String(t) })) }] }
        : {}),
    },
  }

  try {
    const res = await fetch(`https://graph.facebook.com/${GRAPH_VERSION}/${phoneId}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    if (!res.ok) {
      console.error('WhatsApp send error:', res.status, await res.text().catch(() => ''))
      return { success: false, error: `HTTP ${res.status}` }
    }
    return { success: true }
  } catch (e) {
    console.error('sendWhatsAppTemplate error:', e)
    return { success: false, error: String(e) }
  }
}
