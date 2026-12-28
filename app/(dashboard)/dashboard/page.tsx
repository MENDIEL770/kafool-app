import { createClient, createServiceClient } from '@/lib/supabase/server'
import { getContext } from '@/lib/tenancy'
import { dailyTotals, openCarts, timeAgo } from '@/lib/overview'
import { Arrow, DonationRows, Kpi, nis, Progress, StatusChip } from '@/components/admin-ui'
import DailyChart from '@/components/DailyChart'
import Link from 'next/link'
import AutoRefresh from '@/components/AutoRefresh'
import CampaignQuickActions from '@/components/CampaignQuickActions'

const DAY = 86_400_000
const STATUS_ORDER: Record<string, number> = { active: 0, draft: 1, ended: 2 }

function campaignLine(c: { status: string; raised_amount: number | null; goal_amount: number | null; settings: unknown }, now: number) {
  if (c.status === 'draft') return 'עוד לא פורסם'
  const base = c.goal_amount ? `${nis(c.raised_amount)} מתוך ${nis(c.goal_amount)}` : nis(c.raised_amount)
  const end = (c.settings as { countdown_end?: string } | null)?.countdown_end
  const left = end ? new Date(end).getTime() - now : 0
  if (c.status !== 'active' || !(left > 0)) return base
  const days = Math.ceil(left / DAY)
  return `${base} · ${days === 1 ? 'יום אחרון' : `נותרו ${days} ימים`}`
}

export default async function DashboardPage() {
  const supabase = await createClient()
  const { orgId, isSuperAdmin } = await getContext(supabase)
  if (!orgId) return null   // the layout redirects

  const [{ data: { user } }, { data: campaignRows }, { data: recent }, { count: donationCount }, days] = await Promise.all([
    supabase.auth.getUser(),
    supabase
      .from('campaigns')
      .select('id, title, slug, status, raised_amount, goal_amount, settings')
      .eq('org_id', orgId)
      .is('archived_at', null)
      .order('created_at', { ascending: false }),
    supabase
      .from('donations')
      .select('id, donor_name, amount, created_at, campaigns(title)')
      .eq('org_id', orgId)
      .eq('payment_status', 'completed')
      .order('created_at', { ascending: false })
      .limit(8),
    supabase
      .from('donations')
      .select('*', { count: 'exact', head: true })
      .eq('org_id', orgId)
      .eq('payment_status', 'completed'),
    dailyTotals(supabase, { org_id: orgId }),
  ])

  const campaigns = [...(campaignRows ?? [])].sort((a, b) => (STATUS_ORDER[a.status] ?? 3) - (STATUS_ORDER[b.status] ?? 3))
  const [{ data: profile }, carts] = await Promise.all([
    supabase.from('profiles').select('full_name').eq('id', user!.id).single(),
    openCarts(await createServiceClient(), campaigns.map(c => c.id)),
  ])

  // eslint-disable-next-line react-hooks/purity -- server component, rendered once per request
  const now = Date.now()
  const totalRaised = campaigns.reduce((sum, c) => sum + (Number(c.raised_amount) || 0), 0)
  const today = days[days.length - 1]
  const week = days.slice(-7).reduce((s, d) => ({ amount: s.amount + d.amount, count: s.count + d.count }), { amount: 0, count: 0 })
  const cartTotal = [...carts.values()].reduce((a, b) => a + b, 0)
  const cartCampaign = [...carts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0]
  const live = campaigns.find(c => c.status === 'active')

  const hour = Number(new Date(now).toLocaleString('en-GB', { timeZone: 'Asia/Jerusalem', hour: '2-digit', hour12: false }))
  const greeting = hour < 5 ? 'לילה טוב' : hour < 12 ? 'בוקר טוב' : hour < 17 ? 'צהריים טובים' : 'ערב טוב'
  const firstName = profile?.full_name?.split(' ')[0]

  return (
    <div className="mx-auto max-w-6xl space-y-4 lg:space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[28px] font-extrabold leading-tight max-lg:sr-only">סקירה</h1>
          <p className="text-sm text-[#5A6180] max-lg:text-[22px] max-lg:font-extrabold max-lg:text-[#0E1430]">{greeting}{firstName ? `, ${firstName}` : ''}</p>
        </div>
        <div className="hidden lg:flex gap-2.5">
          <Link href={isSuperAdmin ? '/campaigns/new' : '/reports'} className="kf-btn-soft">{isSuperAdmin ? 'קמפיין חדש' : 'דוחות'}</Link>
          {live
            ? <a href={`/${live.slug}`} target="_blank" rel="noopener noreferrer" className="kf-btn">לדף הקמפיין<Arrow /></a>
            : <Link href="/campaigns" className="kf-btn">לקמפיינים<Arrow /></Link>}
        </div>
      </header>

      {/* Phone: one summary card instead of four boxes */}
      <section className="lg:hidden rounded-[22px] bg-[#14204A] p-5 text-white">
        <div className="text-sm text-[#C9D1EC]">סה״כ גויס</div>
        <div className="text-[40px] font-extrabold leading-tight tracking-tight">{nis(totalRaised)}</div>
        <div className="text-sm text-[#C9D1EC]">{week.amount > 0 ? <><b className="text-[#8FE3B4]">{nis(week.amount)}</b> ב־7 הימים האחרונים</> : 'אין גיוס השבוע'}</div>
        <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-white/15 pt-4 text-[13px] text-[#C9D1EC]">
          <div><dt>היום</dt><dd className="text-lg font-bold text-white">{nis(today.amount)}</dd></div>
          <div><dt>תרומות</dt><dd className="text-lg font-bold text-white">{(donationCount ?? 0).toLocaleString('he-IL')}</dd></div>
          <div><dt>לא הושלמו</dt><dd className="text-lg font-bold text-white">{cartTotal}</dd></div>
        </dl>
      </section>
      <AutoRefresh />
      {live && <CampaignQuickActions id={live.id} slug={live.slug} title={live.title} commerce={['products', 'kaparot'].includes((live.settings as { page_type?: string } | null)?.page_type ?? '')} />}

      <div className="hidden lg:grid grid-cols-4 gap-4">
        <Kpi label="סה״כ גויס" value={nis(totalRaised)} note={week.amount > 0 ? `${nis(week.amount)} ב־7 ימים` : 'אין גיוס השבוע'} tone={week.amount > 0 ? 'good' : 'muted'} />
        <Kpi label="גויס היום" value={nis(today.amount)} note={today.count === 1 ? 'תרומה אחת' : `${today.count} תרומות`} tone={today.count > 0 ? 'good' : 'muted'} />
        <Kpi label="תרומות" value={(donationCount ?? 0).toLocaleString('he-IL')} note={`${week.count} ב־7 ימים`} tone={week.count > 0 ? 'good' : 'muted'} />
        <Kpi
          label="תרומות שלא הושלמו"
          value={String(cartTotal)}
          note={cartTotal > 0 ? 'ב־7 ימים · לטיפול' : 'ב־7 ימים'}
          tone={cartTotal > 0 ? 'alert' : 'muted'}
          href={cartCampaign ? `/campaigns/${cartCampaign}/abandoned` : undefined}
        />
      </div>

      <div className="grid lg:grid-cols-[3fr_2fr] gap-3 lg:gap-4">
        <DailyChart days={days} />

        <section className="kf-card min-w-0 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-[17px] font-bold">קמפיינים</h2>
            <Link href="/campaigns" className="tap-target text-sm font-semibold text-[#24397A] hover:underline">לכל הקמפיינים</Link>
          </div>
          {campaigns.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#5A6180]">עוד אין קמפיינים. פותחים את הראשון במסך הקמפיינים.</p>
          ) : (
            <ul className="mt-2 -mx-2">
              {campaigns.slice(0, 4).map(c => (
                <li key={c.id}>
                  <Link href={`/campaigns/${c.id}`} className="block space-y-1.5 rounded-xl p-2 transition-colors hover:bg-[#F6F7FA]">
                    <span className="flex items-center justify-between gap-3 text-sm">
                      <span className="truncate font-semibold">{c.title}</span>
                      <StatusChip status={c.status} />
                    </span>
                    <Progress raised={c.raised_amount || 0} goal={c.goal_amount || 0} />
                    <span className="block text-[13px] text-[#5A6180]">{campaignLine(c, now)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="kf-card px-5 pt-4 pb-2">
        <div className="flex items-center justify-between pb-2.5">
          <h2 className="text-[17px] font-bold">תרומות אחרונות</h2>
          <Link href="/donor-pool" className="tap-target text-sm font-semibold text-[#24397A] hover:underline">למאגר התורמים</Link>
        </div>
        {!recent?.length
          ? <p className="border-t border-[#ECEEF4] py-10 text-center text-sm text-[#5A6180]">עוד אין תרומות. הן יופיעו כאן ברגע שייכנסו.</p>
          : <DonationRows rows={recent.map(d => ({
              id: d.id, name: d.donor_name || 'תורם אנונימי', amount: d.amount || 0, when: timeAgo(d.created_at),
              detail: (d.campaigns as unknown as { title: string } | null)?.title,
            }))} />}
      </section>
    </div>
  )
}
