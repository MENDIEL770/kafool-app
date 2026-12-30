import type { Metadata } from 'next'
import Image from 'next/image'
import SitePage, { Head } from '@/components/site/SitePage'
import InnerRuntime from '../_components/InnerRuntime'

export const metadata: Metadata = {
  title: 'שאלות ותשובות · כפול',
  description: 'כל מה שרציתם לדעת על כפול — תמחור, סליקה, אבטחה, ליווי וכלי ניהול.',
}

const QA: [string, string][] = [
  ['מה זה ׳כפול׳?', 'כפול היא פלטפורמה לניהול קמפייני גיוס תרומות: דף תרומה מעוצב, סליקה, וואטסאפ אוטומטי, שגרירים וכלי ניהול. הכל במקום אחד, לבתי חב״ד, מוסדות, עמותות ויוזמות פרטיות.'],
  ['כמה זה עולה?', 'המחיר הוא סכום קבוע שנקבע מראש לפי היקף הקמפיין והשירותים שתבחרו. בלי אחוזים מהתרומות. דברו איתנו ונבנה לכם הצעה מסודרת.'],
  ['איך עובד התמחור?', 'משלמים סכום קבוע וידוע מראש, בלי עמלות נסתרות ובלי אחוז מכל תרומה. גם אם הקמפיין מצליח מעל ומעבר, המחיר לא משתנה.'],
  ['האם אתם גוזרים אחוזים מהתרומות?', 'לא. 0% עמלה לכפול. הכסף נסלק ישירות לחשבון של המוסד, דרך חברת הסליקה שלכם.'],
  ['איך עובד תהליך התשלום?', 'התורם משלם בתוך דף הקמפיין, בלי לעבור לאתר אחר, דרך חברת הסליקה של המוסד: קשר, נדרים פלוס, קארדקום או Stripe. הכסף נכנס ישר לחשבון שלכם.'],
  ['האם התשלום מאובטח?', 'כן. הסליקה מתבצעת אצל חברות סליקה מורשות, בחיבור מאובטח ומוצפן.'],
  ['למי הפלטפורמה מתאימה?', 'לבתי חב״ד, ישיבות, מוסדות, עמותות ויוזמות פרטיות, מכל גודל. מקמפיין קטן לחג ועד קמפיין בנייה גדול.'],
  ['האם אתם עוזרים גם בעיצוב הדף?', 'כן. מעבר לטכנולוגיה, אנחנו מלווים בעיצוב גרפי, בכתיבת תוכן ובאסטרטגיה לקמפיין.'],
  ['כמה זמן לוקח להקים קמפיין?', 'דף גיוס בסיסי אפשר להקים תוך דקות. קמפיין מלא עם עיצוב ואסטרטגיה בונים איתכם לפי לוח הזמנים שלכם.'],
  ['אילו כלי ניהול אני מקבל כבעל קמפיין?', 'מעקב יעדים בזמן אמת, ניהול הקדשות, חלוקת לידים אוטומטית, מוקד טלפוני חי, וואטסאפ אוטומטי לתורמים ולשגרירים, ומעקב אחרי תרומות שננטשו.'],
  ['האם אפשר לקבל הקדשה על תרומה?', 'כן. התורם יכול להוסיף הקדשה, והיא נשמרת ומנוהלת אצלכם במערכת.'],
  ['יש תמיכה אם נתקלתי בבעיה?', 'כן. צוות זמין לכם אישית בטלפון, בוואטסאפ ובמייל, גם באמצע הקמפיין.'],
]
const Plus = () => <span className="pl"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg></span>
const WA = 'https://wa.me/972535035770?text=%D7%94%D7%99%D7%99%2C%20%D7%99%D7%A9%20%D7%9C%D7%99%20%D7%A9%D7%90%D7%9C%D7%94%20%D7%A2%D7%9C%20%D7%9B%D7%A4%D7%95%D7%9C'

export default function FaqPage() {
  return (
    <SitePage current="/faq" eyebrow="שאלות ותשובות" title="כל מה" accent="שרציתם לדעת."
      heroExtra={
        <label className="fq-s">
          <span className="sr-only">חיפוש שאלה</span>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
          <input type="search" id="fq-in" placeholder="חפשו שאלה, למשל: עמלה" autoComplete="off" />
        </label>
      }>
      <section className="band band-white"><div className="sp-in">
        <div className="split">
          <div className="split-body" id="fq-l">
            {QA.map(([q, a], i) => (
              <div className="fq-i" key={i}>
                <button type="button" className="fq-q" aria-expanded="false" aria-controls={`fqa${i}`} id={`fqq${i}`}>{q}<Plus /></button>
                <div className="fq-a" id={`fqa${i}`} role="region" aria-labelledby={`fqq${i}`}><div><p>{a}</p></div></div>
              </div>
            ))}
            <p className="fq-none" id="fq-none" role="status">לא מצאנו שאלה כזו. כתבו לנו ונענה אישית.</p>
          </div>
          <aside className="split-head fq-side">
            <Head text="א׳–ה׳, 09:00–18:00.">עדיין יש שאלה?<br />דברו איתנו.</Head>
            <div className="sp-row rv">
              <a className="pill sp-wa" href={WA} target="_blank" rel="noopener">צ׳אט בוואטסאפ</a>
              <a className="pill btn line" href="/contact">טופס יצירת קשר</a>
            </div>
            <div className="rv d1 sp-photo fq-photo">
              <Image src="/marketing/phone-ogen-front.jpg" alt="יד מחזיקה טלפון עם דף הגיוס של הקמפיין קובעים עוגן בשירגאו" fill sizes="(max-width: 900px) 100vw, 400px" style={{ objectFit: 'cover', objectPosition: '50% 60%' }} />
            </div>
          </aside>
        </div>
      </div></section>
      <InnerRuntime />
    </SitePage>
  )
}
