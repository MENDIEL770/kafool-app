'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { cn } from '@/lib/utils'
import {
  LayoutDashboard,
  Target,
  Phone,
  Users,
  Tv2,
  BarChart3,
  MessageSquare,
  MessageCircle,
  CreditCard,
  Settings,
  Building2,
  Bot,
  LogOut,
  ChevronRight,
  ChevronDown,
  Zap,
  UserCog,
  Sparkles,
  FileText,
  Image as ImageIcon,
  Menu,
  X,
  FlaskConical,
  Megaphone,
  Inbox,
  Wrench,
  Webhook,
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

const navItems = [
  { href: '/dashboard', label: 'לוח בקרה', icon: LayoutDashboard },
  { href: '/campaigns', label: 'קמפיינים', icon: Target, defaultKey: DEFAULT_CAMPAIGN_KEY },
  { href: '/donor-pool', label: 'מאגר תורמים', icon: Users },
  { href: '/reports', label: 'דוחות', icon: BarChart3 },
  { href: '/sms', label: 'SMS ואוטומציות', icon: MessageSquare },
  { href: '/tools', label: 'כלי עזר', icon: Wrench },
]


const settingsItems = [
  { href: '/team', label: 'צוות', icon: UserCog },
  { href: '/settings/kesher', label: 'חיבור לתשלום', icon: CreditCard },
  { href: '/settings/whatsapp', label: 'הודעות וואטסאפ', icon: MessageCircle },
  { href: '/settings', label: 'הגדרות', icon: Settings },
]

const superAdminItems = [
  { href: '/super-admin/agent', label: 'סוכן AI', icon: Bot },
  { href: '/super-admin/orgs', label: 'ניהול ארגונים', icon: Building2 },
  { href: '/super-admin/submissions', label: 'פניות ובקשות', icon: Inbox },
  { href: '/super-admin/readiness', label: 'בדיקות מוכנות', icon: BarChart3 },
  { href: '/super-admin/whatsapp', label: 'וואטסאפ המערכת', icon: MessageCircle },
  { href: '/super-admin/cms', label: 'ניהול תוכן', icon: FileText },
  { href: '/super-admin/portfolio', label: 'עיצובים / תיק עבודות', icon: ImageIcon },
  { href: '/super-admin/webhooks', label: 'ניתוח וובהוקים', icon: Webhook },
  { href: '/super-admin/tools', label: 'כלי עזר', icon: Wrench },
  { href: '/media-guide', label: 'מדריך מדיה', icon: ImageIcon },
]

// Experimental features, super-admin only, not yet released to managers.
const devItems = [
  { href: '/super-admin/builder', label: 'עורך תבנית (ניסיוני)', icon: FlaskConical },
]

function NavLink({
  href,
  label,
  icon: Icon,
  pathname,
  accent = 'blue',
  defaultKey,
  indent = false,
}: {
  href: string
  label: string
  icon: React.ElementType
  pathname: string
  accent?: 'blue' | 'purple'
  defaultKey?: string
  indent?: boolean
}) {
  const isActive = pathname === href || (href !== '/dashboard' && pathname.startsWith(href + '/')) || (href === '/campaigns' && pathname.startsWith('/campaigns'))

  const resolvedHref = defaultKey
    ? (() => {
        if (typeof window === 'undefined') return href
        const id = localStorage.getItem(defaultKey)
        return id ? `${href}/${id}` : href
      })()
    : href

  return (
    <Link
      href={resolvedHref}
      aria-current={isActive ? 'page' : undefined}
      className={cn(
        'group flex items-center gap-3 min-h-11 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150',
        indent && 'pr-7',
        isActive
          ? accent === 'purple'
            ? 'bg-purple-500/15 text-purple-300'
            : 'bg-blue-500/15 text-blue-300'
          : 'text-slate-400 hover:text-slate-100 hover:bg-white/5'
      )}
    >
      <Icon
        className={cn(
          'w-4 h-4 shrink-0 transition-colors',
          isActive
            ? accent === 'purple' ? 'text-purple-400' : 'text-blue-400'
            : 'text-slate-500 group-hover:text-slate-300'
        )}
      />
      <span className="truncate">{label}</span>
      {isActive && (
        <ChevronRight className="w-3 h-3 mr-auto shrink-0 text-slate-500" />
      )}
    </Link>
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

  return (
    <>
      {/* ─── Mobile top bar (hamburger) ─── */}
      <div className="lg:hidden fixed top-0 inset-x-0 z-40 h-14 bg-slate-900 border-b border-slate-800 flex items-center justify-between px-4">
        <button onClick={() => setMobileOpen(true)} aria-label="פתח תפריט" aria-expanded={mobileOpen} className="w-11 h-11 -ms-2 flex items-center justify-center rounded-xl text-slate-200 hover:text-white">
          <Menu className="w-6 h-6" />
        </button>
        <div className="flex items-center gap-2">
          <span className="text-base font-bold text-white">Kafool</span>
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center">
            <Zap className="w-4 h-4 text-white" />
          </div>
        </div>
      </div>

      {/* ─── Backdrop (mobile, when open) ─── */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-40 bg-black/50 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
      )}

      {/* ─── Sidebar / drawer ─── */}
      <aside
        className={cn(
          'w-64 bg-slate-900 flex flex-col border-l border-slate-800 z-50',
          // mobile: off-canvas drawer anchored to the right
          'fixed top-0 right-0 h-full transition-transform duration-300 ease-out',
          mobileOpen ? 'translate-x-0' : 'translate-x-full',
          // desktop: static, always visible
          'lg:static lg:translate-x-0 lg:h-auto lg:min-h-screen lg:shrink-0'
        )}
      >
      {/* Brand */}
      <div className="px-5 py-5 border-b border-slate-800">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center shadow-lg shadow-blue-500/25">
              <Zap className="w-4 h-4 text-white" />
            </div>
            <span className="text-lg font-bold text-white tracking-tight">Kafool</span>
          </div>
          <button onClick={() => setMobileOpen(false)} aria-label="סגור תפריט" className="lg:hidden w-11 h-11 -me-2 flex items-center justify-center rounded-xl text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>
        {viewingOtherOrg ? (
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-purple-500/15 border border-purple-500/20">
              <div className="w-2 h-2 rounded-full bg-purple-400 shrink-0" />
              <span className="text-xs text-purple-200 truncate">צופה בארגון: <span className="font-bold">{orgName}</span></span>
            </div>
            <button
              onClick={backToGlobal}
              className="w-full flex items-center justify-center gap-1.5 min-h-11 px-2.5 rounded-lg text-xs font-semibold text-slate-300 bg-slate-800/60 hover:bg-slate-800 transition-colors"
            >
              <ChevronRight className="w-3 h-3" />
              חזרה למבט-על
            </button>
          </div>
        ) : isSuperAdmin ? (
          <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-purple-500/15 border border-purple-500/20">
            <div className="w-2 h-2 rounded-full bg-purple-400 shrink-0" />
            <span className="text-xs text-purple-200 truncate">מבט-על · כל הארגונים</span>
          </div>
        ) : orgName ? (
          <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-slate-800/60">
            <div className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
            <span className="text-xs text-slate-400 truncate">{orgName}</span>
          </div>
        ) : null}
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
        {showOrgNav && (
        <>
        {navItems.map((item) => (
          <NavLink
            key={item.href}
            href={item.href}
            label={item.label}
            icon={item.icon}
            pathname={pathname}
            defaultKey={'defaultKey' in item ? item.defaultKey : undefined}
          />
        ))}

        <div className="pt-4 pb-1.5 px-3">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-widest">
            הגדרות
          </div>
        </div>
        {settingsItems.filter(item => item.href !== '/settings/whatsapp' || showWhatsapp).map((item) => (
          <NavLink
            key={item.href}
            href={item.href}
            label={item.label}
            icon={item.icon}
            pathname={pathname}
          />
        ))}
        </>
        )}

        {profile.role === 'super_admin' && (
          <>
            <div className="pt-4 pb-1.5 px-3">
              <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-widest">
                סופר מנהל
              </div>
            </div>
            {superAdminItems.map((item) => (
              <NavLink
                key={item.href}
                href={item.href}
                label={item.label}
                icon={item.icon}
                pathname={pathname}
                accent="purple"
              />
            ))}

            <div className="pt-4 pb-1.5 px-3">
              <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-widest">
                פיתוח
              </div>
            </div>
            {devItems.map((item) => (
              <NavLink
                key={item.href}
                href={item.href}
                label={item.label}
                icon={item.icon}
                pathname={pathname}
                accent="purple"
              />
            ))}
          </>
        )}
      </nav>

      {/* User */}
      <div className="px-3 py-4 border-t border-slate-800">
        <div className="flex items-center gap-3 px-2 py-2 rounded-xl hover:bg-slate-800/50 transition-colors group">
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white text-xs font-bold shrink-0">
            {initials}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-medium text-slate-200 truncate">{profile.full_name}</div>
            <div className="text-[11px] text-slate-500 capitalize">
              {profile.role === 'super_admin' ? 'Super Admin' : profile.role}
            </div>
          </div>
          <button
            onClick={handleSignOut}
            title="התנתקות"
            aria-label="התנתקות"
            className="w-11 h-11 -me-2 flex items-center justify-center rounded-xl lg:opacity-0 lg:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity text-slate-500 hover:text-red-400"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
    </>
  )
}
