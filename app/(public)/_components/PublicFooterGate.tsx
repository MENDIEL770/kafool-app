'use client'

import { usePathname } from 'next/navigation'
import Footer from './Footer'
import { MARKETING_PATHS } from './PublicHeaderGate'

// The legal pages get the site footer (link columns). Campaign pages render
// their own footer inside the page, so they're excluded — same rule as the header.
export default function PublicFooterGate() {
  const pathname = usePathname()
  const isMarketing = MARKETING_PATHS.some(p => pathname === p || pathname.startsWith(p + '/'))
  return isMarketing ? <Footer /> : null
}
