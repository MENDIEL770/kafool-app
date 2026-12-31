'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef } from 'react'
import { cn } from '@/lib/utils'
import { StatusChip } from '@/components/admin-ui'
import {
  LayoutDashboard,
  Settings,
  Image,
  Users,
  Group,
  SlidersHorizontal,
  Mail,
  Activity,
  UserX,
  ChevronRight,
  ExternalLink,
  ShoppingBag,
  Sparkles,
} from 'lucide-react'

interface Campaign {
  id: string
  title: string
  slug: string
  status: string
}

interface Props {
  campaign: Campaign
  pageType?: 'donation' | 'products' | 'kaparot'
}

export default function CampaignNav({ campaign, pageType = 'donation' }: Props) {
  const pathname = usePathname()
  const base = `/campaigns/${campaign.id}`
  const isProducts = pageType === 'products'
  const isKaparot = pageType === 'kaparot'
  const commerce = isProducts || isKaparot   // sales/kaparot pages: leaner nav, orders view

  const tabs = [
    { href: base, label: 'ראשי', icon: LayoutDashboard, exact: true },
    { href: `${base}/settings`, label: 'הגדרות', icon: Settings },
    // Product sales pages get a dedicated catalog/shipping editor + orders view.
    ...(isProducts ? [{ href: `${base}/products`, label: 'מוצרים', icon: ShoppingBag }] : []),
    ...(isKaparot ? [{ href: `${base}/kaparot`, label: 'כפרות', icon: Sparkles }] : []),
    { href: `${base}/media`, label: 'מדיה', icon: Image },
    commerce
      ? { href: `${base}/orders`, label: isKaparot ? 'פדיונות' : 'הזמנות', icon: Users }
      : { href: `${base}/donors`, label: 'תורמים', icon: Users },
    { href: `${base}/abandoned`, label: commerce ? 'עגלות נטושות' : 'לידים שנטשו', icon: UserX },
    { href: `${base}/insights`, label: 'סקירת תנועה', icon: Activity },
    // Groups + custom donation forms are donation-specific - hidden on sales/kaparot pages.
    ...(commerce ? [] : [
      { href: `${base}/groups`, label: 'קבוצות', icon: Group },
      { href: `${base}/custom-forms`, label: 'טפסים', icon: SlidersHorizontal },
    ]),
    { href: `${base}/email`, label: 'אימייל', icon: Mail },
  ]

  // On a phone the row scrolls: bring the current tab into view.
  const row = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = row.current?.querySelector<HTMLElement>('[aria-current="page"]')
    if (el && row.current) row.current.scrollLeft = el.offsetLeft - (row.current.clientWidth - el.offsetWidth) / 2
  }, [pathname])

  return (
    <div className="bg-white border-b border-[#E5E7EF]" dir="rtl">
      <div className="kf-campaignbar flex items-center justify-between gap-3 lg:px-8 lg:pt-5 lg:pb-3">
        <div className="flex items-center gap-1.5 min-w-0">
          <Link href="/campaigns" aria-label="לכל הקמפיינים" className="w-11 h-11 -ms-3 flex items-center justify-center rounded-full text-[#5A6180] max-lg:text-white lg:hover:bg-[#F3F4F8] lg:hover:text-[#0E1430] transition-colors shrink-0">
            <ChevronRight className="w-5 h-5" />
          </Link>
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <h1 className="text-[17px] lg:text-[22px] font-extrabold leading-tight truncate">{campaign.title}</h1>
              <StatusChip status={campaign.status} />
            </div>
            <div className="text-[13px] text-[#5A6180] mt-0.5 truncate max-lg:hidden">kafool.com/{campaign.slug}</div>
          </div>
        </div>
        <a href={`/${campaign.slug}`} target="_blank" rel="noopener noreferrer" aria-label="צפייה בדף הגיוס" className="kf-btn-soft shrink-0 max-lg:w-11 max-lg:p-0! max-lg:bg-white/10! max-lg:text-white!">
          <ExternalLink className="w-4 h-4" />
          <span className="hidden lg:inline">צפייה בדף הגיוס</span>
        </a>
      </div>

      <div ref={row} className="relative flex gap-1 px-2 lg:px-6 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {tabs.map((tab) => {
          const isActive = tab.exact ? pathname === tab.href : pathname.startsWith(tab.href)
          const Icon = tab.icon
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={isActive ? 'page' : undefined}
              className={cn(
                // phones: the lists a manager opens all day come first
                tab.exact ? 'max-lg:-order-3' : /\/(donors|orders)$/.test(tab.href) ? 'max-lg:-order-2' : tab.href.endsWith('/abandoned') && 'max-lg:-order-1',
                'flex items-center gap-2 min-h-11 px-2.5 xl:px-3 text-[15px] border-b-[3px] transition-colors whitespace-nowrap shrink-0',
                isActive ? 'border-[#14204A] text-[#14204A] font-bold' : 'border-transparent text-[#5A6180] font-medium hover:text-[#0E1430]'
              )}
            >
              <Icon className="w-4 h-4" aria-hidden />
              {tab.label}
            </Link>
          )
        })}
      </div>
    </div>
  )
}
