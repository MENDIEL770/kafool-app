import type { Metadata } from 'next'
import ServicesPage from './services/page'

// The Kafool home page is the full-campaign-service landing (built in
// app/services). /services itself redirects here (next.config.ts).
export const metadata: Metadata = {
  title: 'כפול — שירות קמפיין מלא למוסדות ועמותות',
  description: 'עיצוב, כתיבה, אסטרטגיה, דף גיוס וליווי צמוד. שירות קמפיין מלא למוסדות ועמותות, מול בן אדם אחד. בדקו כמה הקמפיין שלכם מוכן.',
  alternates: { canonical: '/' },
}

export default ServicesPage
