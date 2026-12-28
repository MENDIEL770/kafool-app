import { createClient } from '@/lib/supabase/server'
import { getContext } from '@/lib/tenancy'
import { dailyTotals } from '@/lib/overview'
import { Kpi, nis } from '@/components/admin-ui'
import DailyChart from '@/components/DailyChart'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

type Row = { amount: number | null; created_at: string; campaign_id: string; caller_id: string | null }

export default async function ReportsPage() {
  const supabase = await createClient()
  const { orgId } = await getContext(supabase)

  const [{ data: campaigns }, donations, { data: callers }, days] = await Promise.all([
    supabase
      .from('campaigns')
      .select('id, title, raised_amount, goal_amount, status')
      .eq('org_id', orgId)
      .order('raised_amount', { ascending: false }),
    // Every row, page by page: a single request stops at 1000 donations.
    (async () => {
      const rows: Row[] = []
      for (let from = 0; ; from += 1000) {
        const { data } = await supabase
          .from('donations')
          .select('amount, created_at, campaign_id, caller_id')
          .eq('org_id', orgId)
          .eq('payment_status', 'completed')
          .order('created_at', { ascending: false }).order('id')
          .range(from, from + 999)
        rows.push(...((data ?? []) as Row[]))
        if (!data || data.length < 1000) return rows
      }
    })(),
    supabase
      .from('callers')
      .select('id, profiles(full_name)')
      .eq('org_id', orgId),
    orgId ? dailyTotals(supabase, { org_id: orgId }) : [],
  ])

  const totalRaised = donations.reduce((s, d) => s + (d.amount || 0), 0) || 0
  const avgDonation = donations.length ? Math.round(totalRaised / donations.length) : 0
  const maxRaised = campaigns && campaigns.length > 0 ? Math.max(...campaigns.map((c) => c.raised_amount || 0)) : 1

  // Caller leaderboard
  const callerMap: Record<string, { name: string; amount: number; count: number }> = {}
  if (callers) {
    callers.forEach((c) => {
      const profiles = c.profiles as unknown as { full_name: string } | null
      const name = profiles?.full_name || 'לא ידוע'
      callerMap[c.id] = { name, amount: 0, count: 0 }
    })
  }
  donations.forEach((d) => {
    if (d.caller_id && callerMap[d.caller_id]) {
      callerMap[d.caller_id].amount += d.amount || 0
      callerMap[d.caller_id].count++
    }
  })
  const callerLeaderboard = Object.values(callerMap)
    .filter((c) => c.count > 0)
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 5)

  return (
    <div className="mx-auto max-w-6xl space-y-5" dir="rtl">
      <h1 className="text-[28px] font-extrabold leading-tight">דוחות</h1>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-4">
        <Kpi label="סה״כ גויס" value={nis(totalRaised)} />
        <Kpi label="תרומות" value={donations.length.toLocaleString('he-IL')} />
        <Kpi label="ממוצע תרומה" value={nis(avgDonation)} />
        <Kpi label="קמפיינים" value={String(campaigns?.length || 0)} />
      </div>

      {days.length > 0 && <DailyChart days={days} />}

      <div className="grid md:grid-cols-2 gap-6">
        {/* Campaign leaderboard */}
        <Card>
          <CardHeader><CardTitle className="text-base">דירוג קמפיינים</CardTitle></CardHeader>
          <CardContent>
            {campaigns?.length === 0 && <p className="text-sm text-gray-400 text-center py-4">אין נתונים</p>}
            <div className="space-y-4">
              {campaigns?.map((c) => {
                const pct = c.goal_amount > 0 ? Math.min(100, Math.round((c.raised_amount / c.goal_amount) * 100)) : 0
                const barW = maxRaised > 0 ? Math.round((c.raised_amount / maxRaised) * 100) : 0
                return (
                  <div key={c.id}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="font-medium truncate max-w-[55%]">{c.title}</span>
                      <span className="text-gray-500 shrink-0">
                        ₪{(c.raised_amount || 0).toLocaleString()} <span className="text-xs text-gray-400">({pct}%)</span>
                      </span>
                    </div>
                    <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                      <div className="h-full bg-blue-500 rounded-full transition-all" style={{ width: `${barW}%` }} />
                    </div>
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>

        {/* Caller leaderboard */}
        <Card>
          <CardHeader><CardTitle className="text-base">טופ מגייסים</CardTitle></CardHeader>
          <CardContent>
            {callerLeaderboard.length === 0 && (
              <p className="text-sm text-gray-400 text-center py-4">אין נתוני מגייסים</p>
            )}
            <div className="space-y-3">
              {callerLeaderboard.map((c, i) => (
                <div key={c.name} className="flex items-center gap-3">
                  <span className="text-lg font-black text-gray-300 w-5 text-center">{i + 1}</span>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate">{c.name}</div>
                    <div className="text-xs text-gray-400">{c.count} תרומות</div>
                  </div>
                  <div className="text-sm font-bold text-green-600">
                    ₪{c.amount.toLocaleString('he-IL')}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent donations */}
      <Card>
        <CardHeader><CardTitle className="text-base">תרומות אחרונות</CardTitle></CardHeader>
        <CardContent>
          {donations.length === 0 && <p className="text-sm text-gray-400 text-center py-4">אין תרומות</p>}
          <div className="divide-y divide-gray-50">
            {donations.slice(0, 20).map((d, i) => (
              <div key={i} className="flex items-center justify-between py-3">
                <div>
                  <div className="text-xs text-gray-400">{new Date(d.created_at).toLocaleDateString('he-IL', { timeZone: 'Asia/Jerusalem', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}</div>
                </div>
                <div className="text-sm font-semibold text-green-600">₪{(d.amount || 0).toLocaleString()}</div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
