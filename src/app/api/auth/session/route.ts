import { NextRequest, NextResponse } from 'next/server';
import { firebaseConfig } from '@/lib/firebase/config';
import {
  signOtpChallengeToken,
  signSessionToken,
  verifyOtpChallengeToken,
  verifySessionToken,
} from '@/lib/security/sessionToken';
import {
  ADMIN_OTP_TTL_MS,
  checkOtpSendQuota,
  evaluateAndUpdateOtpChallenge,
  generateAdminOtpCode,
  generateChallengeId,
  hashAdminOtp,
  registerOtpChallenge,
} from '@/lib/security/adminOtpChallenge';
import { STAFF_ROLE_SET } from '@/lib/security/roles';
import { sendAdminOtpViaBrevo } from '@/lib/email/adminOtp';

/** Checks live deployed Firestore Rules to verify if this Firebase ID token passes isSuperAdmin(). */
async function checkFirestoreIsSuperAdmin(idToken: string): Promise<{ ok: boolean; status: number; message?: string }> {
  try {
    const res = await fetch(
      `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/(default)/documents/staff_invites?pageSize=1`,
      {
        headers: { Authorization: `Bearer ${idToken}` },
      }
    );
    if (res.ok) {
      return { ok: true, status: res.status };
    }
    const errBody = await res.text().catch(() => '');
    return { ok: false, status: res.status, message: errBody };
  } catch (err: any) {
    return { ok: false, status: 500, message: err?.message || 'Firestore request failed' };
  }
}

/** Checks live deployed Firestore Rules to verify if this authenticated user owns any /classes doc as classTeacherEmail. */
async function checkFirestoreIsAssignedTeacher(idToken: string, email: string): Promise<boolean> {
  try {
    const res = await fetch(
      `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/(default)/documents:runQuery`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${idToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          structuredQuery: {
            from: [{ collectionId: 'classes' }],
            where: {
              fieldFilter: {
                field: { fieldPath: 'classTeacherEmail' },
                op: 'EQUAL',
                value: { stringValue: email },
              },
            },
            limit: 1,
          },
        }),
      }
    );
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      console.error('[auth/session] checkFirestoreIsAssignedTeacher failed:', res.status, email, errText);
      return false;
    }
    const rows = await res.json();
    const matched = Array.isArray(rows) && rows.some((r: any) => Boolean(r.document));
    if (!matched) {
      console.warn('[auth/session] checkFirestoreIsAssignedTeacher: no matching /classes doc for', email);
    }
    return matched;
  } catch {
    return false;
  }
}

export async function GET(req: NextRequest) {
  const cookieToken = req.cookies.get('mcs_admin_session')?.value;
  const session = await verifySessionToken(cookieToken);
  if (!session) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  return NextResponse.json({
    ok: true,
    role: session.role,
    email: session.email,
    uid: session.uid,
  });
}

const OTP_CHALLENGE_COOKIE = 'mcs_admin_otp_challenge';

function maskEmail(email: string): string {
  const [localPart, domain] = email.split('@');
  if (!localPart || !domain) return email;
  if (localPart.length <= 2) return `${localPart[0] || '*'}***@${domain}`;
  return `${localPart.slice(0, 2)}${'*'.repeat(Math.min(6, localPart.length - 2))}@${domain}`;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const action = String(body?.action || 'request_otp');

    const host = req.headers.get('host') || '';
    const isLocalhost = host.startsWith('localhost') || host.startsWith('127.0.0.1');
    const isSecureCookie = process.env.NODE_ENV === 'production' && !isLocalhost;

    if (action === 'verify_otp') {
      const challengeToken = req.cookies.get(OTP_CHALLENGE_COOKIE)?.value;
      const challenge = await verifyOtpChallengeToken(challengeToken);
      if (!challenge) {
        const expiredRes = NextResponse.json(
          { ok: false, error: 'OTP session expired. Please sign in again.', clearChallenge: true },
          { status: 401 }
        );
        expiredRes.cookies.set(OTP_CHALLENGE_COOKIE, '', {
          httpOnly: true,
          sameSite: 'strict',
          secure: isSecureCookie,
          path: '/',
          maxAge: 0,
        });
        return expiredRes;
      }

      const otpInput = String(body?.otp || '').trim();
      if (!/^\d{6}$/.test(otpInput)) {
        return NextResponse.json(
          { ok: false, error: 'Please enter a valid 6-digit OTP code.' },
          { status: 400 }
        );
      }

      const check = await evaluateAndUpdateOtpChallenge({
        challengeId: challenge.challengeId,
        email: challenge.email,
        otpInput,
        expectedHashHex: challenge.otpHash,
        expiresAt: challenge.exp,
      });

      if (!check.ok) {
        const failRes = NextResponse.json(
          {
            ok: false,
            error: check.error,
            clearChallenge: check.clearChallenge,
            remainingAttempts: check.remainingAttempts,
          },
          { status: check.status }
        );
        if (check.clearChallenge) {
          failRes.cookies.set(OTP_CHALLENGE_COOKIE, '', {
            httpOnly: true,
            sameSite: 'strict',
            secure: isSecureCookie,
            path: '/',
            maxAge: 0,
          });
        }
        return failRes;
      }

      const token = await signSessionToken({
        role: challenge.role,
        email: challenge.email,
        uid: challenge.uid,
        exp: Date.now() + 4 * 60 * 60 * 1000,
      });

      const okRes = NextResponse.json({
        ok: true,
        role: challenge.role,
        email: challenge.email,
      });

      okRes.cookies.set('mcs_admin_session', token, {
        httpOnly: true,
        sameSite: 'strict',
        secure: isSecureCookie,
        path: '/',
        maxAge: 4 * 60 * 60,
      });
      okRes.cookies.set(OTP_CHALLENGE_COOKIE, '', {
        httpOnly: true,
        sameSite: 'strict',
        secure: isSecureCookie,
        path: '/',
        maxAge: 0,
      });

      return okRes;
    }

    const { idToken } = body || {};

    let resolvedRole = '';
    let resolvedEmail = '';
    let resolvedUid = '';

    if (typeof idToken === 'string' && idToken.length > 20) {
      // 1. Verify Firebase ID Token directly against Google Identity Toolkit
      const lookupRes = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${firebaseConfig.apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken }),
        }
      );

      if (!lookupRes.ok) {
        return NextResponse.json(
          { ok: false, error: 'Invalid or expired Firebase authentication token.' },
          { status: 401 }
        );
      }

      const lookupData = await lookupRes.json();
      const fbUser = lookupData?.users?.[0];
      if (!fbUser || !fbUser.email) {
        return NextResponse.json(
          { ok: false, error: 'Authenticated Firebase user not found.' },
          { status: 401 }
        );
      }
      if (fbUser.disabled) {
        return NextResponse.json(
          { ok: false, error: 'This admin account has been disabled by the SuperAdmin.' },
          { status: 403 }
        );
      }

      let customClaims: Record<string, unknown> = {};
      if (typeof fbUser.customAttributes === 'string') {
        try {
          customClaims = JSON.parse(fbUser.customAttributes);
        } catch {
          customClaims = {};
        }
      }

      const fbEmail = String(fbUser.email).toLowerCase();
      const fbUid = String(fbUser.localId || '');
      const claimRole = String(customClaims.role || '');

      // 2. Check live Firestore Rules (single source of truth for SuperAdmin UID & Email)
      const superCheck = await checkFirestoreIsSuperAdmin(idToken);
      if (superCheck.ok) {
        resolvedRole = 'superadmin';
      } else if (STAFF_ROLE_SET.has(claimRole) && claimRole !== 'superadmin') {
        resolvedRole = claimRole;
      } else if (await checkFirestoreIsAssignedTeacher(idToken, fbEmail)) {
        resolvedRole = 'teacher';
      } else {
        return NextResponse.json(
          {
            ok: false,
            error: 'Access denied. This account is not authorized for the Staff & Admin portal.',
          },
          { status: 403 }
        );
      }

      resolvedEmail = fbEmail;
      resolvedUid = fbUid;
    } else {
      return NextResponse.json(
        { ok: false, error: 'Authentication credentials missing or forbidden.' },
        { status: 401 }
      );
    }

    // 3. Throttle OTP email dispatches per account to prevent spam/quota drain
    const quota = checkOtpSendQuota(resolvedEmail);
    if (!quota.allowed) {
      return NextResponse.json(
        { ok: false, error: quota.reason, retryAfterSeconds: quota.retryAfterSeconds },
        { status: 429 }
      );
    }

    const otp = generateAdminOtpCode();
    const challengeId = generateChallengeId();
    const expiresAt = Date.now() + ADMIN_OTP_TTL_MS;
    const otpHash = hashAdminOtp(challengeId, otp, resolvedEmail);

    await registerOtpChallenge(challengeId, resolvedEmail, expiresAt);

    const emailRes = await sendAdminOtpViaBrevo({
      email: resolvedEmail,
      role: resolvedRole,
      otp,
      expiresMinutes: 5,
    });

    let delivery: 'email' | 'dev_console' = 'email';
    if (!emailRes.sent) {
      const brevoMissingInLocalDev =
        !process.env.BREVO_API_KEY?.trim() &&
        process.env.NODE_ENV === 'development' &&
        isLocalhost;

      if (brevoMissingInLocalDev) {
        delivery = 'dev_console';
        console.info(
          `\n========================================\n[LOCALHOST DEV ADMIN OTP]\nEmail: ${resolvedEmail}\nRole:  ${resolvedRole}\nOTP:   ${otp}\n(Set BREVO_API_KEY in .env.local for real email delivery)\n========================================\n`
        );
      } else {
        return NextResponse.json(
          {
            ok: false,
            error: 'Unable to send OTP verification email. Please check email configuration and try again.',
          },
          { status: 503 }
        );
      }
    }

    const challengeToken = await signOtpChallengeToken({
      challengeId,
      role: resolvedRole,
      email: resolvedEmail,
      uid: resolvedUid,
      otpHash,
      exp: expiresAt,
    });

    const res = NextResponse.json({
      ok: true,
      otpRequired: true,
      role: resolvedRole,
      email: resolvedEmail,
      maskedEmail: maskEmail(resolvedEmail),
      expiresInSeconds: Math.floor(ADMIN_OTP_TTL_MS / 1000),
      delivery,
    });

    res.cookies.set(OTP_CHALLENGE_COOKIE, challengeToken, {
      httpOnly: true,
      sameSite: 'strict',
      secure: isSecureCookie,
      path: '/',
      maxAge: Math.floor(ADMIN_OTP_TTL_MS / 1000),
    });

    // Clear any stale admin session until OTP verification completes
    res.cookies.set('mcs_admin_session', '', {
      httpOnly: true,
      sameSite: 'strict',
      secure: isSecureCookie,
      path: '/',
      maxAge: 0,
    });

    return res;
  } catch (err) {
    console.error('Session issue error:', err);
    return NextResponse.json({ ok: false, error: 'Invalid request payload.' }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  const host = req.headers.get('host') || '';
  const isLocalhost = host.startsWith('localhost') || host.startsWith('127.0.0.1');
  const isSecureCookie = process.env.NODE_ENV === 'production' && !isLocalhost;
  const res = NextResponse.json({ ok: true });
  res.cookies.set('mcs_admin_session', '', {
    httpOnly: true,
    sameSite: 'strict',
    secure: isSecureCookie,
    path: '/',
    maxAge: 0,
  });
  res.cookies.set(OTP_CHALLENGE_COOKIE, '', {
    httpOnly: true,
    sameSite: 'strict',
    secure: isSecureCookie,
    path: '/',
    maxAge: 0,
  });
  return res;
}
