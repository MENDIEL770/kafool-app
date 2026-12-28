'use client'

import { useState } from 'react'
import type { DayTotal } from '@/lib/overview'
import { nis } from './admin-ui'

const compact = (n: number) => n >= 10_000 ? `₪${(n / 1000).toLocaleString('he-IL', { maximumFractionDigits: 0 })}K` : nis(n)

/** Donations per day. Hover, tap or keyboard-focus a day to read it in the header line. */
export default function DailyChart({ days }: { days: DayTotal[] }) {
  const [active, setActive] = useState<number | null>(null)
  const last = days.length - 1
  const max = Math.max(...days.map(d => d.amount), 1)
  const peak = days.findIndex(d => d.amount === max)
  const shown = active === null ? null : days[active]
  const total = days.reduce((s, d) => s + d.amount, 0)

  return (
    <section className="kf-card flex min-w-0 flex-col p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-[17px] font-bold">גיוס יומי</h2>
        <p className="text-[13px] text-[#5A6180]" aria-live="polite">
          {shown
            ? <>{shown.full}: <b className="text-[#0E1430]">{nis(shown.amount)}</b> · {shown.count} תרומות</>
            : <>{days.length} הימים האחרונים: <b className="text-[#0E1430]">{nis(total)}</b></>}
        </p>
      </div>
      <div className="mt-4 flex shrink-0 grow basis-52 items-stretch" onMouseLeave={() => setActive(null)}>
        {days.map((d, i) => (
          <button
            key={d.key}
            type="button"
            aria-label={`${d.full}: ${nis(d.amount)}, ${d.count} תרומות`}
            onMouseEnter={() => setActive(i)}
            onFocus={() => setActive(i)}
            onBlur={() => setActive(null)}
            onClick={() => setActive(i)}
            className="no-ripple flex min-w-0 flex-1 flex-col px-[2px] sm:px-1 active:scale-100!"
          >
            <span className="flex flex-1 flex-col items-center justify-end">
              {d.amount > 0 && (i === peak || i === last) && (
                <span className="mb-1 whitespace-nowrap text-[11px] font-semibold text-[#454C6B]">{compact(d.amount)}</span>
              )}
              <span
                className="w-full max-w-9 rounded-t-[4px] transition-colors"
                style={{
                  height: d.amount > 0 ? `max(3px, ${(d.amount / max) * 86}%)` : 1,
                  background: i === last ? '#1F7A4D' : active === i ? '#3E5DB3' : d.amount > 0 ? '#A9B9E6' : '#C3C8D8',
                }}
              />
            </span>
            <span className={`mt-1.5 h-4 whitespace-nowrap text-[11px] ${i === last ? 'font-bold text-[#1A6B43]' : 'text-[#5A6180]'} ${(last - i) % 2 ? 'max-sm:invisible' : ''}`}>
              {i === last ? 'היום' : d.label}
            </span>
          </button>
        ))}
      </div>
    </section>
  )
}
