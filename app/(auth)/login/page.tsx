'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Zap, ArrowLeft, Eye, EyeOff } from 'lucide-react'
import LoginShowcase from './LoginShowcase'
import KafoolLogoIntro from '@/components/KafoolLogoIntro'
import AuthAmbience from '@/components/AuthAmbience'

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showPw, setShowPw] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)

  // Surface the reason the OAuth callback sent the user back (read from the URL
  // so we don't need a Suspense boundary for useSearchParams).
  useEffect(() => {
    // One-time sync from the URL the OAuth callback redirected back with. Done in
    // an effect (not a lazy initializer) so the server and first client render
    // match; the mount-only setState is intentional.
    const err = new URLSearchParams(window.location.search).get('error')
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (err === 'no_account') setError('לחשבון הגוגל הזה אין עדיין גישה למערכת. לפתיחת חשבון פנו אלינו.')
    else if (err === 'oauth') setError('ההתחברות עם גוגל לא הושלמה. נסו שוב.')
  }, [])

  async function handleGoogle() {
    setError(null)
    setGoogleLoading(true)
    const supabase = createClient()
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    })
    if (error) {
      setError('ההתחברות עם גוגל נכשלה, נסו שוב')
      setGoogleLoading(false)
    }
    // on success the browser navigates to Google - no need to reset loading
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)

    const supabase = createClient()
    const { error } = await supabase.auth.signInWithPassword({ email, password })

    if (error) {
      setError('אימייל או סיסמה שגויים')
      setLoading(false)
      return
    }

    router.push('/dashboard')
    router.refresh()
  }

  return (
    <div className="min-h-screen bg-slate-950 flex relative overflow-hidden" dir="rtl">
      <AuthAmbience />

      {/* Left panel - branding */}
      <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-800 flex-col justify-between p-12 relative z-10">
        <div className="flex justify-center pt-2">
          <KafoolLogoIntro variant="light" className="w-64 xl:w-72" />
        </div>
        <div className="space-y-8 py-6">
          <div className="space-y-2 text-center">
            <h1 className="text-3xl font-black text-white leading-tight">
              כל הגיוס שלכם - חי, במקום אחד
            </h1>
            <p className="text-blue-200 text-sm leading-relaxed">
              תרומות, הוראות קבע, טלפנים, עיצוב ודוחות - בזמן אמת
            </p>
          </div>
          <LoginShowcase />
        </div>
        <p className="text-blue-300 text-xs">© 2025 Kafool. כל הזכויות שמורות.</p>
      </div>

      {/* Right panel - form */}
      <div className="flex-1 flex items-center justify-center p-6 relative z-10">
        <div className="w-full max-w-sm space-y-8">
          <div className="flex lg:hidden items-center gap-2 justify-center mb-2">
            <div className="w-8 h-8 rounded-xl bg-blue-600 flex items-center justify-center">
              <Zap className="w-4 h-4 text-white" />
            </div>
            <span className="text-xl font-bold text-white">Kafool</span>
          </div>

          <div>
            <h2 className="text-2xl font-bold text-white">כניסה למערכת</h2>
            <p className="text-slate-400 text-sm mt-1">הזן את פרטי הכניסה שלך</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-300">אימייל</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
                dir="ltr"
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 text-white placeholder-slate-500 text-sm outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-300">סיסמה</label>
              {/* Eye is a flex sibling (not absolute) so it can never jump or be
                  covered - and the browser's own reveal icon is hidden in CSS. */}
              <div className="flex items-center bg-slate-800 border border-slate-700 rounded-xl overflow-hidden focus-within:ring-2 focus-within:ring-blue-500 transition-all">
                <button
                  type="button"
                  onClick={() => setShowPw(v => !v)}
                  title={showPw ? 'הסתר סיסמה' : 'הצג סיסמה'}
                  aria-label={showPw ? 'הסתר סיסמה' : 'הצג סיסמה'}
                  className="shrink-0 min-w-11 min-h-11 flex items-center justify-center text-slate-400 hover:text-slate-200"
                >
                  {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
                <input
                  type={showPw ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  dir="ltr"
                  className="flex-1 min-w-0 bg-transparent border-0 outline-none py-3 px-4 text-white placeholder-slate-500 text-sm"
                />
              </div>
            </div>

            {error && (
              <div className="bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3 text-sm text-red-400 text-center">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold py-3 rounded-xl transition-all flex items-center justify-center gap-2 text-sm"
            >
              {loading ? (
                <>
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  מתחבר...
                </>
              ) : (
                <>
                  כניסה
                  <ArrowLeft className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Divider */}
          <div className="flex items-center gap-3">
            <span className="h-px flex-1 bg-slate-700/60" />
            <span className="text-xs text-slate-500">או</span>
            <span className="h-px flex-1 bg-slate-700/60" />
          </div>

          {/* Sign in with Google */}
          <button
            type="button"
            onClick={handleGoogle}
            disabled={googleLoading || loading}
            className="w-full bg-white hover:bg-slate-100 disabled:opacity-60 disabled:cursor-not-allowed text-slate-800 font-semibold py-3 rounded-xl transition-all flex items-center justify-center gap-3 text-sm"
          >
            {googleLoading ? (
              <span className="w-4 h-4 border-2 border-slate-400/40 border-t-slate-600 rounded-full animate-spin" />
            ) : (
              <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M23.52 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.53 5.53 0 0 1-2.4 3.63v3h3.88c2.27-2.09 3.57-5.17 3.57-8.87z" />
                <path fill="#34A853" d="M12 24c3.24 0 5.96-1.08 7.95-2.91l-3.88-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09A12 12 0 0 0 12 24z" />
                <path fill="#FBBC05" d="M5.27 14.29a7.2 7.2 0 0 1 0-4.58V6.62H1.29a12 12 0 0 0 0 10.76l3.98-3.09z" />
                <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.44-3.44A11.96 11.96 0 0 0 12 0 12 12 0 0 0 1.29 6.62l3.98 3.09C6.22 6.86 8.87 4.75 12 4.75z" />
              </svg>
            )}
            {googleLoading ? 'מתחבר…' : 'התחברות עם Google'}
          </button>

          <p className="text-center text-sm text-slate-500">
            אין לך חשבון?{' '}
            <Link href="/register" className="text-blue-400 hover:text-blue-300 font-medium">
              לשליחת פנייה לפתיחת חשבון
            </Link>
          </p>

          {/* Jump to the Kafool+ ambassadors system (separate app) */}
          <div className="pt-2 border-t border-slate-700/50">
            <a
              href="https://plus.kafool.com/"
              className="w-full flex items-center justify-center gap-2 min-h-11 py-2.5 rounded-xl text-sm font-semibold text-violet-200 bg-violet-500/15 border border-violet-500/30 hover:bg-violet-500/25 transition-colors"
            >
              📞 מערכת השגרירים - Kafool+
            </a>
          </div>
        </div>
      </div>
    </div>
  )
}
