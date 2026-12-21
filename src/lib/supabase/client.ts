import { createBrowserClient } from '@supabase/ssr'
import { boundedFetch } from '@/lib/api/boundedFetch'

// Saves must end: without a limit a stalled connection left "Guardando…" on
// screen for half a minute or more. File uploads get longer.
const limited: typeof fetch = async (input, init) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
  return boundedFetch(input, init, url.includes('/storage/') ? 90_000 : 12_000)
}

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { global: { fetch: limited } },
  )
}
