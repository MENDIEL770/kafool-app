import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import CampaignNav from './CampaignNav'
import { canManageCampaign } from '@/lib/campaign-access'

export default async function CampaignLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const supabase = await createClient()

  const { data: campaign } = await supabase
    .from('campaigns')
    .select('id, title, slug, status, org_id, settings')
    .eq('id', id)
    .single()

  // RLS lets anyone read an active campaign; managing it needs real ownership.
  if (!campaign || !(await canManageCampaign(supabase, id, campaign.org_id))) notFound()

  const pt = (campaign.settings as { page_type?: string })?.page_type
  const pageType = pt === 'products' ? 'products' : pt === 'kaparot' ? 'kaparot' : 'donation'

  return (
    <div className="-mx-4 -mb-4 -mt-4 lg:-mx-8 lg:-my-7">
      <CampaignNav campaign={campaign} pageType={pageType} />
      <div className="p-4 lg:px-8 lg:py-7">
        {children}
      </div>
    </div>
  )
}
