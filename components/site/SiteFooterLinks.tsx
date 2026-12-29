import { SITE_LINK_COLUMNS, LEGAL_LINKS } from '@/lib/site-links'
import './site-links.css'

// The four footer link columns + legal row. Meant to sit inside a dark navy
// section (it has no background of its own).
export default function SiteFooterLinks() {
  return (
    <div className="sl">
      <div className="sl-cols">
        {SITE_LINK_COLUMNS.map(col => (
          <nav key={col.title} aria-label={col.title}>
            <p className="sl-h">{col.title}</p>
            <div className="sl-l">
              {col.links.map(l => <a key={l.label} href={l.href}>{l.label}</a>)}
            </div>
          </nav>
        ))}
      </div>
      <div className="sl-bot">
        <span>© {new Date().getFullYear()} כפול. כל הזכויות שמורות.</span>
        <nav aria-label="משפטי">{LEGAL_LINKS.map(l => <a key={l.href} href={l.href}>{l.label}</a>)}</nav>
      </div>
    </div>
  )
}
