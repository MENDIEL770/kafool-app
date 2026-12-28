import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getContext } from '@/lib/tenancy'
import AdminShell, { adminMetadata, adminViewport } from '@/components/layout/AdminShell'

export const metadata = adminMetadata
export const viewport = adminViewport

export default async function SuperAdminLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('*, organizations(*)')
    .eq('id', user.id)
    .single()

  if (!profile || profile.role !== 'super_admin') redirect('/dashboard')

  const ctx = await getContext(supabase)
  let contextOrgName: string | null = null
  if (ctx.orgId) {
    const { data: o } = await supabase.from('organizations').select('name').eq('id', ctx.orgId).single()
    contextOrgName = o?.name ?? null
  }

  return (
    <AdminShell
      profile={profile}
      contextOrgName={contextOrgName}
      viewingOtherOrg={!!ctx.orgId}
      mainClassName="pt-[var(--kf-top)] pb-[var(--kf-tab)] lg:py-0"
    >
      {children}
    </AdminShell>
  )
}
