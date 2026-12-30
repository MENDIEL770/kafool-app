import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import Image from 'next/image'
import SitePage, { Arrow, Head } from '@/components/site/SitePage'

export const metadata: Metadata = {
  title: 'אודות · כפול',
  description: 'כפול מרכזת את כל מה שצריך כדי להריץ קמפיין גיוס מצליח: דף תרומה, סליקה, וואטסאפ, שגרירים וכלי ניהול.',
}


type Card = { title: string; body: string; icon: ReactNode }
const CARDS: Card[] = [
  { title: 'תשלום הוגן, בסכום קבוע', body: 'בלי אחוזים מהתרומות. מחיר קבוע וידוע מראש, גם כשהקמפיין מצליח מעל ומעבר.', icon: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" /></svg> },
  { title: 'תרומה חלקה ומאובטחת, בתוך האתר שלכם', body: 'התשלום מתבצע בתוך דף הקמפיין, כך שהתורם לא עוזב את הדף עד שהתרומה הושלמה.', icon: <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="11" width="18" height="10" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></svg> },
  { title: 'לא רק טכנולוגיה, גם ליווי מלא', body: 'עיצוב גרפי, ייעוץ ואסטרטגיה לקמפיין. אתם לא נשארים לבד מול המערכת.', icon: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.4 4.9 5.4.8-3.9 3.8.9 5.4L12 15.4 7.2 17.9l.9-5.4L4.2 8.7l5.4-.8z" /></svg> },
  { title: 'כלי ניהול חכמים', body: 'מעקב יעדים, ניהול הקדשות, חלוקת לידים אוטומטית ומוקד טלפוני בזמן אמת.', icon: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3v18h18" /><path d="M7 15l4-4 3 3 5-6" /></svg> },
]
const WHY = ['תמחור שקוף וקבוע, בלי הפתעות', '0% עמלה מהתרומות', 'חוויית תרומה רציפה בתוך האתר שלכם', 'עיצוב מקצועי וליווי צמוד', 'כלי ניהול מתקדמים ומוקד טלפוני חי', 'מתאים לעמותות, מוסדות ויוזמות פרטיות']
const SOL = ['דפי תרומה', 'מכירת כרטיסים ומוצרים', 'פדיון כפרות אונליין', 'קמפיין שגרירים ומתרימים', 'אסטרטגיה וניהול קמפיין']

export default function AboutPage() {
  return (
    <SitePage current="/about" eyebrow="אודות" title="הפלטפורמה שמכפילה" accent="את ההשפעה שלכם."
      sub="כפול מרכזת את כל מה שצריך כדי להריץ קמפיין גיוס מצליח: דף תרומה מעוצב, סליקה, וואטסאפ, שגרירים וכלי ניהול. בשביל עמותות, מוסדות ויוזמות."
      heroExtra={<>
        <a className="pill btn white" href="#contact">אני רוצה דף גיוס ב-5 דקות<Arrow /></a>
        <a className="pill btn soft" href="/design">העיצובים שלנו</a>
      </>}>

      <section className="band band-white"><div className="sp-in">
        <div className="split">
          <div className="split-head">
            <Head>מה מקבלים<br />עם כפול?</Head>
            <div className="rv d1 sp-photo ab-side">
              <Image src="/marketing/phone-skaya-office.jpg" alt="יד מחזיקה טלפון עם דף הגיוס של הקמפיין חותמים לשנה טובה" fill sizes="(max-width: 900px) 130vw, 720px" style={{ objectFit: 'cover', objectPosition: '10% center' }} />
            </div>
          </div>
          <ul className="split-body ab-list">
            {CARDS.map(c => <li className="rv" key={c.title}>{c.icon}<h3>{c.title}</h3><p>{c.body}</p></li>)}
          </ul>
        </div>
      </div></section>

      <section className="sp-navy"><div className="sp-in">
        <Head center dark>דף קמפיין אחד,<br />במחשב ובטלפון</Head>
        <div className="ab-show rv">
          <Image className="ab-desk" src="/mockups/einav-desktop.jpg" width={1280} height={800} alt="דף הקמפיין לבנה שבונה בית במסך מחשב" sizes="(max-width: 900px) 100vw, 830px" />
          <Image className="ab-phone" src="/mockups/einav-mobile.jpg" width={390} height={844} alt="אותו דף קמפיין בטלפון" sizes="190px" />
        </div>
        <div className="ab-vision rv">
          <p>כל שקל שנתרם צריך להגיע ליעד שלו <span style={{ color: '#FF7A63' }}>בדרך הקצרה והבטוחה ביותר.</span></p>
          <p>הטכנולוגיה צריכה לשרת את המטרה, לא לסבך אותה.</p>
        </div>
      </div></section>

      <section className="band band-tint"><div className="sp-in">
        <Head>כל הסיבות במקום אחד</Head>
        <ul className="ab-why">{WHY.map(w => <li className="rv" key={w}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7" /></svg>{w}</li>)}</ul>
      </div></section>

      <section className="band band-white"><div className="sp-in">
        <div className="split">
          <div className="split-head"><Head>מה אפשר<br />להקים בכפול</Head></div>
          <div className="split-body">
            <div className="ab-sol rv">{SOL.map(s => <a href="/contact" key={s}>{s}<Arrow /></a>)}</div>
            <p className="rv" style={{ margin: '32px 0 16px', fontSize: 18 }}>עיצוב, תשלום וניהול. הכל במקום אחד.</p>
            <div className="sp-row rv"><a className="pill btn" href="#contact">הקימו דף גיוס עכשיו<Arrow /></a><a className="pill btn line" href="/faq">שאלות ותשובות</a></div>
          </div>
        </div>
      </div></section>
    </SitePage>
  )
}
