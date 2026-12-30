import type { Metadata } from 'next'
import { Noto_Sans_Hebrew } from 'next/font/google'
import Image from 'next/image'
import './services.css'
import { Mark, NavLogo, WaIcon } from './_svg'
import Quiz from './Quiz'
import ContactForm from './ContactForm'
import ServicesRuntime from './ServicesRuntime'
import SiteFooterLinks from '@/components/site/SiteFooterLinks'

const noto = Noto_Sans_Hebrew({ subsets: ['hebrew', 'latin'], weight: ['400', '500', '600', '700', '800'], display: 'swap', variable: '--font-services' })

const WA = 'https://wa.me/972535035770?text=' + encodeURIComponent('שלום, אני רוצה לשמוע על שירות הקמפיין המלא של כפול.')

export const metadata: Metadata = {
  title: 'שירות קמפיין מלא — כפול',
  description: 'עיצוב, כתיבה, אסטרטגיה, דף גיוס וליווי צמוד. שירות קמפיין מלא למוסדות ועמותות, מול בן אדם אחד. בדקו כמה הקמפיין שלכם מוכן.',
}

const navH: React.CSSProperties = { boxSizing: 'border-box', width: 'min(1040px, calc(100% - 32px))', margin: '16px auto 0', padding: '7px 20px 7px 7px', borderRadius: 1000, color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }

const pillBase: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 10, minHeight: 54, padding: '0 30px', borderRadius: 1000, fontSize: 17, fontWeight: 600, textDecoration: 'none' }

// The chosen primary button: an arrow that slides forward (to the left, RTL) on hover.
function Arrow() {
  return <svg className="ar" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6" /></svg>
}

// Mid-page jump buttons between sections, so a reader never has to scroll back
// up to find the next step.
function Cta({ links, dark = false, pad = '0 24px' }: { links: { href: string; label: string }[]; dark?: boolean; pad?: string }) {
  return (
    <div className="rv" style={{ display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'center', padding: pad }}>
      {links.map((l, i) => (
        <a key={l.href} className="pill" href={l.href} style={{
          ...pillBase,
          ...(i === 0
            ? (dark ? { background: '#FFFFFF', color: '#14204A' } : { background: '#14204A', color: '#FFFFFF' })
            : (dark ? { background: 'rgba(255,255,255,.12)', color: '#FFFFFF' } : { background: 'transparent', color: '#14204A', boxShadow: 'inset 0 0 0 1.5px #C4CAD8' })),
        }}>{l.label}{i === 0 && <Arrow />}</a>
      ))}
    </div>
  )
}

export default function ServicesPage() {
  return (
    <div className={'kp ' + noto.variable} dir="rtl" id="top" style={{ position: 'relative' }}>
      <ServicesRuntime />

      {/* Top nav — sits over the hero and scrolls away with it */}
      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, zIndex: 20 }}>
        <nav className="glass" aria-label="ניווט ראשי" style={navH}>
          <a href="#top" aria-label="כפול, לראש הדף" style={{ display: 'flex', alignItems: 'center', minHeight: 44 }}><NavLogo /></a>
          <div className="nav-links" style={{ display: 'flex', gap: 2 }}>
            <a className="nav-link" href="#campaigns">קמפיינים</a>
            <a className="nav-link" href="#steps">התהליך</a>
            <a className="nav-link" href="#system">המערכת</a>
            <a className="nav-link" href="#check">בדיקת מוכנות</a>
            <a className="nav-link" href="#prices">מחירים</a>
          </div>
          <a className="pill" href="#contact" style={{ flex: 'none', display: 'inline-flex', alignItems: 'center', minHeight: 44, padding: '0 20px', borderRadius: 1000, background: '#FFFFFF', color: '#14204A', fontSize: 15, fontWeight: 600, textDecoration: 'none' }}>דברו איתנו</a>
        </nav>
      </div>

      {/* Hero */}
      <section style={{ position: 'relative', overflow: 'hidden', background: '#14204A', color: '#FFFFFF', minHeight: 'min(100vh, 860px)', boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>
        <div className="glow" aria-hidden="true" style={{ width: 700, height: 700, left: -180, bottom: -320, background: 'radial-gradient(closest-side, rgba(62,93,179,.7), rgba(62,93,179,0))' }} />
        <div className="glow" aria-hidden="true" style={{ width: 620, height: 620, right: -160, top: -300, background: 'radial-gradient(closest-side, rgba(255,122,99,.14), rgba(255,122,99,0))' }} />
        <svg className="field" viewBox="0 0 1400 760" preserveAspectRatio="xMidYMid slice" fill="none" aria-hidden="true">
          {/* No SVG blur here: re-blurring a moving stroke every frame is what made
              the page stutter. Two stacked soft strokes give a similar glow. */}
          <g transform="translate(700 390) scale(.98)" strokeLinejoin="round">
            <path d="M146.7 174.8A272 272 0 1 0 146.7 -174.8L-146.7 174.8A272 272 0 1 1 -146.7 -174.8Z" stroke="#FFFFFF" strokeOpacity=".035" strokeWidth="100" />
            <path className="run" d="M146.7 174.8A272 272 0 1 0 146.7 -174.8L-146.7 174.8A272 272 0 1 1 -146.7 -174.8Z" stroke="#FF7A63" strokeOpacity=".08" strokeWidth="140" strokeLinecap="round" />
            <path className="run" d="M146.7 174.8A272 272 0 1 0 146.7 -174.8L-146.7 174.8A272 272 0 1 1 -146.7 -174.8Z" stroke="#FF7A63" strokeOpacity=".16" strokeWidth="80" strokeLinecap="round" />
          </g>
        </svg>
        <div style={{ position: 'relative', maxWidth: 880, boxSizing: 'border-box', padding: 'clamp(112px,14vw,140px) 24px clamp(64px,9vw,96px)' }}>
          <p className="fade-in" style={{ margin: '0 0 20px', fontSize: 'clamp(16px,1.6vw,19px)', color: '#FF7A63' }}>שירות קמפיין מלא למוסדות ועמותות</p>
          <h1 style={{ margin: 0, fontSize: 'clamp(44px,8vw,96px)', lineHeight: 1.08, fontWeight: 700 }}>
            <span className="hl"><span>כל הקמפיין.</span></span>
            <span className="hl second"><span style={{ color: '#FF7A63' }}>מול בן אדם אחד.</span></span>
          </h1>
          <p className="fade-in" style={{ margin: '24px auto 0', maxWidth: 600, fontSize: 'clamp(18px,2vw,22px)', lineHeight: 1.5, color: 'rgba(255,255,255,.88)' }}>עיצוב, כתיבה, אסטרטגיה, דף גיוס וליווי צמוד. אנחנו לוקחים איתכם את הקמפיין צעד אחר צעד עד הסוף.</p>
          <div className="fade-in later" style={{ marginTop: 36, display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'center' }}>
            <a className="pill" href="#prices" style={{ display: 'inline-flex', alignItems: 'center', minHeight: 54, padding: '0 30px', borderRadius: 1000, gap: 10, background: '#FFFFFF', color: '#14204A', fontSize: 17, fontWeight: 600, textDecoration: 'none' }}>לשירותים ולמחירים<Arrow /></a>
            <a className="pill" href={WA} style={{ display: 'inline-flex', alignItems: 'center', minHeight: 54, padding: '0 30px', borderRadius: 1000, background: 'rgba(255,255,255,.12)', color: '#FFFFFF', fontSize: 17, fontWeight: 600, textDecoration: 'none' }}>שלחו לנו וואטסאפ</a>
          </div>
        </div>
      </section>

      {/* Campaigns */}
      <div className="band band-tint">
      <section id="campaigns" aria-label="קמפיינים שליווינו" style={{ maxWidth: 1080, margin: '0 auto', boxSizing: 'border-box', padding: 'clamp(80px,12vw,152px) 24px clamp(72px,10vw,120px)', textAlign: 'center' }}>
        <Mark center />
        <h2 className="rv" style={{ margin: '0 0 clamp(40px,6vw,72px)', fontSize: 'clamp(32px,5vw,60px)', lineHeight: 1.12, fontWeight: 700 }}>קמפיינים שעשינו ביחד</h2>
        <div className="camps">
          {[
            { href: 'https://www.kafool.com/einav', img: '/marketing/einav.jpg', w: 1600, h: 900, title: 'לבנה שבונה בית', sub: 'משכן קבע לבית חב״ד ענב', bg: '#14204A', cls: 'rv' },
            { href: 'https://www.kafool.com/skaya', img: '/marketing/skaya.jpg', w: 750, h: 480, title: 'חותמים לשנה טובה', sub: 'שותפות קבע בבית חב״ד סקיה, אור יהודה', bg: '#3E5DB3', cls: 'rv d1' },
            { href: 'https://www.kafool.com/ogen', img: '/marketing/ogen.jpg', w: 1600, h: 1024, title: 'קובעים עוגן בשירגאו', sub: 'קונים את השטח לבית חב״ד בשירגאו', bg: '#E0573F', cls: 'rv d2' },
          ].map((c) => (
            <div className={c.cls} key={c.href}>
              <a className="card camp" href={c.href} style={{ background: c.bg }}>
                <span style={{ display: 'block', overflow: 'hidden' }}>
                  <Image src={c.img} width={c.w} height={c.h} alt={'הבאנר של הקמפיין ' + c.title} sizes="(max-width: 640px) 100vw, 340px" style={{ display: 'block', width: '100%', height: 'auto' }} />
                </span>
                <span className="cap">
                  <span><b>{c.title}</b><small>{c.sub}</small></span>
                  <span className="go" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M7 17 17 7M8 7h9v9" /></svg></span>
                </span>
              </a>
            </div>
          ))}
        </div>
        <Cta pad="clamp(48px,7vw,72px) 0 0" links={[{ href: '#check', label: 'כמה הקמפיין שלכם מוכן? לבדיקה' }, { href: '#prices', label: 'לשירותים ולמחירים' }]} />
      </section>
      </div>

      {/* Photo band — what the donor actually sees */}
      <section className="photo-band" aria-label="דף הגיוס בטלפון של התורם">
        <Image src="/marketing/phone-ogen-office.jpg" alt="יד מחזיקה טלפון עם דף הגיוס של הקמפיין קובעים עוגן בשירגאו" fill sizes="(max-width: 899px) 180vw, 100vw" style={{ objectFit: 'cover', objectPosition: '9% center' }} />
        <div className="photo-shade" aria-hidden="true" />
        <div className="photo-copy rv">
          <p style={{ margin: '0 0 14px', fontSize: 'clamp(15px,1.5vw,18px)', color: '#FF7A63', fontWeight: 600 }}>ככה זה נראה אצל התורם</p>
          <h2 style={{ margin: 0, fontSize: 'clamp(30px,4.4vw,54px)', lineHeight: 1.12, fontWeight: 700 }}>דף אחד ברור.<br />תרומה בשלוש לחיצות.</h2>
          <p style={{ margin: '18px 0 0', maxWidth: 440, fontSize: 'clamp(17px,1.7vw,20px)', lineHeight: 1.55, color: 'rgba(255,255,255,.9)' }}>התורם בוחר סכום, משלם בביט או באשראי, ומקבל אישור מיד. אתם רואים כל תרומה בזמן אמת.</p>
          <div className="photo-stats">
            <div><b>3</b><span>לחיצות לתרומה</span></div>
            <div><b>0%</b><span>עמלה למערכת</span></div>
            <div><b>24/7</b><span>מעקב חי</span></div>
          </div>
        </div>
      </section>

      {/* Steps */}
      <div className="band band-white">
      <section id="steps" style={{ maxWidth: 1080, margin: '0 auto', boxSizing: 'border-box', padding: 'clamp(72px,11vw,136px) 24px clamp(88px,13vw,168px)' }}>
        <div className="split">
          <div className="split-head">
            <Mark />
            <h2 className="rv" style={{ margin: 0, fontSize: 'clamp(32px,5vw,60px)', lineHeight: 1.12, fontWeight: 700 }}>צעד אחר צעד,<br />ביחד</h2>
            <div className="rv d1 steps-photo">
              <Image src="/marketing/hero-3.jpg" alt="ידיים של צוות נפגשות מעל שולחן עבודה" fill sizes="(max-width: 900px) 100vw, 400px" style={{ objectFit: 'cover', objectPosition: '45% 40%' }} />
            </div>
          </div>
          <div className="split-body tl-wrap">
            <div className="tl-track" aria-hidden="true"><div className="tl-fill" /></div>
            <ol style={{ margin: 0, padding: 0, listStyle: 'none' }}>
              {[
                { t: 'מכירים', d: 'שיחת זום היכרות על המוסד והקמפיין.' },
                { t: 'מתכננים', d: 'אסטרטגיה, יעד גיוס ולוח זמנים לפרסומים.' },
                { t: 'מייצרים', d: 'כותבים, מעצבים ומקימים את דף הגיוס.' },
                { t: 'מלווים', d: 'נשארים איתכם לאורך הקמפיין ומנתחים כל מהלך.', last: true },
              ].map((s, i) => (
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
      </div>

      {/* System */}
      <section id="system" style={{ background: '#14204A', color: '#FFFFFF' }}>
        <div style={{ maxWidth: 1080, margin: '0 auto', boxSizing: 'border-box', padding: 'clamp(88px,13vw,168px) 24px' }}>
          <div style={{ textAlign: 'center' }}>
            <Mark center tone="onDark" />
            <h2 className="rv" style={{ margin: 0, fontSize: 'clamp(32px,5vw,60px)', lineHeight: 1.12, fontWeight: 700 }}>כל קמפיין רץ<br />על פלטפורמת כפול</h2>
          </div>
          <ul className="feat">
            <li className="rv late wide">
              <svg className="feat-icon" viewBox="0 0 24 24" aria-hidden="true"><path pathLength={1} d="M19 5 5 19" /><circle pathLength={1} cx="7" cy="7" r="2.5" /><circle pathLength={1} cx="17" cy="17" r="2.5" /></svg>
              <span style={{ color: '#FF7A63', fontWeight: 500 }}>0%</span> עמלות סליקה למערכת כפול
            </li>
            <li className="rv late wide s2">
              <svg className="feat-icon" viewBox="0 0 24 24" aria-hidden="true"><circle pathLength={1} cx="12" cy="5" r="2" /><path pathLength={1} d="M5 9.5h14" /><path pathLength={1} d="M12 9.5V14" /><path pathLength={1} d="m12 14-3 7" /><path pathLength={1} d="m12 14 3 7" /></svg>
              אתר מזמין ונגיש
            </li>
            <li className="rv late s3">
              <svg className="feat-icon" viewBox="0 0 24 24" aria-hidden="true"><path pathLength={1} d="M3 12h4l3-8 4 16 3-8h4" /></svg>
              מערכת ניטור ומעקב אחרי תרומות שלא הושלמו
            </li>
            <li className="rv late s4">
              <svg className="feat-icon" viewBox="0 0 24 24" aria-hidden="true"><path pathLength={1} d="M6 9a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8" /><path pathLength={1} d="M10 21a2 2 0 0 0 4 0" /></svg>
              שליחת תזכורת אוטומטית לתורם שלא השלים את התרומה
            </li>
            <li className="rv late s5">
              <svg className="feat-icon" viewBox="0 0 24 24" aria-hidden="true"><path pathLength={1} d="M14 3H6v18h12V7z" /><path pathLength={1} d="M14 3v4h4" /><path pathLength={1} d="m9 14 2 2 4-4" /></svg>
              שליחת אישור תרומה מסודר לאחר השלמת תרומה
            </li>
          </ul>
          <Cta dark pad="clamp(48px,7vw,72px) 0 0" links={[{ href: '#check', label: 'לבדיקת המוכנות שלכם' }, { href: '#prices', label: 'מה כלול וכמה זה עולה' }]} />
        </div>
      </section>

      {/* Readiness check */}
      <div className="band band-blue">
      <section id="check" style={{ maxWidth: 1080, margin: '0 auto', boxSizing: 'border-box', padding: 'clamp(88px,13vw,168px) 24px clamp(88px,13vw,152px)', textAlign: 'center' }}>
        <Mark center />
        <h2 className="rv" style={{ margin: 0, fontSize: 'clamp(32px,5vw,60px)', lineHeight: 1.12, fontWeight: 700 }}>כמה הקמפיין שלכם<br />באמת מוכן?</h2>
        <p className="rv" style={{ margin: '16px auto 0', maxWidth: 560, fontSize: 'clamp(17px,1.7vw,20px)' }}>ענו על כמה שאלות קצרות וקבלו תמונת מצב לפני שאתם יוצאים לדרך.</p>
        <Quiz />
      </section>
      </div>

      {/* Prices */}
      <div className="band band-white">
      <section id="prices" style={{ maxWidth: 1080, margin: '0 auto', boxSizing: 'border-box', padding: 'clamp(88px,13vw,168px) 24px clamp(48px,7vw,88px)' }}>
        <div className="split">
          <div className="split-head">
            <Mark />
            <h2 className="rv" style={{ margin: 0, fontSize: 'clamp(32px,5vw,60px)', lineHeight: 1.12, fontWeight: 700 }}>מה כלול<br />וכמה זה עולה</h2>
            <p className="rv" style={{ margin: '16px 0 0', fontSize: 'clamp(17px,1.7vw,20px)' }}>בוחרים רק את מה שחסר לכם, או לוקחים הכל במחיר אחד.</p>
          </div>
          <div className="split-body">
            {[
              { t: 'ליווי צמוד', p: '3,000 ₪', items: ['שיחת זום היכרות', 'בניית תוכנית, לוח זמנים לפרסומים ותכנון אסטרטגיה', 'קביעת יעד הגיוס', 'ליווי במהלך הקמפיין וניתוח מהלכים', 'איתור נותני שירות: דפוס, צלם, מתנה לתורמים ועוד'] },
              { t: 'עיצוב', p: '3,500 ₪', items: ['מודעה ראשית', '8 טיזרים', 'אלבום עד 12 עמודים', 'עיצוב וכפתורים לאתר הגיוס'] },
              { t: 'אתר גיוס', p: '4,000 ₪', items: ['דף גיוס על מערכת כפול', 'חיבור לחברת הסליקה שלכם: קשר, נדרים פלוס, קארדקום או Stripe', 'הודעות וואטסאפ אוטומטיות לתורמים ולשגרירים', 'מעקב אחרי תרומות שננטשו'] },
              { t: 'כתיבה', p: '1,000 ₪', items: ['כתיבת התוכן של הקמפיין בשבילכם', 'תסריט לצילום סרטון'], tight: true },
            ].map((row) => (
              <div className="rv" key={row.t} style={{ borderTop: '1px solid #C4CAD8', padding: row.tight ? '24px 0 8px' : '24px 0 28px' }}>
                <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 16 }}>
                  <h3 style={{ margin: 0, fontSize: 'clamp(22px,2.4vw,28px)', fontWeight: 500 }}>{row.t}</h3>
                  <div style={{ flex: 'none', fontSize: 'clamp(22px,2.4vw,28px)', fontWeight: 500, color: '#3E5DB3' }}>{row.p}</div>
                </div>
                <ul className="plist" style={{ margin: '12px 0 0', fontSize: 17 }}>{row.items.map((it, i) => <li key={i}>{it}</li>)}</ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Package */}
      <section style={{ maxWidth: 1080, margin: '0 auto', boxSizing: 'border-box', padding: '0 24px clamp(88px,13vw,168px)' }}>
        <div className="rv" style={{ background: '#3E5DB3', color: '#FFFFFF', borderRadius: 'clamp(32px,6vw,72px)', padding: 'clamp(48px,8vw,96px) 24px', textAlign: 'center' }}>
          <h2 style={{ margin: 0, fontSize: 'clamp(30px,4vw,48px)', lineHeight: 1.15, fontWeight: 500 }}>כל החבילה</h2>
          <p style={{ margin: '8px 0 0', fontSize: 'clamp(17px,1.7vw,20px)' }}>ליווי צמוד, עיצוב, אתר גיוס וכתיבה.</p>
          <div style={{ marginTop: 24, fontSize: 'clamp(60px,10vw,120px)', lineHeight: 1.05, fontWeight: 500 }}><span className="count" data-from="11500">9,999 ₪</span></div>
          <p style={{ margin: '16px 0 0', fontSize: 18, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 12 }}>
            <del className="strike">11,500 ₪</del>
            <strong style={{ padding: '4px 14px', borderRadius: 1000, background: '#FF7A63', color: '#14204A', fontWeight: 500 }}>חוסכים 1,501 ₪</strong>
          </p>
          <a className="pill" href="#contact" style={{ marginTop: 32, display: 'inline-flex', alignItems: 'center', minHeight: 54, padding: '0 32px', borderRadius: 1000, gap: 10, background: '#FFFFFF', color: '#14204A', fontSize: 17, fontWeight: 600, textDecoration: 'none' }}>אני רוצה את כל החבילה<Arrow /></a>
        </div>
      </section>
      </div>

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
              <h2 style={{ margin: 0, fontSize: 'clamp(32px,5vw,60px)', lineHeight: 1.12, fontWeight: 700 }}>נדבר על<br /><span style={{ color: '#FF7A63' }}>הקמפיין שלכם?</span></h2>
              <p style={{ margin: '16px 0 28px', fontSize: 'clamp(17px,1.7vw,20px)', color: 'rgba(255,255,255,.88)' }}>ספרו לנו מה אתם מתכננים, ונחזור אליכם.</p>
              <a className="pill" href={WA} aria-label="וואטסאפ 053-5035770" style={{ display: 'inline-flex', alignItems: 'center', gap: 10, minHeight: 54, padding: '0 26px', borderRadius: 1000, background: '#0F7F43', color: '#FFFFFF', fontSize: 18, fontWeight: 500, textDecoration: 'none' }}><WaIcon /><span dir="ltr">053-5035770</span></a>
            </div>
            <ContactForm />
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
