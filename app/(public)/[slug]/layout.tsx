import { Noto_Sans_Hebrew } from 'next/font/google'
import './campaign.css'

// Fundraising pages only (/[slug] and everything under it): Noto Sans Hebrew.
// Styling only — the page structure is untouched. The rest of the site keeps Rubik.
const noto = Noto_Sans_Hebrew({
  subsets: ['hebrew', 'latin'],
  weight: ['400', '500', '600', '700', '800', '900'],
  display: 'swap',
})

export default function CampaignLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${noto.className} kf-campaign`}>
      {/* Portaled layers (lightbox, modal) render on <body>, outside this div —
          give body the same font while a campaign page is open. */}
      <style>{`body:has(.kf-campaign){font-family:${noto.style.fontFamily}}`}</style>
      {children}
    </div>
  )
}
