import { updateSession } from '@/lib/supabase/proxy'
import { type NextRequest } from 'next/server'
import { isAdminRequest } from '@/lib/admin-auth'

export async function middleware(request: NextRequest) {
  // Admin route protection (Basic Auth)
  if (request.nextUrl.pathname.startsWith('/admin') || request.nextUrl.pathname.startsWith('/api/admin') || (request.nextUrl.pathname.startsWith('/wrap/') && request.nextUrl.searchParams.get('preview') === 'true')) {
    if (isAdminRequest(request.headers)) return undefined
    return new Response('Auth required', {
      status: 401,
      headers: {
        'WWW-Authenticate': 'Basic realm="Secure Area"',
      },
    })
  }

  // Only apply middleware to protected routes
  if (request.nextUrl.pathname.startsWith('/protected') || request.nextUrl.pathname.startsWith('/auth')) {
    return await updateSession(request)
  }
  return undefined
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - monitoring (Sentry tunnel)
     * - images - .svg, .png, .jpg, .jpeg, .gif, .webp
     * Feel free to modify this pattern to include more paths.
     */
    '/((?!_next/static|_next/image|favicon.ico|monitoring|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
