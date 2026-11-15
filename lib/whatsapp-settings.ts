import type { SupabaseClient } from '@supabase/supabase-js'

// Platform-wide WhatsApp switch, editable by the super-admin and stored in
// page_content (page='whatsapp_settings', key='feature_enabled'). When off, no
// WhatsApp (and no fallback SMS) is sent from the shared number.
export interface WhatsappSettings { featureEnabled: boolean }

export async function getWhatsappSettings(supabase: SupabaseClient): Promise<WhatsappSettings> {
  try {
    const { data } = await supabase.from('page_content').select('value').eq('page', 'whatsapp_settings').eq('key', 'feature_enabled').maybeSingle()
    return { featureEnabled: (data as { value?: string } | null)?.value !== 'false' } // absent/anything-but-false = on
  } catch {
    return { featureEnabled: true }
  }
}
