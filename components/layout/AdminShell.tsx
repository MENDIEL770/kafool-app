import { Noto_Sans_Hebrew } from 'next/font/google'
import Sidebar from './Sidebar'
import './admin.css'

const noto = Noto_Sans_Hebrew({
  subsets: ['hebrew', 'latin'],
  weight: ['400', '500', '600', '700', '800', '900'],
  display: 'swap',
})

/** The frame around every back-office screen: font, colours and navigation. */
export default function AdminShell({
  children,
  mainClassName,
  ...sidebar
}: React.ComponentProps<typeof Sidebar> & { children: React.ReactNode; mainClassName: string }) {
  return (
    <div className={`${noto.className} kf-admin flex min-h-screen bg-background`} dir="rtl">
      {/* Dialogs portal to <body>, outside this div */}
      <style>{`body:has(.kf-admin){font-family:${noto.style.fontFamily}}`}</style>
      <Sidebar {...sidebar} />
      <main className={`flex-1 min-w-0 overflow-x-hidden ${mainClassName}`}>{children}</main>
    </div>
  )
}
