import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  const isDevBypass = process.env.NODE_ENV !== 'production' && process.env.NEXT_PUBLIC_DEV_BYPASS_AUTH === 'true'

  const isPublicRoute =
    pathname.startsWith('/login') ||
    pathname.startsWith('/demo') ||        // guest demo: signs in anonymously client-side
    pathname.startsWith('/verify') ||      // public QR mission report verification for clients/authorities
    pathname.startsWith('/cuenta/eliminar') || // public account-deletion instructions (Google Play requirement)
    pathname.startsWith('/auth/') ||       // callback + cualquier ruta de auth
    pathname === '/manifest.json' ||
    pathname === '/sw.js' ||
    pathname === '/offline.html' ||
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api/') ||
    pathname.startsWith('/icons/') ||
    pathname.startsWith('/data/')

  if (isDevBypass) {
    if (pathname.startsWith('/login')) {
      return NextResponse.redirect(new URL('/', request.url))
    }
    return NextResponse.next({ request })
  }

  // Las rutas /api comprueban la sesión ellas mismas, y las páginas públicas no la
  // necesitan (salvo /login, que redirige si ya entraste). Saltarlas aquí evita
  // dos consultas a la base por cada pedido (lectura de disco de Supabase).
  if (pathname.startsWith('/api/') || (isPublicRoute && !pathname.startsWith('/login'))) {
    return NextResponse.next({ request })
  }

  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return NextResponse.next({ request })
  }

  let response = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() { return request.cookies.getAll() },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          response = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // Refresca la sesión — DEBE llamarse en cada request para mantener la cookie activa
  const { data: { user } } = await supabase.auth.getUser()
  const { data: active, error: sessionError } = user ? await supabase.rpc('has_active_pilot_session') : { data: false, error: null }
  if (sessionError && !isPublicRoute) return NextResponse.json({ error: 'Session validation temporarily unavailable' }, { status: 503 })
  const signedIn = Boolean(user && active === true)

  // Sin sesión y ruta protegida → login
  if (!signedIn && !isPublicRoute) {
    return NextResponse.redirect(new URL('/login', request.url))
  }

  // Con sesión en login → HUD
  if (signedIn && pathname.startsWith('/login')) {
    return NextResponse.redirect(new URL('/', request.url))
  }

  // Evita que Chrome/Android guarde /login en bfcache y la muestre al tocar Atrás
  if (pathname.startsWith('/login')) {
    response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate')
  }

  return response
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
