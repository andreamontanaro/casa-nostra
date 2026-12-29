import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function proxy(request: NextRequest) {
  // Il webhook di Telegram arriva dai server di Telegram, senza cookie di
  // sessione: si autentica da solo con il secret condiviso, quindi va escluso
  // dal controllo di autenticazione (altrimenti verrebbe rediretto a /landing).
  // Stesso discorso per la sveglia oraria degli abbonamenti (pg_cron di
  // Supabase): si autentica con CRON_SECRET nella rotta. E per gli agenti AI
  // su /api/mcp, che portano la loro API key. I client MCP cercano poi i
  // metadati OAuth sotto /.well-known/: non ci sono, e devono ricevere un 404
  // e non la vetrina.
  if (
    request.nextUrl.pathname === '/api/mcp' ||
    request.nextUrl.pathname.startsWith('/.well-known/') ||
    request.nextUrl.pathname.startsWith('/api/telegram/') ||
    request.nextUrl.pathname.startsWith('/api/cron/')
  ) {
    return NextResponse.next({ request })
  }

  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const { data: { user } } = await supabase.auth.getUser()

  // Route raggiungibili senza autenticazione: la vetrina pubblica e il login.
  const PUBLIC_PATHS = ['/landing', '/login']
  const isPublic = PUBLIC_PATHS.includes(request.nextUrl.pathname)

  // Visitatore non autenticato su una route privata → mandalo alla vetrina.
  if (!user && !isPublic) {
    const url = request.nextUrl.clone()
    url.pathname = '/landing'
    return NextResponse.redirect(url)
  }

  // Utente già autenticato che apre vetrina o login → portalo in home.
  if (user && isPublic) {
    const url = request.nextUrl.clone()
    url.pathname = '/'
    return NextResponse.redirect(url)
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon\\.ico|manifest\\.webmanifest|sw\\.js|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
