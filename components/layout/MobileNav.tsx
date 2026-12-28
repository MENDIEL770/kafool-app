'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, Ellipsis, LogOut, Smartphone } from 'lucide-react'
import { cn } from '@/lib/utils'
import Sheet from '@/components/ui/sheet'

export type NavItem = { href: string; label: string; icon: React.ElementType }
export type NavGroup = { title: string; items: NavItem[] }

interface InstallEvent extends Event { prompt: () => Promise<unknown> }

/** "Add to home screen": the browser's own prompt where there is one, otherwise how to do it. */
function InstallRow() {
  const [event, setEvent] = useState<InstallEvent | null>(null)
  const [installed, setInstalled] = useState(false)
  const [help, setHelp] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia('(display-mode: standalone)')
    const sync = () => setInstalled(mq.matches)
    const onPrompt = (e: Event) => { e.preventDefault(); setEvent(e as InstallEvent) }
    sync()
    mq.addEventListener('change', sync)
    window.addEventListener('beforeinstallprompt', onPrompt)
    return () => { mq.removeEventListener('change', sync); window.removeEventListener('beforeinstallprompt', onPrompt) }
  }, [])
  if (installed) return null
  return (
    <div className="kf-card overflow-hidden">
      <button type="button" aria-expanded={help} className="kf-row" onClick={() => { if (event) { void event.prompt(); setEvent(null) } else setHelp(h => !h) }}>
        <Smartphone aria-hidden /> <span>הוספה למסך הבית</span>
      </button>
      {help && (
        <div className="space-y-1.5 px-4 pb-4 text-sm leading-relaxed text-[#454C6B]">
          <p><b>אייפון:</b> פותחים בספארי, לוחצים על כפתור השיתוף ובוחרים ״הוספה למסך הבית״.</p>
          <p><b>אנדרואיד:</b> פותחים את תפריט הדפדפן (⋮) ובוחרים ״הוספה למסך הבית״.</p>
        </div>
      )}
    </div>
  )
}

/** Phone navigation: four main screens within thumb reach, everything else under "עוד". */
export default function MobileNav({ tabs, groups, pathname, isActive, user, onSignOut, onBackToGlobal }: {
  tabs: NavItem[]; groups: NavGroup[]; pathname: string
  isActive: (href: string) => boolean
  user: { name: string; role: string; initials: string }
  onSignOut: () => void; onBackToGlobal?: () => void
}) {
  const [openOn, setOpenOn] = useState<string | null>(null)   // the path it was opened on: navigating closes it
  const open = openOn === pathname
  const close = () => setOpenOn(null)
  const inMore = !tabs.some(t => isActive(t.href))
  const tabCls = (active: boolean) => cn(
    'no-ripple flex min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[11px]',
    active ? 'font-bold text-[#14204A]' : 'font-medium text-[#5A6180]')
  const pill = (active: boolean) => cn('flex h-7 w-14 items-center justify-center rounded-full transition-colors', active && 'bg-[#DCE4F9]')

  return (
    <>
      <nav aria-label="ניווט ראשי" className="kf-tabbar lg:hidden">
        {tabs.map(({ href, label, icon: Icon }) => {
          const active = isActive(href)
          return (
            <Link key={href} href={href} aria-current={active ? 'page' : undefined} className={tabCls(active)}>
              <span className={pill(active)}><Icon className="h-[21px] w-[21px]" aria-hidden /></span>
              <span className="max-w-full truncate">{label}</span>
            </Link>
          )
        })}
        <button type="button" onClick={() => setOpenOn(pathname)} aria-haspopup="dialog" aria-expanded={open} className={tabCls(inMore)}>
          <span className={pill(inMore)}><Ellipsis className="h-[21px] w-[21px]" aria-hidden /></span>
          <span>עוד</span>
        </button>
      </nav>

      <Sheet open={open} onClose={close} title="עוד">
        <div className="space-y-4">
          {onBackToGlobal && (
            <button type="button" onClick={onBackToGlobal} className="kf-btn-soft w-full"><ChevronRight className="h-4 w-4" />חזרה למבט־על</button>
          )}
          {groups.map(g => (
            <section key={g.title}>
              <h3 className="px-1 pb-1.5 text-[13px] font-semibold text-[#5A6180]">{g.title}</h3>
              <div className="kf-card divide-y divide-[#ECEEF4] overflow-hidden">
                {g.items.map(({ href, label, icon: Icon }) => (
                  <Link key={href} href={href} onClick={close} aria-current={isActive(href) ? 'page' : undefined} className={cn('kf-row', isActive(href) && 'bg-[#F0F3FC] font-bold')}>
                    <Icon aria-hidden /> <span>{label}</span> <ChevronLeft className="ms-auto text-[#8A91AB]!" aria-hidden />
                  </Link>
                ))}
              </div>
            </section>
          ))}
          <InstallRow />
          <div className="kf-card flex items-center gap-3 p-3 ps-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#3E5DB3] text-sm font-bold text-white">{user.initials}</span>
            <span className="min-w-0 flex-1 leading-tight">
              <b className="block truncate text-[15px]">{user.name}</b>
              <span className="text-[13px] text-[#5A6180]">{user.role}</span>
            </span>
            <button type="button" onClick={onSignOut} className="kf-btn-soft px-4!"><LogOut className="h-4 w-4" />יציאה</button>
          </div>
        </div>
      </Sheet>
    </>
  )
}
