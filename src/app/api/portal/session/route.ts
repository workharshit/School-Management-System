import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { firebaseConfig } from '@/lib/firebase/config';
import {
  getFirestoreDocWithToken,
  getServiceAccountAccessToken,
  runFirestoreQueryWithToken,
} from '@/lib/firebase/serverAdmin';
import { signSessionToken } from '@/lib/security/sessionToken';
import { sanitizeRecordForStudentPortal } from '@/lib/security/sanitizeActor';

const DATA_FILE = path.join(
  process.env.VERCEL ? '/tmp' : process.cwd(),
  '.school-sync-cache.json'
);

const loginRateMap = new Map<string, { count: number; resetAt: number }>();
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 10;

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = loginRateMap.get(ip);
  if (!entry || entry.resetAt < now) {
    loginRateMap.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return true;
  }
  if (entry.count >= MAX_ATTEMPTS) return false;
  entry.count += 1;
  return true;
}

export async function POST(req: NextRequest) {
  try {
    const ip =
      req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      req.headers.get('x-real-ip') ||
      'unknown';

    if (!checkRateLimit(ip)) {
      return NextResponse.json(
        { ok: false, error: 'Too many login attempts. Please wait 15 minutes.' },
        { status: 429 }
      );
    }

    const body = await req.json();
    const studentId = String(body?.studentId || '').trim().toUpperCase();
    const password = String(body?.password || '').trim();

    if (!studentId || !password) {
      return NextResponse.json(
        { ok: false, error: 'Student ID and password are required.' },
        { status: 400 }
      );
    }

    let fbIdToken = '';
    let studentRecord: any = null;

    // 1. Primary (Server-Side Firestore via Service Account — zero per-student Firebase Auth users)
    const adminAuth = await getServiceAccountAccessToken();
    if (adminAuth) {
      studentRecord = await getFirestoreDocWithToken(
        adminAuth.accessToken,
        'students',
        studentId,
        adminAuth.projectId
      );
      if (!studentRecord) {
        const matches = await runFirestoreQueryWithToken(
          adminAuth.accessToken,
          'students',
          'studentId',
          studentId,
          undefined,
          adminAuth.projectId
        );
        studentRecord = matches[0] || null;
      }

      if (!studentRecord && fs.existsSync(DATA_FILE)) {
        try {
          const snap = JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8'));
          studentRecord = snap?.students?.[studentId] || null;
        } catch {
          studentRecord = null;
        }
      }

      const expectedPassword = String(studentRecord?.portalPassword || 'Student@2026');
      if (!studentRecord || password !== expectedPassword) {
        return NextResponse.json(
          { ok: false, error: 'Invalid Student ID or password.' },
          { status: 401 }
        );
      }
    } else {
      // 2. Fallback when Service Account env var is not configured yet
      const studentEmail = `${studentId.toLowerCase()}@student.publicschool.example.org`;
      const fbRes = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${firebaseConfig.apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: studentEmail,
            password,
            returnSecureToken: true,
          }),
        }
      );

      if (fbRes.ok) {
        const fbJson = await fbRes.json();
        fbIdToken = fbJson.idToken || '';
      } else {
        if (fs.existsSync(DATA_FILE)) {
          try {
            const snap = JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8'));
            studentRecord = snap?.students?.[studentId] || null;
          } catch {
            studentRecord = null;
          }
        }
        const expectedPassword = String(studentRecord?.portalPassword || 'Student@2026');
        if (!studentRecord || password !== expectedPassword) {
          return NextResponse.json(
            { ok: false, error: 'Invalid Student ID or password.' },
            { status: 401 }
          );
        }
      }
    }

    const isMobileClient = body?.client === 'android' || body?.client === 'mobile';
    const sessionTtlMs = isMobileClient ? 30 * 24 * 60 * 60 * 1000 : 8 * 60 * 60 * 1000;

    const token = await signSessionToken({
      role: 'student',
      email: studentId,
      uid: studentId,
      exp: Date.now() + sessionTtlMs,
    });

    const safeStudent = studentRecord
      ? sanitizeRecordForStudentPortal(
          {
            ...studentRecord,
            id: studentRecord.id || studentId,
            studentId: studentRecord.studentId || studentId,
            portalPassword: '',
          },
          'School Administration'
        )
      : {
          id: studentId,
          studentId,
          firstName: 'Student',
          lastName: '',
          classId: '',
          className: '',
          sectionName: '',
          portalPassword: '',
        };

    const res = NextResponse.json({
      ok: true,
      token,
      student: safeStudent,
    });

    res.cookies.set('mcs_portal_session', token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 8 * 60 * 60,
      secure: process.env.NODE_ENV === 'production',
    });

    if (fbIdToken) {
      res.cookies.set('mcs_portal_fb', fbIdToken, {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        maxAge: 55 * 60,
        secure: process.env.NODE_ENV === 'production',
      });
    }

    return res;
  } catch (err) {
    console.error('[api/portal/session] error:', err);
    return NextResponse.json({ ok: false, error: 'Login failed.' }, { status: 500 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set('mcs_portal_session', '', {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  res.cookies.set('mcs_portal_fb', '', {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  return res;
}
