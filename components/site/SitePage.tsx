import type { CSSProperties, ReactNode } from 'react'
import '@/app/services/services.css'
import './site-page.css'
import { Mark, NavLogo, WaIcon } from '@/app/services/_svg'
import ServicesRuntime from '@/app/services/ServicesRuntime'
import ContactForm from '@/app/services/ContactForm'
import SiteFooterLinks from './SiteFooterLinks'

// Shared frame for the inner site pages (about / faq / contact / design), in the
// look of the home page: same font, navigation pill, navy hero, bands, buttons
// and closing section. Styles come from the home page's services.css.

const LOOP = 'M146.7 174.8A272 272 0 1 0 146.7 -174.8L-146.7 174.8A272 272 0 1 1 -146.7 -174.8Z'

const NAV = [
  { href: '/', label: 'דף הבית' },
  { href: '/about', label: 'אודות' },
  { href: '/design', label: 'העיצובים שלנו' },
  { href: '/faq', label: 'שאלות ותשובות' },
]

export const waLink = (text: string) => 'https://wa.me/972535035770?text=' + encodeURIComponent(text)

export function Arrow() {
  return <svg className="ar" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6" /></svg>
}

// Section heading: the infinity mark + title, as on the home page.
export function Head({ children, center, dark, text }: { children: ReactNode; center?: boolean; dark?: boolean; text?: ReactNode }) {
  return (
    <div className={'sp-head' + (center ? ' center' : '')}>
      <Mark center={center} tone={dark ? 'onDark' : 'light'} />
      <h2 className="rv">{children}</h2>
      {text ? <p className="rv">{text}</p> : null}
    </div>
  )
}

export default function SitePage({ current, eyebrow, title, accent, sub, heroExtra, closing = true, children }: {
  current: string
  eyebrow: string
  title: string
  accent?: string
  sub?: string
  heroExtra?: ReactNode
  /** The "talk to us" form above the footer links. Off on /contact, which has its own form. */
  closing?: boolean
  children: ReactNode
}) {
  return (
    <div className="kp" dir="rtl" id="top" style={{ position: 'relative', '--font-services': 'var(--font-noto)' } as CSSProperties}>
      <ServicesRuntime />

      {/* Sits over the hero and scrolls away with it — not a floating header */}
      <header className="sp-nav">
        <nav className="glass" aria-label="ניווט ראשי">
          <a href="/" aria-label="כפול, לדף הבית" className="sp-logo"><NavLogo /></a>
          <div className="nav-links" style={{ display: 'flex', gap: 2 }}>
            {NAV.map(l => <a key={l.href} className={'nav-link' + (l.href === current ? ' on' : '')} aria-current={l.href === current ? 'page' : undefined} href={l.href}>{l.label}</a>)}
          </div>
          <div className="sp-nav-end">
            <details className="sp-menu">
              <summary aria-label="תפריט"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden="true"><path d="M4 8h16M4 16h16" /></svg></summary>
              <div className="sp-menu-list">
                {[...NAV, { href: '/contact', label: 'צור קשר' }].map(l => <a key={l.href} aria-current={l.href === current ? 'page' : undefined} href={l.href}>{l.label}</a>)}
              </div>
            </details>
            <a className="pill sp-nav-cta" href={closing ? '#contact' : '#ct-f'}>דברו איתנו</a>
          </div>
        </nav>
      </header>

      <main>
        <section className="sp-hero">
          <div className="glow" aria-hidden="true" style={{ width: 700, height: 700, left: -180, bottom: -320, background: 'radial-gradient(closest-side, rgba(62,93,179,.7), rgba(62,93,179,0))' }} />
          <div className="glow" aria-hidden="true" style={{ width: 620, height: 620, right: -160, top: -300, background: 'radial-gradient(closest-side, rgba(255,122,99,.14), rgba(255,122,99,0))' }} />
          <svg className="field" viewBox="0 0 1400 760" preserveAspectRatio="xMidYMid slice" fill="none" aria-hidden="true">
            <g transform="translate(700 390) scale(.98)" strokeLinejoin="round">
              <path d={LOOP} stroke="#FFFFFF" strokeOpacity=".035" strokeWidth="100" />
              <path className="run" d={LOOP} stroke="#FF7A63" strokeOpacity=".08" strokeWidth="140" strokeLinecap="round" />
              <path className="run" d={LOOP} stroke="#FF7A63" strokeOpacity=".16" strokeWidth="80" strokeLinecap="round" />
            </g>
          </svg>
          <div className="sp-hero-in">
            <p className="sp-eye fade-in">{eyebrow}</p>
            <h1>
              <span className="hl"><span>{title}</span></span>
              {accent ? <span className="hl second"><span style={{ color: '#FF7A63' }}>{accent}</span></span> : null}
            </h1>
            {sub ? <p className="sp-sub fade-in">{sub}</p> : null}
            {heroExtra ? <div className="sp-hero-x fade-in later">{heroExtra}</div> : null}
          </div>
        </section>
        {children}
      </main>

      <section id="contact" className={'sp-end' + (closing ? '' : ' slim')}>
        {closing ? (
          <svg className="field" viewBox="0 0 1400 700" preserveAspectRatio="xMidYMid slice" fill="none" aria-hidden="true">
            <g transform="translate(700 360) scale(.9)" strokeLinejoin="round"><path d={LOOP} stroke="#FFFFFF" strokeOpacity=".03" strokeWidth="100" /></g>
          </svg>
        ) : null}
        <div className="sp-in">
          {closing ? (
            <div className="split">
              <div className="split-head rv">
                <Mark tone="onDark" />
                <h2 className="sp-h">מוכנים<br /><span style={{ color: '#FF7A63' }}>לקמפיין הבא?</span></h2>
                <p className="sp-end-p">ספרו לנו מה אתם מתכננים, ונחזור אליכם.</p>
                <a className="pill sp-wa" href={waLink('היי, אני מעוניין בדף גיוס')} target="_blank" rel="noopener" aria-label="וואטסאפ 053-5035770"><WaIcon /><span dir="ltr">053-5035770</span></a>
              </div>
              <ContactForm />
            </div>
          ) : null}
          <div className="sp-tag">
            <div>כפול בהשפעה. כפול בתוצאה.</div>
            <a href="mailto:admin@kafool.com">admin@kafool.com</a>
          </div>
          <SiteFooterLinks />
        </div>
      </section>
    </div>
  )
}
