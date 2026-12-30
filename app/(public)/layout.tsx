import { createClient } from '@/lib/supabase/server'
import PublicHeaderGate from './_components/PublicHeaderGate'
import AccessibilityWidget from './_components/AccessibilityWidget'
import PublicFooterGate from './_components/PublicFooterGate'

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  let hiddenPages: string[] = []
  try {
    const { data } = await supabase
      .from('page_content')
      .select('value')
      .eq('page', 'settings')
      .eq('key', 'hidden_nav_pages')
      .single()
    if (data?.value) hiddenPages = JSON.parse(data.value)
  } catch {
    hiddenPages = []
  }

  return (
    <>
      <PublicHeaderGate hiddenPages={hiddenPages} />
      {children}
      <PublicFooterGate />
      {/* Always available on every public page (legal accessibility requirement) */}
      <AccessibilityWidget />
    </>
  )
}
