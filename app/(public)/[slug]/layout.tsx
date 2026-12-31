import './campaign.css'

// Fundraising pages only (/[slug] and everything under it): Noto Sans Hebrew.
// Styling only - the page structure is untouched.
export default function CampaignLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="kf-campaign">
      {/* Portaled layers (lightbox, modal) render on <body>, outside this div -
          give body the same font while a campaign page is open. */}
      <style>{`body:has(.kf-campaign){font-family:var(--font-noto)}`}</style>
      {children}
    </div>
  )
}
