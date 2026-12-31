import type { Metadata } from 'next'
import { Rubik } from 'next/font/google'
import Image from 'next/image'
import '../services/services.css'
import '../marketing/marketing.css'
import './websites.css'
import { Mark, NavLogo, WaIcon } from '../services/_svg'
import ServicesRuntime from '../services/ServicesRuntime'
import BizContact from '../marketing/BizContact'
import SiteFooterLinks from '@/components/site/SiteFooterLinks'

const rubik = Rubik({ subsets: ['hebrew', 'latin'], weight: ['400', '500'], display: 'swap', variable: '--font-services-rubik' })

const WA = 'https://wa.me/972535035770?text=' + encodeURIComponent('שלום, אני רוצה לשמוע על בניית אתרים ומערכות בכפול.')

export const metadata: Metadata = {
  title: 'כפול בניית אתרים ומערכות — תיק עבודות',
  description: 'אתרי תדמית, דפי נחיתה, חנויות אונליין ומערכות ניהול מותאמות אישית. תיק העבודות של כפול ובנייה מקצה לקצה לעסקים ומותגים.',
}

const navH: React.CSSProperties = { boxSizing: 'border-box', width: 'min(1040px, calc(100% - 32px))', margin: '16px auto 0', padding: '7px 20px 7px 7px', borderRadius: 1000, color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }

const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const

// ─── תיק העבודות ───────────────────────────────────────────────────────────
// להוספת פרויקט: שורה חדשה כאן. `img` הוא נתיב לתמונה ב-public/ (יחס 4/3 מומלץ);
// בלי `img` הכרטיס מציג רקע ממותג עם סמל הלולאה. `href` הוא קישור לאתר החי.
type Project = { title: string; sub: string; href: string; img?: string; w?: number; h?: number }
const PROJECTS: Project[] = [
  { title: 'פלטפורמת כפול', sub: 'מערכת גיוס, סליקה וניהול קמפיינים מקצה לקצה', href: 'https://www.kafool.com' },
  { title: 'בית חב״ד ענב', sub: 'אתר קמפיין — משכן קבע', href: 'https://www.kafool.com/einav', img: '/marketing/einav.jpg', w: 1600, h: 900 },
  { title: 'בית חב״ד סקיה', sub: 'אתר קמפיין — שותפות קבע', href: 'https://www.kafool.com/skaya', img: '/marketing/skaya.jpg', w: 750, h: 480 },
  { title: 'בית חב״ד שירגאו', sub: 'אתר קמפיין — קניית השטח', href: 'https://www.kafool.com/ogen', img: '/marketing/ogen.jpg', w: 1600, h: 1024 },
]

// אתרים שבנינו, עם הדמיה במחשב ובטלפון. צילומים: public/marketing/sites/<key>-desktop.jpg (1600×1000), <key>-phone.jpg (640×1385)
const SITES = [
  { key: 'moshiach-office', title: 'משיח אופיס', kind: 'אתר תוכן ופעילות', sub: 'מרכז הפקות לשלוחים: סרטונים, ערכות, אירועים וחומרי פרסום, מוכנים לשימוש בכל קהילה.', href: 'https://moshiach-office.co.il' },
  { key: 'maatana', title: 'מתנה עם ערך', kind: 'דף מכירה למוצר', sub: 'מתקן מפתחות 770 עם הקדשה ולוגו בהתאמה אישית, מהצגת המוצר ועד העיצוב וההזמנה.', href: 'https://maatana.co.il' },
  { key: 'mitkonenim', title: 'מדרשת הגאולה', kind: 'אתר לימוד ושידורים', sub: 'שידור חי שבועי, מערכי שיעור לפרשה, מראות קודש ושאלות ותשובות, במקום אחד.', href: 'https://mitkonenim.co.il' },
]

const BUILD = [
  { t: 'אתרי תדמית', d: 'נוכחות דיגיטלית מקצועית שמשדרת אמינות ומביאה פניות.', icon: <svg viewBox="0 0 24 24" {...S}><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 9h18M7 6.5h.01" /></svg> },
  { t: 'דפי נחיתה ומכירה', d: 'דף ממוקד להמרה אחת — ליד, רכישה או הרשמה — בלי הסחות.', icon: <svg viewBox="0 0 24 24" {...S}><path d="M12 3v12M8 11l4 4 4-4" /><path d="M5 20h14" /></svg> },
  { t: 'חנויות אונליין', d: 'מכירה, סליקה וניהול מלאי — הכל ישירות באתר שלכם.', icon: <svg viewBox="0 0 24 24" {...S}><path d="M6 6h15l-1.5 9h-12z" /><circle cx="9" cy="20" r="1.4" /><circle cx="18" cy="20" r="1.4" /><path d="M6 6 5 3H3" /></svg> },
  { t: 'מערכות ניהול מותאמות', d: 'כלי פנימי שבנוי בדיוק לתהליך העבודה שלכם — לא תבנית גנרית.', icon: <svg viewBox="0 0 24 24" {...S}><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 9h18M8 13h8M8 16.5h5" /></svg> },
]

const STEPS = [
  { t: 'אפיון', d: 'מבינים מה האתר או המערכת צריכים לעשות, ולמי.' },
  { t: 'עיצוב', d: 'בונים מסך-מסך לפי המותג שלכם, עד שזה מרגיש נכון.' },
  { t: 'פיתוח', d: 'כותבים קוד מהיר, נקי ונגיש שעובד בכל מכשיר.' },
  { t: 'עלייה לאוויר וליווי', d: 'משיקים, מחברים דומיין ונשארים איתכם לתמיכה.', last: true },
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

const GoArrow = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M7 17 17 7M8 7h9v9" /></svg>

export default function WebsitesPage() {
  return (
    <div className={'kp ' + rubik.variable} dir="rtl" id="top" style={{ position: 'relative' }}>
      <ServicesRuntime />

      {/* Top nav */}
      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, zIndex: 20 }}>
        <nav className="glass" aria-label="ניווט ראשי" style={navH}>
          <a href="#top" aria-label="כפול, לראש הדף" style={{ display: 'block' }}><NavLogo /></a>
          <div className="nav-links" style={{ display: 'flex', gap: 2 }}>
            <a className="nav-link" href="#work">תיק עבודות</a>
            <a className="nav-link" href="#build">מה אנחנו בונים</a>
            <a className="nav-link" href="#process">התהליך</a>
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
          <p className="fade-in" style={{ margin: '0 0 20px', fontSize: 'clamp(16px,1.6vw,19px)', color: '#FF7A63' }}>כפול בניית אתרים ומערכות</p>
          <h1 style={{ margin: 0, fontSize: 'clamp(44px,8vw,96px)', lineHeight: 1.08, fontWeight: 500 }}>
            <span className="hl"><span>אתרים ומערכות</span></span>
            <span className="hl second"><span style={{ color: '#FF7A63' }}>שעובדים בשבילכם.</span></span>
          </h1>
          <p className="fade-in" style={{ margin: '24px auto 0', maxWidth: 640, fontSize: 'clamp(18px,2vw,22px)', lineHeight: 1.5, color: 'rgba(255,255,255,.88)' }}>מאתר תדמית ועד מערכת ניהול שלמה — אנחנו בונים לכם כלי דיגיטלי מהיר, מעוצב ונגיש, מקצה לקצה.</p>
          <div className="fade-in later" style={{ marginTop: 36, display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'center' }}>
            <a className="pill" href="#work" style={{ display: 'inline-flex', alignItems: 'center', minHeight: 54, padding: '0 30px', borderRadius: 1000, background: '#FFFFFF', color: '#14204A', fontSize: 17, fontWeight: 500, textDecoration: 'none' }}>לתיק העבודות</a>
            <a className="pill" href={WA} style={{ display: 'inline-flex', alignItems: 'center', minHeight: 54, padding: '0 30px', borderRadius: 1000, background: 'rgba(255,255,255,.12)', color: '#FFFFFF', fontSize: 17, fontWeight: 500, textDecoration: 'none' }}>שלחו לנו וואטסאפ</a>
          </div>
        </div>
      </section>

      {/* Portfolio */}
      <section id="work" style={{ maxWidth: 1080, margin: '0 auto', boxSizing: 'border-box', padding: 'clamp(80px,12vw,152px) 24px clamp(40px,6vw,72px)', textAlign: 'center' }}>
        <Mark center />
        <h2 className="rv" style={{ margin: '0 0 12px', fontSize: 'clamp(32px,5vw,60px)', lineHeight: 1.12, fontWeight: 500 }}>תיק העבודות שלנו</h2>
        <p className="rv" style={{ margin: '0 auto', maxWidth: 560, fontSize: 'clamp(17px,1.7vw,20px)' }}>אתרים ומערכות שבנינו ללקוחות שלנו. לחצו כדי לראות אותם באוויר.</p>
        <div className="ws">
          {SITES.map(p => (
            <a className="rv ws-card" href={p.href} target="_blank" rel="noopener noreferrer" key={p.key}>
              <span className="ws-mock">
                <span className="ws-lap"><Image src={`/marketing/sites/${p.key}-desktop.jpg`} width={1600} height={1000} alt={`האתר של ${p.title} במחשב`} sizes="(max-width: 860px) 86vw, 580px" /></span>
                <span className="ws-ph"><Image src={`/marketing/sites/${p.key}-phone.jpg`} width={640} height={1385} alt={`האתר של ${p.title} בטלפון`} sizes="(max-width: 860px) 24vw, 150px" /></span>
              </span>
              <span className="ws-text">
                <small>{p.kind}</small>
                <b>{p.title}</b>
                <span>{p.sub}</span>
                <span className="ws-go">לאתר החי <GoArrow /></span>
              </span>
            </a>
          ))}
        </div>
        <h3 className="rv ws-more">ועוד: המערכת שלנו ודפי גיוס</h3>
        <div className="wp">
          {PROJECTS.map((p, i) => (
            <a className="rv wp-card" href={p.href} target="_blank" rel="noopener noreferrer" style={{ '--d': `${(i % 3) * 60}ms` } as React.CSSProperties} key={p.href}>
              <span className="wp-im">
                {p.img
                  ? <Image src={p.img} width={p.w || 1200} height={p.h || 900} alt={'תצוגה של ' + p.title} sizes="(max-width: 560px) 100vw, (max-width: 860px) 50vw, 340px" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                  : <span className="wp-ph" aria-hidden="true"><svg viewBox="-700 -340 1400 680" fill="none"><path d="M146.7 174.8A272 272 0 1 0 146.7 -174.8L-146.7 174.8A272 272 0 1 1 -146.7 -174.8Z" stroke="#FFFFFF" strokeOpacity=".5" strokeWidth="120" strokeLinejoin="round" /></svg></span>}
              </span>
              <span className="wp-cap">
                <span><b>{p.title}</b><small>{p.sub}</small></span>
                <span className="wp-go" aria-hidden="true"><GoArrow /></span>
              </span>
            </a>
          ))}
        </div>
        <Cta pad="clamp(48px,7vw,72px) 0 0" links={[{ href: '#contact', label: 'רוצים אתר כזה? דברו איתנו' }, { href: WA, label: 'שלחו לנו וואטסאפ' }]} />
      </section>

      {/* What we build */}
      <section id="build" style={{ background: '#14204A', color: '#FFFFFF' }}>
        <div style={{ maxWidth: 1080, margin: '0 auto', boxSizing: 'border-box', padding: 'clamp(88px,13vw,168px) 24px' }}>
          <div style={{ textAlign: 'center' }}>
            <Mark center tone="onDark" />
            <h2 className="rv" style={{ margin: 0, fontSize: 'clamp(32px,5vw,60px)', lineHeight: 1.12, fontWeight: 500 }}>מה אנחנו בונים</h2>
          </div>
          <ul className="svc" style={{ marginTop: 'clamp(40px,6vw,64px)' }}>
            {BUILD.map((b, i) => (
              <li className="rv" style={{ textAlign: 'start', background: 'rgba(255,255,255,.07)', boxShadow: 'none' }} key={i}>
                <span className="svc-ic" aria-hidden="true" style={{ background: 'rgba(255,122,99,.16)', color: '#FF7A63' }}>{b.icon}</span>
                <h3 style={{ color: '#FFFFFF' }}>{b.t}</h3>
                <p style={{ color: 'rgba(255,255,255,.82)' }}>{b.d}</p>
              </li>
            ))}
          </ul>
          <Cta dark pad="clamp(48px,7vw,72px) 0 0" links={[{ href: '#contact', label: 'ספרו לנו מה תרצו לבנות' }, { href: '/marketing', label: 'צריכים גם שיווק? כפול מרקטינג' }]} />
        </div>
      </section>

      {/* Process */}
      <section id="process" style={{ maxWidth: 1080, margin: '0 auto', boxSizing: 'border-box', padding: 'clamp(72px,11vw,136px) 24px clamp(88px,13vw,168px)' }}>
        <div className="split">
          <div className="split-head">
            <Mark />
            <h2 className="rv" style={{ margin: 0, fontSize: 'clamp(32px,5vw,60px)', lineHeight: 1.12, fontWeight: 500 }}>איך זה<br />נבנה</h2>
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
        <Cta pad="clamp(40px,6vw,64px) 0 0" links={[{ href: '#contact', label: 'בואו נתחיל באפיון' }, { href: WA, label: 'שלחו לנו וואטסאפ' }]} />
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
              <h2 style={{ margin: 0, fontSize: 'clamp(32px,5vw,60px)', lineHeight: 1.12, fontWeight: 500 }}>יש לכם רעיון<br /><span style={{ color: '#FF7A63' }}>לאתר או מערכת?</span></h2>
              <p style={{ margin: '16px 0 28px', fontSize: 'clamp(17px,1.7vw,20px)', color: 'rgba(255,255,255,.88)' }}>ספרו לנו מה אתם צריכים, ונחזור אליכם עם הצעה.</p>
              <a className="pill" href={WA} aria-label="וואטסאפ 053-5035770" style={{ display: 'inline-flex', alignItems: 'center', gap: 10, minHeight: 54, padding: '0 26px', borderRadius: 1000, background: '#0F7F43', color: '#FFFFFF', fontSize: 18, fontWeight: 500, textDecoration: 'none' }}><WaIcon /><span dir="ltr">053-5035770</span></a>
            </div>
            <BizContact source="websites" orgLabel="שם העסק ומה תרצו לבנות" submitLabel="קדימה, בואו נבנה >" />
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
