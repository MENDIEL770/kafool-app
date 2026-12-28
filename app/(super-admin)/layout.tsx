import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getContext } from '@/lib/tenancy'
import AdminShell from '@/components/layout/AdminShell'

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
      mainClassName="pt-14 lg:pt-0"
    >
      {children}
    </AdminShell>
  )
}
