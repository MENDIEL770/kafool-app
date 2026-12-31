import { redirect } from 'next/navigation'
import { createClient, getAuthUser, getMyProfile } from '@/lib/supabase/server'
import { getContext } from '@/lib/tenancy'
import AdminShell, { adminMetadata, adminViewport } from '@/components/layout/AdminShell'
import { getWhatsappSettings } from '@/lib/whatsapp-settings'

export const metadata = adminMetadata
export const viewport = adminViewport

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const user = await getAuthUser()

  if (!user) redirect('/login')

  const profile = await getMyProfile()

  if (!profile) redirect('/login')

  const ctx = await getContext(supabase)

  if (!ctx.isSuperAdmin && !profile.org_id) redirect('/onboarding')
  if (ctx.isSuperAdmin && ctx.isGlobal) redirect('/super-admin/orgs')

  // Resolve the org currently in scope (own org, or the one a super admin entered)
  let contextOrgName: string | null = (profile as { organizations?: { name: string } }).organizations?.name ?? null
  let contextOrgStatus: string | undefined = (profile as { organizations?: { status: string } }).organizations?.status
  // The scoped org (super admin inside another org) and the WhatsApp switch
  // don't depend on each other - fetch them together.
  const [scopedOrg, wa] = await Promise.all([
    ctx.isSuperAdmin && ctx.orgId
      ? supabase.from('organizations').select('name, status').eq('id', ctx.orgId).single().then(r => r.data)
      : Promise.resolve(null),
    getWhatsappSettings(supabase),
  ])
  if (ctx.isSuperAdmin && ctx.orgId) {
    contextOrgName = scopedOrg?.name ?? null
    contextOrgStatus = scopedOrg?.status
  }
  const showWhatsapp = wa.featureEnabled

  // Org must be active (super-admins exempt)
  if (!ctx.isSuperAdmin && contextOrgStatus !== 'active') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4 text-center">
        <div className="space-y-3">
          <h2 className="text-xl font-bold">הארגון שלך ממתין לאישור</h2>
          <p className="text-gray-500">נחזור אליך בקרוב.</p>
        </div>
      </div>
    )
  }

  return (
    <AdminShell
      profile={profile}
      contextOrgName={contextOrgName}
      viewingOtherOrg={ctx.isSuperAdmin && !!ctx.orgId}
      showWhatsapp={showWhatsapp}
      mainClassName="p-4 pt-[calc(var(--kf-top)+1rem)] pb-[calc(var(--kf-tab)+1rem)] lg:px-8 lg:py-7"
    >
      {children}
    </AdminShell>
  )
}
