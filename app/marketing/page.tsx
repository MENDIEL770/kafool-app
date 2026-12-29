import type { Metadata } from 'next'
import { Rubik } from 'next/font/google'
import '../services/services.css'
import './marketing.css'
import { Mark, NavLogo, WaIcon } from '../services/_svg'
import ServicesRuntime from '../services/ServicesRuntime'
import BizContact from './BizContact'
import SiteFooterLinks from '@/components/site/SiteFooterLinks'

const rubik = Rubik({ subsets: ['hebrew', 'latin'], weight: ['400', '500'], display: 'swap', variable: '--font-services-rubik' })

const WA = 'https://wa.me/972535035770?text=' + encodeURIComponent('שלום, אני רוצה לשמוע על שירותי השיווק של כפול.')

export const metadata: Metadata = {
  title: 'כפול מרקטינג — יותר לקוחות, לא רק חשיפה',
  description: 'חיבור לווטסאפ רשמי לתפוצה, בניית אסטרטגיית פרסום, ניתוח קמפיינים ומערכת מעקב וניתוח משתמשים. שיווק מבוסס נתונים לעסקים ומותגים — מול איש קשר אחד.',
}

const navH: React.CSSProperties = { boxSizing: 'border-box', width: 'min(1040px, calc(100% - 32px))', margin: '16px auto 0', padding: '7px 20px 7px 7px', borderRadius: 1000, color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }

const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const

const SERVICES = [
  {
    t: 'ווטסאפ רשמי לתפוצה',
    d: 'מחברים אתכם לחשבון WhatsApp Business מאומת ושולחים הודעות תפוצה לאלפי לקוחות — בלי חסימות, עם כל הכלים לניהול הרשימה.',
    icon: <svg viewBox="0 0 24 24" {...S}><path d="M21 11.5a8.5 8.5 0 0 1-12.4 7.5L3 20l1.1-5.3A8.5 8.5 0 1 1 21 11.5z" /><path d="M8.5 11.5h.01M12 11.5h.01M15.5 11.5h.01" /></svg>,
  },
  {
    t: 'בניית אסטרטגיית פרסום',
    d: 'בונים לכם תוכנית מסודרת: מי קהל היעד, מה המסר, באילו ערוצים ובאיזה תקציב — לפי נתונים, לא לפי תחושה.',
    icon: <svg viewBox="0 0 24 24" {...S}><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="4.5" /><circle cx="12" cy="12" r="1" /></svg>,
  },
  {
    t: 'ניתוח פרסומים והתאמה',
    d: 'עוקבים אחרי כל מודעה, גוזרים מה עובד ומה בזבוז, ומזיזים את התקציב למה שבאמת מביא לקוחות.',
    icon: <svg viewBox="0 0 24 24" {...S}><path d="M4 19V5" /><path d="M4 19h16" /><path d="M7 16l3.5-4 3 2.5L20 7" /></svg>,
  },
  {
    t: 'מעקב כניסות וניתוח משתמשים',
    d: 'מערכת שמראה מאיפה הגיעו הגולשים, מה הם עשו באתר ואיפה אתם מאבדים אותם — כדי שתדעו מה לשפר.',
    icon: <svg viewBox="0 0 24 24" {...S}><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" /><circle cx="12" cy="12" r="3" /></svg>,
  },
]

const STEPS = [
  { t: 'מכירים', d: 'שיחת היכרות על העסק, הקהל והיעדים שלכם.' },
  { t: 'בונים אסטרטגיה', d: 'תוכנית פרסום, מסרים, ערוצים ותקציב מותאמים לעסק.' },
  { t: 'מפרסמים', d: 'מעלים את הקמפיינים ומחברים את ערוץ הווטסאפ הרשמי.' },
  { t: 'מנתחים ומשפרים', d: 'קוראים את הנתונים, מדווחים לכם ומשפרים כל הזמן.', last: true },
]

const WHY = [
  { c: 'wide', text: <>ווטסאפ <span style={{ color: '#FF7A63', fontWeight: 500 }}>רשמי ומאושר</span> — לא ערוץ אפור שעלול להיחסם</>, icon: <path pathLength={1} d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6z" /> },
  { c: 'wide s2', text: <>החלטות לפי נתונים, לא לפי תחושה</>, icon: <path pathLength={1} d="M4 19V5M4 19h16M7 16l3.5-4 3 2.5L20 7" /> },
  { c: 's3', text: <>דוחות שקופים — אתם רואים בדיוק לאן הולך הכסף</>, icon: <path pathLength={1} d="M14 3H6v18h12V7zM14 3v4h4M9 13h6M9 17h4" /> },
  { c: 's4', text: <>איש קשר אחד שמלווה את כל התהליך</>, icon: <path pathLength={1} d="M4 15v-3a8 8 0 0 1 16 0v3M3 14h4v6H3zM17 14h4v6h-4z" /> },
  { c: 's5', text: <>ואם צריך — אנחנו גם מקימים לכם את האתר והמערכת</>, icon: <path pathLength={1} d="M3 5h18v11H3zM3 16l4 3h10l4-3M9 9l-2 2 2 2M15 9l2 2-2 2" /> },
]

function Cta({ links, dark = false, pad = '0 24px' }: { links: { href: string; label: string }[]; dark?: boolean; pad?: string }) {
  const pillBase: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', minHeight: 54, padding: '0 30px', borderRadius: 1000, fontSize: 17, fontWeight: 500, textDecoration: 'none' }
  return (
    <div className="rv" style={{ display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'center', padding: pad }}>
      {links.map((l, i) => (
        <a key={l.href} className="pill" href={l.href} style={{
          ...pillBase,
          ...(i === 0
            ? (dark ? { background: '#FFFFFF', color: '#14204A' } : { background: '#14204A', color: '#FFFFFF' })
            : (dark ? { background: 'rgba(255,255,255,.12)', color: '#FFFFFF' } : { background: 'transparent', color: '#14204A', boxShadow: 'inset 0 0 0 1.5px #C4CAD8' })),
        }}>{l.label}</a>
      ))}
    </div>
  )
}

export default function MarketingPage() {
  return (
    <div className={'kp ' + rubik.variable} dir="rtl" id="top" style={{ position: 'relative' }}>
      <ServicesRuntime />

      {/* Top nav — over the hero, scrolls away with it */}
      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, zIndex: 20 }}>
        <nav className="glass" aria-label="ניווט ראשי" style={navH}>
          <a href="#top" aria-label="כפול, לראש הדף" style={{ display: 'block' }}><NavLogo /></a>
          <div className="nav-links" style={{ display: 'flex', gap: 2 }}>
            <a className="nav-link" href="#services">מה אנחנו עושים</a>
            <a className="nav-link" href="#whatsapp">ווטסאפ רשמי</a>
            <a className="nav-link" href="#process">התהליך</a>
            <a className="nav-link" href="#why">למה כפול</a>
          </div>
          <a className="pill" href="#contact" style={{ flex: 'none', display: 'inline-flex', alignItems: 'center', minHeight: 44, padding: '0 20px', borderRadius: 1000, background: '#FFFFFF', color: '#14204A', fontSize: 15, fontWeight: 500, textDecoration: 'none' }}>דברו איתנו</a>
        </nav>
      </div>

      {/* Hero */}
      <section style={{ position: 'relative', overflow: 'hidden', background: '#14204A', color: '#FFFFFF', minHeight: 'min(100vh, 860px)', boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>
        <div className="glow" aria-hidden="true" style={{ width: 700, height: 700, left: -180, bottom: -320, background: 'radial-gradient(closest-side, rgba(62,93,179,.7), rgba(62,93,179,0))' }} />
        <div className="glow" aria-hidden="true" style={{ width: 620, height: 620, right: -160, top: -300, background: 'radial-gradient(closest-side, rgba(255,122,99,.14), rgba(255,122,99,0))' }} />
        <svg className="field" viewBox="0 0 1400 760" preserveAspectRatio="xMidYMid slice" fill="none" aria-hidden="true">
          <g transform="translate(700 390) scale(.98)" strokeLinejoin="round">
            <path d="M146.7 174.8A272 272 0 1 0 146.7 -174.8L-146.7 174.8A272 272 0 1 1 -146.7 -174.8Z" stroke="#FFFFFF" strokeOpacity=".035" strokeWidth="100" />
            <path className="run" d="M146.7 174.8A272 272 0 1 0 146.7 -174.8L-146.7 174.8A272 272 0 1 1 -146.7 -174.8Z" stroke="#FF7A63" strokeOpacity=".08" strokeWidth="140" strokeLinecap="round" />
            <path className="run" d="M146.7 174.8A272 272 0 1 0 146.7 -174.8L-146.7 174.8A272 272 0 1 1 -146.7 -174.8Z" stroke="#FF7A63" strokeOpacity=".16" strokeWidth="80" strokeLinecap="round" />
          </g>
        </svg>
        <div style={{ position: 'relative', maxWidth: 900, boxSizing: 'border-box', padding: 'clamp(112px,14vw,140px) 24px clamp(64px,9vw,96px)' }}>
          <p className="fade-in" style={{ margin: '0 0 20px', fontSize: 'clamp(16px,1.6vw,19px)', color: '#FF7A63' }}>כפול מרקטינג · לעסקים ומותגים</p>
          <h1 style={{ margin: 0, fontSize: 'clamp(44px,8vw,96px)', lineHeight: 1.08, fontWeight: 500 }}>
            <span className="hl"><span>שיווק שמביא לקוחות.</span></span>
            <span className="hl second"><span style={{ color: '#FF7A63' }}>לא רק חשיפה.</span></span>
          </h1>
          <p className="fade-in" style={{ margin: '24px auto 0', maxWidth: 640, fontSize: 'clamp(18px,2vw,22px)', lineHeight: 1.5, color: 'rgba(255,255,255,.88)' }}>ווטסאפ רשמי לתפוצה, אסטרטגיית פרסום, ניתוח קמפיינים ומערכת שמראה בדיוק מה עובד — הכל במקום אחד, מול איש קשר אחד.</p>
          <div className="fade-in later" style={{ marginTop: 36, display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'center' }}>
            <a className="pill" href="#contact" style={{ display: 'inline-flex', alignItems: 'center', minHeight: 54, padding: '0 30px', borderRadius: 1000, background: '#FFFFFF', color: '#14204A', fontSize: 17, fontWeight: 500, textDecoration: 'none' }}>קבלו הצעה</a>
            <a className="pill" href={WA} style={{ display: 'inline-flex', alignItems: 'center', minHeight: 54, padding: '0 30px', borderRadius: 1000, background: 'rgba(255,255,255,.12)', color: '#FFFFFF', fontSize: 17, fontWeight: 500, textDecoration: 'none' }}>שלחו לנו וואטסאפ</a>
          </div>
        </div>
      </section>

      {/* Services */}
      <section id="services" style={{ maxWidth: 1080, margin: '0 auto', boxSizing: 'border-box', padding: 'clamp(80px,12vw,152px) 24px clamp(40px,6vw,72px)', textAlign: 'center' }}>
        <Mark center />
        <h2 className="rv" style={{ margin: '0 0 12px', fontSize: 'clamp(32px,5vw,60px)', lineHeight: 1.12, fontWeight: 500 }}>מה אנחנו עושים בשבילכם</h2>
        <p className="rv" style={{ margin: '0 auto', maxWidth: 560, fontSize: 'clamp(17px,1.7vw,20px)' }}>ארבעה חלקים שעובדים ביחד — מהפרסום הראשון ועד הניתוח של כל ליד.</p>
        <ul className="svc">
          {SERVICES.map((s, i) => (
            <li className="rv" style={{ textAlign: 'start' }} key={i}>
              <span className="svc-ic" aria-hidden="true">{s.icon}</span>
              <h3>{s.t}</h3>
              <p>{s.d}</p>
            </li>
          ))}
        </ul>
        <Cta pad="clamp(48px,7vw,72px) 0 0" links={[{ href: '#contact', label: 'קבלו הצעה מותאמת' }, { href: WA, label: 'שלחו לנו וואטסאפ' }]} />
      </section>

      {/* WhatsApp spotlight */}
      <section id="whatsapp" style={{ background: '#14204A', color: '#FFFFFF' }}>
        <div style={{ maxWidth: 1080, margin: '0 auto', boxSizing: 'border-box', padding: 'clamp(88px,13vw,168px) 24px' }}>
          <div style={{ textAlign: 'center' }}>
            <Mark center tone="onDark" />
            <h2 className="rv" style={{ margin: 0, fontSize: 'clamp(32px,5vw,60px)', lineHeight: 1.12, fontWeight: 500 }}>ווטסאפ רשמי,<br /><span style={{ color: '#FF7A63' }}>בלי חסימות</span></h2>
            <p className="rv" style={{ margin: '16px auto 24px', maxWidth: 580, fontSize: 'clamp(17px,1.7vw,20px)', color: 'rgba(255,255,255,.88)' }}>הערוץ שהלקוחות שלכם הכי קוראים — עכשיו בצורה חוקית ומאושרת. אנחנו מחברים אתכם לחשבון WhatsApp Business רשמי ומנהלים בשבילכם את התפוצה.</p>
            <a className="rv pill" href={WA} aria-label="וואטסאפ 053-5035770" style={{ display: 'inline-flex', alignItems: 'center', gap: 10, minHeight: 54, padding: '0 26px', borderRadius: 1000, background: '#0F7F43', color: '#FFFFFF', fontSize: 18, fontWeight: 500, textDecoration: 'none' }}><WaIcon /><span dir="ltr">053-5035770</span></a>
          </div>
          <ul className="feat">
            <li className="rv late wide">
              <svg className="feat-icon" viewBox="0 0 24 24" aria-hidden="true"><path pathLength={1} d="M21 11.5a8.5 8.5 0 0 1-12.4 7.5L3 20l1.1-5.3A8.5 8.5 0 1 1 21 11.5z" /></svg>
              חשבון מאומת עם הסימון הרשמי
            </li>
            <li className="rv late wide s2">
              <svg className="feat-icon" viewBox="0 0 24 24" aria-hidden="true"><path pathLength={1} d="M4 15v-3a8 8 0 0 1 16 0v3" /><path pathLength={1} d="M3 14h4v6H3zM17 14h4v6h-4z" /></svg>
              שליחת תפוצה לאלפי לקוחות בלחיצה
            </li>
            <li className="rv late wide s3">
              <svg className="feat-icon" viewBox="0 0 24 24" aria-hidden="true"><path pathLength={1} d="M4 19V5M4 19h16M7 16l3.5-4 3 2.5L20 7" /></svg>
              דוח פתיחות וקליקים על כל הודעה
            </li>
            <li className="rv late wide s4">
              <svg className="feat-icon" viewBox="0 0 24 24" aria-hidden="true"><path pathLength={1} d="M3 5h18v14H3z" /><path pathLength={1} d="M3 7l9 6 9-6" /></svg>
              ניהול רשימת התפוצה והסרות אוטומטית
            </li>
          </ul>
          <Cta dark pad="clamp(48px,7vw,72px) 0 0" links={[{ href: '#contact', label: 'אני רוצה ערוץ ווטסאפ רשמי' }, { href: '#process', label: 'איך זה עובד' }]} />
        </div>
      </section>

      {/* Process */}
      <section id="process" style={{ maxWidth: 1080, margin: '0 auto', boxSizing: 'border-box', padding: 'clamp(72px,11vw,136px) 24px clamp(88px,13vw,168px)' }}>
        <div className="split">
          <div className="split-head">
            <Mark />
            <h2 className="rv" style={{ margin: 0, fontSize: 'clamp(32px,5vw,60px)', lineHeight: 1.12, fontWeight: 500 }}>צעד אחר צעד,<br />ביחד</h2>
          </div>
          <div className="split-body tl-wrap">
            <div className="tl-track" aria-hidden="true"><div className="tl-fill" /></div>
            <ol style={{ margin: 0, padding: 0, listStyle: 'none' }}>
              {STEPS.map((s, i) => (
                <li className={'tl' + (s.last ? ' last' : '')} key={i}>
                  <span className="tl-node" aria-hidden="true" />
                  <h3 style={{ margin: '0 0 6px', fontSize: 'clamp(22px,2.4vw,28px)', lineHeight: 1.25, fontWeight: 500 }}>{s.t}</h3>
                  <p style={{ margin: 0, fontSize: 'clamp(17px,1.7vw,20px)' }}>{s.d}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
        <Cta pad="clamp(40px,6vw,64px) 0 0" links={[{ href: '#contact', label: 'בואו נתחיל בשיחת היכרות' }, { href: WA, label: 'שלחו לנו וואטסאפ' }]} />
      </section>

      {/* Why Kafool */}
      <section id="why" style={{ background: '#14204A', color: '#FFFFFF' }}>
        <div style={{ maxWidth: 1080, margin: '0 auto', boxSizing: 'border-box', padding: 'clamp(88px,13vw,168px) 24px' }}>
          <div style={{ textAlign: 'center' }}>
            <Mark center tone="onDark" />
            <h2 className="rv" style={{ margin: 0, fontSize: 'clamp(32px,5vw,60px)', lineHeight: 1.12, fontWeight: 500 }}>למה דווקא כפול</h2>
          </div>
          <ul className="feat">
            {WHY.map((w, i) => (
              <li className={'rv late ' + w.c} key={i}>
                <svg className="feat-icon" viewBox="0 0 24 24" aria-hidden="true">{w.icon}</svg>
                {w.text}
              </li>
            ))}
          </ul>
          <Cta dark pad="clamp(48px,7vw,72px) 0 0" links={[{ href: '#contact', label: 'דברו איתנו' }, { href: '/websites', label: 'אנחנו גם בונים אתרים ומערכות' }]} />
        </div>
      </section>

      {/* Contact */}
      <section id="contact" style={{ position: 'relative', overflow: 'hidden', background: '#14204A', color: '#FFFFFF' }}>
        <svg className="field" viewBox="0 0 1400 700" preserveAspectRatio="xMidYMid slice" fill="none" aria-hidden="true">
          <g transform="translate(700 360) scale(.9)" strokeLinejoin="round">
            <path d="M146.7 174.8A272 272 0 1 0 146.7 -174.8L-146.7 174.8A272 272 0 1 1 -146.7 -174.8Z" stroke="#FFFFFF" strokeOpacity=".03" strokeWidth="100" />
          </g>
        </svg>
        <div style={{ position: 'relative', maxWidth: 1080, margin: '0 auto', boxSizing: 'border-box', padding: 'clamp(80px,12vw,152px) 24px clamp(48px,7vw,80px)' }}>
          <div className="split">
            <div className="split-head rv">
              <Mark tone="onDark" />
              <h2 style={{ margin: 0, fontSize: 'clamp(32px,5vw,60px)', lineHeight: 1.12, fontWeight: 500 }}>נגדיל ביחד<br /><span style={{ color: '#FF7A63' }}>את העסק שלכם?</span></h2>
              <p style={{ margin: '16px 0 28px', fontSize: 'clamp(17px,1.7vw,20px)', color: 'rgba(255,255,255,.88)' }}>ספרו לנו על העסק ומה אתם רוצים להשיג, ונחזור אליכם.</p>
              <a className="pill" href={WA} aria-label="וואטסאפ 053-5035770" style={{ display: 'inline-flex', alignItems: 'center', gap: 10, minHeight: 54, padding: '0 26px', borderRadius: 1000, background: '#0F7F43', color: '#FFFFFF', fontSize: 18, fontWeight: 500, textDecoration: 'none' }}><WaIcon /><span dir="ltr">053-5035770</span></a>
            </div>
            <BizContact source="marketing" orgLabel="שם העסק ומה אתם רוצים לשווק" submitLabel="קדימה, אני רוצה יותר לקוחות >" />
          </div>
          <footer style={{ marginTop: 'clamp(48px,7vw,80px)', display: 'flex', flexWrap: 'wrap', gap: '4px 24px', alignItems: 'center', justifyContent: 'space-between', fontSize: 15, color: 'rgba(255,255,255,.78)' }}>
            <div>כפול בהשפעה. כפול בתוצאה.</div>
            <a href="mailto:admin@kafool.com" style={{ display: 'inline-flex', alignItems: 'center', minHeight: 44 }}>admin@kafool.com</a>
          </footer>
          <SiteFooterLinks />
        </div>
      </section>
    </div>
  )
}
