import Sidebar from './Sidebar'
import PullToRefresh from './PullToRefresh'
import './admin.css'
import type { Metadata, Viewport } from 'next'

/** Installable on the phone's home screen - for the back office only, not for donors. */
export const adminMetadata: Metadata = {
  manifest: '/pwa/admin.webmanifest',
  appleWebApp: { capable: true, title: 'כפול', statusBarStyle: 'black-translucent' },
}
export const adminViewport: Viewport = {
  width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#14204A',
}

/** The frame around every back-office screen: font, colours and navigation. */
export default function AdminShell({
  children,
  mainClassName,
  ...sidebar
}: React.ComponentProps<typeof Sidebar> & { children: React.ReactNode; mainClassName: string }) {
  return (
    <div className="kf-admin flex min-h-screen bg-background" dir="rtl">
      {/* Dialogs portal to <body>, outside this div */}
      <style>{`body:has(.kf-admin){font-family:var(--font-noto)}`}</style>
      <Sidebar {...sidebar} />
      <PullToRefresh />
      <main className={`flex-1 min-w-0 overflow-x-clip ${mainClassName}`}>{children}</main>
    </div>
  )
}
