// The site-wide footer links - one source of truth for every Kafool page
// (home, marketing/about/faq/contact, business pages, legal pages, and the
// "built with Kafool" footer on campaign pages).
export type SiteLinkColumn = { title: string; links: { label: string; href: string }[] }

export const SITE_LINK_COLUMNS: SiteLinkColumn[] = [
  {
    title: 'פתרונות',
    links: [
      { label: 'דפי גיוס', href: '/contact' },
      { label: 'מכירת כרטיסים ומוצרים', href: '/contact' },
      { label: 'פדיון כפרות', href: '/contact' },
      { label: 'שגרירים', href: '/contact' },
    ],
  },
  {
    title: 'כפול לעסקים',
    links: [
      { label: 'כפול מרקטינג', href: '/marketing' },
      { label: 'בניית אתרים ומערכות', href: '/websites' },
      { label: 'העיצובים שלנו', href: '/design' },
      { label: 'שירות קמפיין מלא', href: '/' },
    ],
  },
  {
    title: 'פלטפורמה',
    links: [
      { label: 'אודות', href: '/about' },
      { label: 'שאלות ותשובות', href: '/faq' },
      { label: 'צור קשר', href: '/contact' },
    ],
  },
  {
    title: 'למנהלי קמפיין',
    links: [
      { label: 'כניסה למערכת', href: '/login' },
      { label: 'פתיחת חשבון', href: '/register' },
      { label: 'דשבורד', href: '/dashboard' },
    ],
  },
]

export const LEGAL_LINKS = [
  { label: 'פרטיות', href: '/privacy' },
  { label: 'תנאי שימוש', href: '/terms' },
  { label: 'נגישות', href: '/accessibility' },
]
