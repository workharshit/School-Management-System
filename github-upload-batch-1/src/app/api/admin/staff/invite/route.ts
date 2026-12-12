import { NextRequest, NextResponse } from 'next/server';
import { verifySessionToken } from '@/lib/security/sessionToken';
import { STAFF_ROLE_SET } from '@/lib/security/roles';
import {
  createFirebaseAuthAdminUser,
  getFirestoreDocWithToken,
  getServiceAccountAccessToken,
  listFirestoreCollectionWithToken,
  setFirestoreDocWithToken,
  updateFirebaseAuthAdminUser,
} from '@/lib/firebase/serverAdmin';
import { sendStaffWelcomeViaBrevo } from '@/lib/email/staffWelcome';

const STAFF_DIRECTORY_COLLECTION = 'staff_directory';
const SUPERADMIN_PRIMARY_EMAIL = (
  process.env.SUPERADMIN_EMAIL || 'superadmin@publicschool.example.org'
)
  .trim()
  .toLowerCase();

async function requireSuperAdmin(req: NextRequest) {
  const cookieToken = req.cookies.get('mcs_admin_session')?.value;
  const session = await verifySessionToken(cookieToken);
  if (!session) {
    return {
      errorRes: NextResponse.json(
        { success: false, error: 'Unauthorized: authenticated admin session required.' },
        { status: 401 }
      ),
    };
  }
  if (session.role !== 'superadmin') {
    return {
      errorRes: NextResponse.json(
        {
          success: false,
          error: 'Forbidden: Only SuperAdmin can create or modify admin accounts.',
        },
        { status: 403 }
      ),
    };
  }
  return { session };
}

export async function GET(req: NextRequest) {
  const authCheck = await requireSuperAdmin(req);
  if (authCheck.errorRes) return authCheck.errorRes;

  const adminAuth = await getServiceAccountAccessToken();
  if (!adminAuth?.accessToken) {
    return NextResponse.json({ success: true, staff: [], configured: false });
  }

  const list = await listFirestoreCollectionWithToken(
    adminAuth.accessToken,
    STAFF_DIRECTORY_COLLECTION,
    100,
    adminAuth.projectId
  );

  return NextResponse.json({
    success: true,
    configured: true,
    staff: list.ok ? list.docs : [],
  });
}

export async function POST(req: NextRequest) {
  const authCheck = await requireSuperAdmin(req);
  if (authCheck.errorRes) return authCheck.errorRes;

  try {
    const body = await req.json();
    const name = String(body?.name || '').trim();
    const email = String(body?.email || '').trim().toLowerCase();
    const password = String(body?.password || '');
    const department = String(body?.department || 'Administration').trim();
    const designation = String(body?.designation || '').trim();
    const role = String(body?.role || '').trim();

    if (!name || !email || !password || !role) {
      return NextResponse.json(
        { success: false, error: 'Full name, email, password, and role are required.' },
        { status: 400 }
      );
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { success: false, error: 'Please enter a valid email address.' },
        { status: 400 }
      );
    }

    if (password.length < 8) {
      return NextResponse.json(
        { success: false, error: 'Password must be at least 8 characters long.' },
        { status: 400 }
      );
    }

    if (!STAFF_ROLE_SET.has(role) || role === 'superadmin') {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid role selected. Creating another SuperAdmin is not permitted.',
        },
        { status: 403 }
      );
    }

    if (email === SUPERADMIN_PRIMARY_EMAIL) {
      return NextResponse.json(
        { success: false, error: 'Cannot overwrite the primary SuperAdmin account.' },
        { status: 403 }
      );
    }

    const fbResult = await createFirebaseAuthAdminUser({
      email,
      password,
      displayName: name,
      role,
    });

    if (!fbResult.ok || !fbResult.uid) {
      const friendlyError =
        fbResult.code === 'EMAIL_EXISTS'
          ? 'An account with this email already exists in Firebase Authentication.'
          : fbResult.code === 'NOT_CONFIGURED'
            ? 'Server Firebase Service Account is not configured (FIREBASE_SERVICE_ACCOUNT_KEY).'
            : fbResult.error || 'Failed to create Firebase Auth account.';
      return NextResponse.json(
        { success: false, error: friendlyError },
        { status: fbResult.code === 'EMAIL_EXISTS' ? 409 : 412 }
      );
    }

    const staffId = `STF-${fbResult.uid.slice(0, 6).toUpperCase()}`;
    const staffRecord = {
      id: staffId,
      uid: fbResult.uid,
      name,
      email,
      department: department || 'Administration',
      designation: designation || role,
      role,
      disabled: false,
      mfaEnrolled: true,
      status: 'Active',
      createdBy: authCheck.session!.email,
      createdAt: new Date().toISOString(),
    };

    const adminAuth = await getServiceAccountAccessToken();
    if (adminAuth?.accessToken) {
      await setFirestoreDocWithToken(
        adminAuth.accessToken,
        STAFF_DIRECTORY_COLLECTION,
        fbResult.uid,
        staffRecord,
        adminAuth.projectId
      );
    }

    const host = req.headers.get('host') || 'publicschool.example.org';
    const proto = host.startsWith('localhost') || host.startsWith('127.0.0.1') ? 'http' : 'https';
    const loginUrl = `${proto}://${host}/login?mode=staff`;

    const emailRes = await sendStaffWelcomeViaBrevo({
      name,
      email,
      role,
      department: staffRecord.department,
      designation: staffRecord.designation,
      loginUrl,
    });

    return NextResponse.json({
      success: true,
      staff: staffRecord,
      emailSent: emailRes.sent,
      emailReason: emailRes.reason,
    });
  } catch (err: any) {
    console.error('[api/admin/staff/invite] POST failed:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to create admin account.' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const authCheck = await requireSuperAdmin(req);
  if (authCheck.errorRes) return authCheck.errorRes;

  try {
    const body = await req.json();
    const uid = String(body?.uid || '').trim();
    const role = body?.role ? String(body.role).trim() : undefined;
    const disabled = typeof body?.disabled === 'boolean' ? body.disabled : undefined;
    const password = body?.password ? String(body.password) : undefined;

    if (!uid) {
      return NextResponse.json(
        { success: false, error: 'Missing staff user ID (uid).' },
        { status: 400 }
      );
    }

    if (role !== undefined && (!STAFF_ROLE_SET.has(role) || role === 'superadmin')) {
      return NextResponse.json(
        { success: false, error: 'Invalid role or SuperAdmin promotion blocked.' },
        { status: 403 }
      );
    }

    if (password !== undefined && password.length < 8) {
      return NextResponse.json(
        { success: false, error: 'New password must be at least 8 characters.' },
        { status: 400 }
      );
    }

    const updateRes = await updateFirebaseAuthAdminUser({ uid, role, disabled, password });
    if (!updateRes.ok) {
      return NextResponse.json(
        { success: false, error: updateRes.error || 'Failed to update Firebase Auth user.' },
        { status: 500 }
      );
    }

    const adminAuth = await getServiceAccountAccessToken();
    if (adminAuth?.accessToken) {
      const existing = await getFirestoreDocWithToken(
        adminAuth.accessToken,
        STAFF_DIRECTORY_COLLECTION,
        uid,
        adminAuth.projectId
      );
      if (existing) {
        const updated = {
          ...existing,
          ...(role ? { role } : {}),
          ...(typeof disabled === 'boolean'
            ? { disabled, status: disabled ? 'Disabled' : 'Active' }
            : {}),
          updatedAt: new Date().toISOString(),
        };
        await setFirestoreDocWithToken(
          adminAuth.accessToken,
          STAFF_DIRECTORY_COLLECTION,
          uid,
          updated,
          adminAuth.projectId
        );
      }
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to update admin user.' },
      { status: 500 }
    );
  }
}
