import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit } from '@/lib/security/rateLimiter';
import { verifySessionToken } from '@/lib/security/sessionToken';
import {
  STAFF_ROLE_SET,
  getDefaultAdminHome,
  isAdminRouteAllowed,
} from '@/lib/security/roles';

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }
  return req.headers.get('x-real-ip') || '127.0.0.1';
}

function applySecurityHeaders(res: NextResponse, pathname: string): NextResponse {
  res.headers.set('X-Frame-Options', 'DENY');
  res.headers.set('X-Content-Type-Options', 'nosniff');
  res.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

  if (
    pathname.startsWith('/admin') ||
    pathname.startsWith('/portal') ||
    pathname.startsWith('/api')
  ) {
    res.headers.set('X-Robots-Tag', 'noindex, nofollow');
    res.headers.set('Cache-Control', 'no-store, private');
  }
  return res;
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const ip = getClientIp(req);

  // 1. Sliding-Window Rate Limiting
  let limit = 120;
  const windowMs = 60_000;
  let bucketName = 'general';

  if (pathname.startsWith('/api/admin')) {
    limit = 30;
    bucketName = 'api_admin';
  } else if (pathname.startsWith('/api/auth')) {
    limit = 25;
    bucketName = 'api_auth';
  } else if (pathname.startsWith('/login')) {
    limit = 35;
    bucketName = 'login';
  } else if (pathname.startsWith('/admin')) {
    limit = 60;
    bucketName = 'admin_ui';
  }

  const rl = checkRateLimit(`${bucketName}:${ip}`, limit, windowMs);
  if (!rl.allowed) {
    const blockedRes = pathname.startsWith('/api')
      ? NextResponse.json(
          {
            success: false,
            error: `Too many requests. Rate limit exceeded (${limit} req/min). Retry in ${rl.retryAfterSeconds}s.`,
          },
          { status: 429 }
        )
      : new NextResponse(
          `Too many requests. Please wait ${rl.retryAfterSeconds} seconds before trying again.`,
          { status: 429 }
        );
    blockedRes.headers.set('Retry-After', String(rl.retryAfterSeconds));
    blockedRes.headers.set('X-RateLimit-Remaining', '0');
    return applySecurityHeaders(blockedRes, pathname);
  }

  // 2. Protect /api/admin/* endpoints strictly for SuperAdmin ONLY
  if (pathname.startsWith('/api/admin')) {
    const cookieToken = req.cookies.get('mcs_admin_session')?.value;
    const session = await verifySessionToken(cookieToken);
    if (!session || !STAFF_ROLE_SET.has(session.role)) {
      return applySecurityHeaders(
        NextResponse.json(
          { success: false, error: 'Unauthorized: valid staff session required.' },
          { status: 401 }
        ),
        pathname
      );
    }
    if (session.role !== 'superadmin') {
      return applySecurityHeaders(
        NextResponse.json(
          { success: false, error: 'Forbidden: Only SuperAdmin can manage admin accounts.' },
          { status: 403 }
        ),
        pathname
      );
    }
  }

  // 3. Protect /admin/* pages with per-role allowlists
  if (pathname.startsWith('/admin')) {
    const cookieToken = req.cookies.get('mcs_admin_session')?.value;
    const session = await verifySessionToken(cookieToken);

    if (!session || !STAFF_ROLE_SET.has(session.role)) {
      const loginUrl = req.nextUrl.clone();
      loginUrl.pathname = '/login';
      loginUrl.searchParams.set('mode', 'staff');
      loginUrl.searchParams.set('next', pathname);
      return applySecurityHeaders(NextResponse.redirect(loginUrl), pathname);
    }

    if (!isAdminRouteAllowed(session.role, pathname)) {
      const fallbackHome = req.nextUrl.clone();
      fallbackHome.pathname = getDefaultAdminHome(session.role);
      return applySecurityHeaders(NextResponse.redirect(fallbackHome), pathname);
    }
  }

  const res = NextResponse.next();
  res.headers.set('X-RateLimit-Remaining', String(rl.remaining));
  return applySecurityHeaders(res, pathname);
}

export const config = {
  matcher: ['/admin/:path*', '/api/:path*', '/login', '/portal/:path*'],
};
