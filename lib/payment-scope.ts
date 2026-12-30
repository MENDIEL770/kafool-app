import { createClient, createServiceClient } from '@/lib/supabase/server'
import { getContext } from '@/lib/tenancy'

/**
 * Which organization a payment-connection request is about. From a campaign screen it is
 * the campaign's own org: a super admin may have a different org selected, and must never
 * save one org's credentials into another. Only admins may change where money goes.
 */
export async function paymentScope(campaignId?: string | null) {
  const ctx = await getContext(await createClient())
  const admin = await createServiceClient()
  let orgId = ctx.orgId
  if (campaignId) {
    const { data } = await admin.from('campaigns').select('org_id').eq('id', campaignId).maybeSingle()
    const owner = (data as { org_id: string } | null)?.org_id ?? null
    orgId = owner && (ctx.isSuperAdmin || owner === ctx.orgId) ? owner : null
  }
  if (!orgId) return null
  return { orgId, admin, canWrite: ctx.role === 'admin' || ctx.role === 'super_admin' }
}
