import Link from 'next/link'
import { cn } from '@/lib/utils'

export const nis = (n: number | null | undefined) => `₪${Math.round(Number(n) || 0).toLocaleString('he-IL')}`

export const Arrow = () => (
  <svg className="kf-ar shrink-0" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M19 12H5M11 6l-6 6 6 6" />
  </svg>
)

const STATUS: Record<string, [string, string]> = {
  active: ['פעיל', 'bg-[#E1F4EA] text-[#1A6B43]'],
  draft: ['טיוטה', 'bg-[#ECEEF4] text-[#5A6180]'],
  ended: ['הסתיים', 'bg-[#E8EDFA] text-[#24397A]'],
}
export function StatusChip({ status, className }: { status: string; className?: string }) {
  const [label, color] = STATUS[status] ?? [status, STATUS.draft[1]]
  return <span className={cn('shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold', color, className)}>{label}</span>
}

export function Kpi({ label, value, note, tone = 'muted', href, className }: {
  label: string; value: string; note?: string; tone?: 'good' | 'alert' | 'muted'; href?: string; className?: string
}) {
  const body = (
    <>
      <div className="text-sm text-[#5A6180]">{label}</div>
      <div className="text-[22px] sm:text-[30px] font-extrabold leading-tight tracking-tight">{value}</div>
      {note && (
        <div className={cn('text-[13px] font-semibold', tone === 'good' ? 'text-[#1E7A4C]' : tone === 'alert' ? 'text-[#B53A25]' : 'text-[#5A6180] font-medium')}>
          {note}
        </div>
      )}
    </>
  )
  const cls = cn('kf-card block min-w-0 p-4 sm:px-5 space-y-1', className)
  return href
    ? <Link href={href} className={cn(cls, 'transition-colors hover:border-[#A9B9E6]')}>{body}</Link>
    : <div className={cls}>{body}</div>
}

export function Progress({ raised, goal, color = '#3E5DB3' }: { raised: number; goal: number; color?: string }) {
  const pct = goal > 0 ? Math.min(100, Math.round((raised / goal) * 100)) : 0
  return (
    <div className="h-2 rounded-full bg-[#ECEEF4] overflow-hidden" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="התקדמות ליעד">
      <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: color }} />
    </div>
  )
}

export function DonationRows({ rows }: {
  rows: { id: string; name: string; detail?: string | null; when: string; amount: number }[]
}) {
  return (
    <ul>
      {rows.map(r => (
        <li key={r.id} className="flex items-center gap-3 border-t border-[#ECEEF4] py-2.5 text-sm">
          <div className="min-w-0 flex-1 sm:grid sm:grid-cols-[2fr_2fr_1fr] sm:items-center sm:gap-3">
            <div className="truncate font-semibold">{r.name}</div>
            <div className="truncate text-[#5A6180] max-sm:text-[13px]">
              {r.detail}<span className="sm:hidden">{r.detail && ' · '}{r.when}</span>
            </div>
            <div className="hidden sm:block text-[#5A6180]">{r.when}</div>
          </div>
          <div className="shrink-0 min-w-20 text-end font-bold tabular-nums">{nis(r.amount)}</div>
        </li>
      ))}
    </ul>
  )
}
