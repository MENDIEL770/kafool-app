import AccessibilityWidget from '../(public)/_components/AccessibilityWidget'

// The inner site pages (about / faq / contact). Each one renders SitePage, the
// shared frame in the home page's look; /design does the same from (public).
export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <AccessibilityWidget />
    </>
  )
}
