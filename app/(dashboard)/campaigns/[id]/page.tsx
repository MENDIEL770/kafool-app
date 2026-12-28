import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { dailyTotals, timeAgo } from '@/lib/overview'
import { DonationRows, Kpi, nis, Progress } from '@/components/admin-ui'
import DailyChart from '@/components/DailyChart'
import AutoRefresh from '@/components/AutoRefresh'
import CampaignQuickActions from '@/components/CampaignQuickActions'

export default async function CampaignPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()

  const { data: campaign } = await supabase
    .from('campaigns')
    .select('*')
    .eq('id', id)
    .single()

  if (!campaign) notFound()

  const [{ data: donations }, { count: donationCount }, days] = await Promise.all([
    supabase
      .from('donations')
      .select('id, donor_name, amount, created_at, payment_status')
      .eq('campaign_id', id)
      .eq('payment_status', 'completed')
      .order('created_at', { ascending: false })
      .limit(20),
    supabase
      .from('donations')
      .select('*', { count: 'exact', head: true })
      .eq('campaign_id', id)
      .eq('payment_status', 'completed'),
    dailyTotals(supabase, { campaign_id: id }),
  ])

  const { data: groups } = await supabase
    .from('groups')
    .select('id, name, goal_amount, raised_amount')
    .eq('campaign_id', id)

  const raised = Number(campaign.raised_amount) || 0
  const goal = Number(campaign.goal_amount) || 0
  const pageType = (campaign.settings as { page_type?: string } | null)?.page_type
  const commerce = pageType === 'products' || pageType === 'kaparot'
  const today = days[days.length - 1]

  return (
    <div className="mx-auto max-w-6xl space-y-4 lg:space-y-5">
      <section className="kf-card p-5 space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
          <div>
            <div className="text-sm text-[#5A6180]">סה״כ גויס</div>
            <div className="text-[34px] font-extrabold leading-tight tracking-tight">{nis(raised)}</div>
          </div>
          {goal > 0 && (
            <div className="text-sm text-[#5A6180]">
              <b className="text-[#0E1430]">{Math.round((raised / goal) * 100)}%</b> מתוך יעד של {nis(goal)}
            </div>
          )}
        </div>
        {goal > 0 && <Progress raised={raised} goal={goal} />}
      </section>

      <AutoRefresh />
      <CampaignQuickActions id={id} slug={campaign.slug} title={campaign.title} commerce={commerce} />

      <div className={`grid gap-3 lg:gap-4 ${commerce ? 'grid-cols-2' : 'grid-cols-2 lg:grid-cols-3'}`}>
        <Kpi label="היום" value={nis(today.amount)} note={today.count === 1 ? 'תרומה אחת' : `${today.count} תרומות`} tone={today.count > 0 ? 'good' : 'muted'} className={commerce ? '' : 'max-lg:col-span-2'} />
        <Kpi label={commerce ? 'הזמנות' : 'תרומות'} value={(donationCount ?? 0).toLocaleString('he-IL')} note="לרשימה המלאה" href={`/campaigns/${id}/${commerce ? 'orders' : 'donors'}`} />
        {!commerce && <Kpi label="קבוצות" value={String(groups?.length || 0)} note="ניהול קבוצות" href={`/campaigns/${id}/groups`} />}
      </div>

      <DailyChart days={days} />

      <section className="kf-card px-5 pt-4 pb-2">
        <div className="flex items-center justify-between pb-2.5">
          <h2 className="text-[17px] font-bold">{commerce ? 'הזמנות אחרונות' : 'תרומות אחרונות'}</h2>
          <Link href={`/campaigns/${id}/${commerce ? 'orders' : 'donors'}`} className="tap-target text-sm font-semibold text-[#24397A] hover:underline">
            {commerce ? 'לכל ההזמנות' : 'לכל התורמים'}
          </Link>
        </div>
        {!donations?.length
          ? <p className="border-t border-[#ECEEF4] py-10 text-center text-sm text-[#5A6180]">{commerce ? 'עוד אין הזמנות' : 'עוד אין תרומות'}</p>
          : <DonationRows rows={donations.map(d => ({
              id: d.id, name: d.donor_name || 'תורם אנונימי', amount: d.amount || 0, when: timeAgo(d.created_at),
              detail: new Date(d.created_at).toLocaleString('he-IL', { timeZone: 'Asia/Jerusalem', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }),
            }))} />}
      </section>
    </div>
  )
}
