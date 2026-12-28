'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { cn } from '@/lib/utils'
import { WORDMARK } from './wordmark'
import {
  LayoutDashboard, Target, Users, BarChart3, MessageSquare, MessageCircle, CreditCard, Settings, Building2, Bot,
  LogOut, ChevronRight, ChevronDown, UserCog, FileText, Image as ImageIcon, Menu, X, FlaskConical, Inbox, Wrench,
  Webhook, ClipboardCheck, BookOpen, ShieldCheck,
} from 'lucide-react'

interface Profile {
  role: string
  full_name: string
  organizations?: { name: string; logo_url?: string | null } | null
}

interface Props {
  profile: Profile
  contextOrgName?: string | null   // org currently in scope (super admin may view another org)
  viewingOtherOrg?: boolean        // super admin "entered" a specific org
  showWhatsapp?: boolean           // WhatsApp messages link — hidden while the super-admin switch is off
}

const DEFAULT_CAMPAIGN_KEY = 'kafool_default_campaign'

type Item = { href: string; label: string; icon: React.ElementType; defaultKey?: string }

const navItems: Item[] = [
  { href: '/dashboard', label: 'סקירה', icon: LayoutDashboard },
  { href: '/campaigns', label: 'קמפיינים', icon: Target, defaultKey: DEFAULT_CAMPAIGN_KEY },
  { href: '/donor-pool', label: 'מאגר תורמים', icon: Users },
  { href: '/reports', label: 'דוחות', icon: BarChart3 },
  { href: '/sms', label: 'הודעות', icon: MessageSquare },
  { href: '/tools', label: 'כלי עזר', icon: Wrench },
]

const settingsItems: Item[] = [
  { href: '/settings', label: 'פרטי הארגון', icon: Building2 },
  { href: '/team', label: 'צוות', icon: UserCog },
  { href: '/settings/kesher', label: 'חיבור לתשלום', icon: CreditCard },
  { href: '/settings/whatsapp', label: 'הודעות וואטסאפ', icon: MessageCircle },
]

const superAdminGroups: { title: string; items: Item[] }[] = [
  {
    title: 'ניהול הפלטפורמה',
    items: [
      { href: '/super-admin/orgs', label: 'ארגונים', icon: Building2 },
      { href: '/super-admin/submissions', label: 'פניות ובקשות', icon: Inbox },
      { href: '/super-admin/readiness', label: 'בדיקות מוכנות', icon: ClipboardCheck },
    ],
  },
  {
    title: 'תוכן האתר',
    items: [
      { href: '/super-admin/cms', label: 'ניהול תוכן', icon: FileText },
      { href: '/super-admin/portfolio', label: 'תיק עבודות', icon: ImageIcon },
      { href: '/media-guide', label: 'מדריך מדיה', icon: BookOpen },
    ],
  },
  {
    title: 'מערכת',
    items: [
      { href: '/super-admin/whatsapp', label: 'וואטסאפ המערכת', icon: MessageCircle },
      { href: '/super-admin/webhooks', label: 'ניתוח וובהוקים', icon: Webhook },
      { href: '/super-admin/tools', label: 'כלים טכניים', icon: Wrench },
      { href: '/super-admin/agent', label: 'סוכן AI', icon: Bot },
      // Experimental, not released to managers.
      { href: '/super-admin/builder', label: 'עורך תבנית (ניסיוני)', icon: FlaskConical },
    ],
  },
]

const ROLE_LABEL: Record<string, string> = {
  super_admin: 'סופר מנהל', admin: 'מנהל', viewer: 'צפייה בלבד', caller: 'טלפן',
}

const matches = (pathname: string, href: string) =>
  pathname === href || (href !== '/settings' && pathname.startsWith(href + '/'))

function NavLink({ href, label, icon: Icon, pathname, defaultKey, indent = false }: Item & { pathname: string; indent?: boolean }) {
  const isActive = matches(pathname, href)
  // The starred campaign lives in localStorage: resolve it after mount, so the
  // server and client render the same link.
  const [target, setTarget] = useState(href)
  useEffect(() => {
    if (!defaultKey) return
    const id = localStorage.getItem(defaultKey)
    setTarget(id ? `${href}/${id}` : href)
  }, [defaultKey, href, pathname])

  return (
    <Link
      href={target}
      aria-current={isActive ? 'page' : undefined}
      className={cn(
        'flex items-center gap-3 min-h-11 px-3.5 rounded-xl text-[15px] transition-colors',
        indent && 'ps-11 text-sm',
        isActive ? 'bg-white/[.12] text-white font-bold' : 'text-[#C9D1EC] font-medium hover:bg-white/[.07] hover:text-white'
      )}
    >
      {!indent && <Icon className="w-[18px] h-[18px] shrink-0" aria-hidden />}
      <span className="truncate">{label}</span>
    </Link>
  )
}

function Section({ title, icon: Icon, active, children }: {
  title: string; icon: React.ElementType; active: boolean; children: React.ReactNode
}) {
  const [open, setOpen] = useState(active)
  useEffect(() => { if (active) setOpen(true) }, [active])
  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
        className="no-ripple w-full flex items-center gap-3 min-h-11 px-3.5 rounded-xl text-[15px] font-medium text-[#C9D1EC] hover:bg-white/[.07] hover:text-white transition-colors"
      >
        <Icon className="w-[18px] h-[18px] shrink-0" aria-hidden />
        <span className="truncate">{title}</span>
        <ChevronDown className={cn('w-4 h-4 ms-auto shrink-0 transition-transform', open && 'rotate-180')} aria-hidden />
      </button>
      {open && <div className="mt-0.5 space-y-0.5">{children}</div>}
    </div>
  )
}

function Logo({ className }: { className?: string }) {
  return (
    <svg className={cn('kf-logo', className)} viewBox="-90 -745 4344 775" role="img" aria-label="כפול"
      dangerouslySetInnerHTML={{ __html: WORDMARK }} />
  )
}

export default function Sidebar({ profile, contextOrgName, viewingOtherOrg, showWhatsapp }: Props) {
  const pathname = usePathname()
  const router = useRouter()
  const isSuperAdmin = profile.role === 'super_admin'
  // Org-specific nav (dashboard/campaigns/reports/SMS/settings) only makes sense
  // when an org is in scope. In the super-admin global "מבט-על" mode there's no
  // org, so we hide it and show only the super-admin sections.
  const showOrgNav = !isSuperAdmin || !!viewingOtherOrg
  const [mobileOpen, setMobileOpen] = useState(false)

  // close the mobile drawer whenever the route changes
  useEffect(() => { setMobileOpen(false) }, [pathname])
  // Esc closes the mobile drawer
  useEffect(() => {
    if (!mobileOpen) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMobileOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [mobileOpen])

  async function handleSignOut() {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/login')
  }

  // super admin: leave the current org context and return to the global overview
  async function backToGlobal() {
    try { localStorage.removeItem(DEFAULT_CAMPAIGN_KEY) } catch { /* ignore */ }
    await fetch('/api/super-admin/context', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}),
    })
    router.push('/super-admin/orgs')
    router.refresh()
  }

  const orgName = contextOrgName ?? profile.organizations?.name ?? null
  const initials = profile.full_name
    ? profile.full_name.split(' ').map((n) => n[0]).join('').slice(0, 2)
    : '?'

  const settingsActive = settingsItems.some(i => matches(pathname, i.href)) || pathname.startsWith('/settings')
  const superItems = superAdminGroups.map(g => (
    <div key={g.title} className="pt-3 first:pt-1">
      <div className="px-3.5 pb-1 text-xs font-semibold text-[#8EA4E6]">{g.title}</div>
      <div className="space-y-0.5">
        {g.items.map(item => <NavLink key={item.href} {...item} pathname={pathname} />)}
      </div>
    </div>
  ))

  return (
    <>
      {/* ─── Mobile top bar ─── */}
      <div className="kf-side lg:hidden fixed top-0 inset-x-0 z-40 h-14 flex items-center gap-2 px-4">
        <button onClick={() => setMobileOpen(true)} aria-label="פתח תפריט" aria-expanded={mobileOpen} className="w-11 h-11 -ms-2.5 flex items-center justify-center rounded-xl shrink-0">
          <Menu className="w-6 h-6" />
        </button>
        <Logo className="h-[18px] w-auto shrink-0" />
        {showOrgNav && orgName && (
          <span className="ms-auto min-w-0 truncate rounded-full bg-[#8EA4E6]/15 px-3 py-1 text-xs text-[#C9D1EC]">{orgName}</span>
        )}
      </div>

      {/* ─── Backdrop (mobile, when open) ─── */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-40 bg-[#0E1430]/60" onClick={() => setMobileOpen(false)} />
      )}

      {/* ─── Sidebar / drawer ─── */}
      <aside
        className={cn(
          'kf-side w-[272px] lg:w-[248px] flex flex-col z-50',
          // mobile: off-canvas drawer anchored to the right; `invisible` when closed
          // keeps its links out of the keyboard and screen-reader order
          'fixed top-0 right-0 h-dvh transition-[transform,visibility] duration-300 ease-out',
          mobileOpen ? 'translate-x-0 visible' : 'translate-x-full invisible',
          // desktop: stays in view while the page scrolls
          'lg:sticky lg:h-screen lg:translate-x-0 lg:visible lg:shrink-0'
        )}
      >
        {/* Brand + the org in scope */}
        <div className="px-5 pt-5 pb-4 space-y-3">
          <div className="flex items-center justify-between min-h-8">
            <Logo className="h-[22px] w-auto" />
            <button onClick={() => setMobileOpen(false)} aria-label="סגור תפריט" className="lg:hidden w-11 h-11 -me-2.5 flex items-center justify-center rounded-xl text-[#C9D1EC]">
              <X className="w-5 h-5" />
            </button>
          </div>
          {(viewingOtherOrg || isSuperAdmin || orgName) && (
            <div className="truncate rounded-xl bg-[#8EA4E6]/15 px-3 py-2 text-[13px] font-medium text-[#DCE3F8]">
              {viewingOtherOrg ? <>צופה בארגון: <b className="text-white">{orgName}</b></> : isSuperAdmin ? 'מבט־על · כל הארגונים' : orgName}
            </div>
          )}
          {viewingOtherOrg && (
            <button
              onClick={backToGlobal}
              className="w-full flex items-center justify-center gap-1.5 min-h-11 px-3 rounded-full text-sm font-semibold text-white bg-white/10 hover:bg-white/[.16] transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
              חזרה למבט־על
            </button>
          )}
        </div>

        {/* Navigation */}
        <nav aria-label="תפריט ניהול" className="flex-1 px-3 pb-4 space-y-0.5 overflow-y-auto">
          {showOrgNav && (
            <>
              {navItems.map(item => <NavLink key={item.href} {...item} pathname={pathname} />)}
              <Section title="הגדרות" icon={Settings} active={settingsActive}>
                {settingsItems.filter(i => i.href !== '/settings/whatsapp' || showWhatsapp).map(item => (
                  <NavLink key={item.href} {...item} pathname={pathname} indent />
                ))}
              </Section>
            </>
          )}
          {/* Inside an org the platform screens fold into one row, to keep the menu short. */}
          {isSuperAdmin && (showOrgNav
            ? <Section title="סופר מנהל" icon={ShieldCheck} active={pathname.startsWith('/super-admin')}>{superItems}</Section>
            : superItems)}
        </nav>

        {/* User */}
        <div className="mx-4 py-3.5 border-t border-white/10 flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-[#3E5DB3] flex items-center justify-center text-sm font-bold shrink-0">{initials}</div>
          <div className="flex-1 min-w-0 leading-tight">
            <div className="text-sm font-semibold truncate">{profile.full_name}</div>
            <div className="text-xs text-[#AEB9DE] mt-0.5">{ROLE_LABEL[profile.role] ?? profile.role}</div>
          </div>
          <button onClick={handleSignOut} title="התנתקות" aria-label="התנתקות" className="w-11 h-11 -me-2 flex items-center justify-center rounded-xl text-[#AEB9DE] hover:text-white hover:bg-white/[.07] transition-colors">
            <LogOut className="w-[18px] h-[18px]" />
          </button>
        </div>
      </aside>
    </>
  )
}
