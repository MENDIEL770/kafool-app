import { createServiceClient } from '@/lib/supabase/server'
import { getContext } from '@/lib/tenancy'
import type { SupabaseClient } from '@supabase/supabase-js'

// Real ownership check for the campaign-management screens.
//
// Do NOT use "the user's client can read the campaign" as a permission check:
// RLS (campaigns_public_read) lets everyone read every ACTIVE campaign, because
// the public donation page needs it. So that read succeeds for a manager of a
// different org too. Here the campaign must belong to the user's own org - or
// the user is a super admin.
export async function canManageCampaign(supabase: SupabaseClient, campaignId: string, knownOrgId?: string | null): Promise<boolean> {
  const ctx = await getContext(supabase)
  if (ctx.isSuperAdmin) return true
  if (!ctx.ownOrgId) return false
  if (knownOrgId !== undefined) return knownOrgId === ctx.ownOrgId
  const admin = await createServiceClient()
  const { data } = await admin.from('campaigns').select('org_id').eq('id', campaignId).maybeSingle()
  return !!data && data.org_id === ctx.ownOrgId
}
