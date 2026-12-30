import { NextRequest, NextResponse } from 'next/server'
import { canManageCampaign } from '@/lib/campaign-access'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { recomputeCampaignRaised } from '@/lib/donations'

// Recompute a campaign's raised total (and its groups') from every donation row,
// server-side and paged — so a campaign past 1000 donations is never understated
// by a browser that only loaded part of the list. RLS scopes it to the caller's org.
export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: campaignId } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  // RLS lets any user read an active campaign — require real ownership.
  if (!(await canManageCampaign(supabase, campaignId))) return NextResponse.json({ error: 'אין הרשאה' }, { status: 403 })

  const { data: campaign } = await supabase
    .from('campaigns').select('id, slug').eq('id', campaignId).maybeSingle()
  if (!campaign) return NextResponse.json({ error: 'הקמפיין לא נמצא' }, { status: 404 })

  await recomputeCampaignRaised(supabase, campaignId)
  if (campaign.slug) revalidatePath(`/${campaign.slug}`)
  return NextResponse.json({ ok: true })
}
