import { NextResponse } from 'next/server'
import type { EmailOtpType } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const tokenHash = searchParams.get('token_hash')
  const type = searchParams.get('type') as EmailOtpType | null
  const next = searchParams.get('next') ?? '/'

  // Si Supabase/Google rebota con un error (p. ej. redirect_to no permitido,
  // Site URL mal configurado, access_denied), viene en la query. Súrfacelo.
  const providerError = searchParams.get('error_description') || searchParams.get('error')

  if (tokenHash && type) {
    const supabase = await createClient()
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type })
    if (!error) {
      return NextResponse.redirect(`${origin}${next}`)
    }
    console.error('Auth Callback - verifyOtp failed:', error.message)
    return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(error.message)}`)
  }

  if (code) {
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)

    if (!error) {
      return NextResponse.redirect(`${origin}${next}`)
    }
    console.error('Auth Callback - exchange failed:', error.message)
    return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(error.message)}`)
  }

  // No llegó código: casi siempre allowlist / Site URL mal configurado en Supabase
  console.error('Auth Callback - no code. provider error:', providerError)
  return NextResponse.redirect(
    `${origin}/login?error=${encodeURIComponent(providerError || 'no-code-received')}`
  )
}
