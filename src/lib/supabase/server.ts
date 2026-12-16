import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { AuthSessionMissingError, AuthRetryableFetchError } from '@supabase/supabase-js'

export async function createClient() {
  const cookieStore = await cookies()

  const client = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          } catch {
            // The `setAll` method was called from a Server Component.
            // This can be ignored if you have middleware refreshing
            // user sessions.
          }
        },
      },
    }
  )
  const getUser = client.auth.getUser.bind(client.auth)
  client.auth.getUser = async (jwt?: string) => {
    const result = await getUser(jwt)
    if (result.error || !result.data.user) return result
    const { data: active, error } = await client.rpc('has_active_pilot_session')
    if (error) return { data: { user: null }, error: new AuthRetryableFetchError('Session validation unavailable', 503) }
    if (active !== true) {
      return { data: { user: null }, error: new AuthSessionMissingError() }
    }
    return result
  }
  return client
}
