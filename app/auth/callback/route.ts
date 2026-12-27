import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

// OAuth (Google) callback. Supabase sends the user here with a `code`; we
// exchange it for a session, then enforce "existing users only": the account is
// let in only if an admin already provisioned it (its profile has an org) or it
// is a super-admin. A brand-new Google account — for whom the DB trigger just
// created an empty profile — is signed out, cleaned up, and sent back to /login
// with a friendly message, so Google sign-in can't become a self-serve door.
export async function GET(req: NextRequest) {
  const url = new URL(req.url)
  const origin = url.origin
  const code = url.searchParams.get('code')
  const back = (e: string) => NextResponse.redirect(`${origin}/login?error=${e}`)

  // Google itself reported an error (user cancelled, etc.)
  if (url.searchParams.get('error')) return back('oauth')
  if (!code) return back('oauth')

  const supabase = await createClient()
  const { data, error } = await supabase.auth.exchangeCodeForSession(code)
  if (error || !data?.user) return back('oauth')

  const { data: profile } = await supabase
    .from('profiles')
    .select('org_id, role')
    .eq('id', data.user.id)
    .maybeSingle()

  const allowed = !!profile && (profile.role === 'super_admin' || !!profile.org_id)
  if (allowed) {
    return NextResponse.redirect(`${origin}/dashboard`)
  }

  // Not a provisioned account → keep them out.
  await supabase.auth.signOut()
  // Best-effort: remove the orphan auth user the on_auth_user_created trigger
  // just created, so it doesn't accumulate (its empty profile cascades away).
  try {
    const admin = await createServiceClient()
    await admin.auth.admin.deleteUser(data.user.id)
  } catch {
    /* ignore — the user is already signed out and can't reach the app */
  }
  return back('no_account')
}
