import { NextRequest, NextResponse } from 'next/server';
import {
  getServiceAccountAccessToken,
  listFirestoreCollectionWithToken,
  runFirestoreQueryWithToken,
} from '@/lib/firebase/serverAdmin';
import { STAFF_ROLE_SET } from '@/lib/security/roles';
import { verifySessionToken } from '@/lib/security/sessionToken';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const cookieToken = req.cookies.get('mcs_admin_session')?.value;
  const session = await verifySessionToken(cookieToken);

  if (!session || !STAFF_ROLE_SET.has(session.role)) {
    return NextResponse.json(
      { ok: false, error: 'Unauthorized: valid staff session required.' },
      { status: 401 }
    );
  }

  const role = session.role;
  const emailLower = (session.email || '').trim().toLowerCase();

  const adminAuth = await getServiceAccountAccessToken();
  if (!adminAuth?.accessToken) {
    return NextResponse.json({
      ok: true,
      configured: false,
      role,
      email: emailLower,
      data: {},
    });
  }

  const { accessToken, projectId } = adminAuth;

  try {
    // 1. Resolve classes and (for teachers) strict assigned class scope
    const canReadClasses = [
      'superadmin',
      'admin',
      'accountant',
      'it_support',
      'admissions_officer',
      'registrar',
      'teacher',
    ].includes(role);

    let classes: Record<string, any>[] | null = null;
    const assignedClassIds = new Set<string>();

    if (canReadClasses) {
      const clsRes = await listFirestoreCollectionWithToken(accessToken, 'classes', 200, projectId);
      const allClasses = clsRes.ok ? clsRes.docs : [];
      if (role === 'teacher') {
        classes = allClasses.filter(
          (c) => String(c.classTeacherEmail || '').trim().toLowerCase() === emailLower
        );
        classes.forEach((c) => {
          if (c.id) assignedClassIds.add(String(c.id));
        });
      } else {
        classes = allClasses;
      }
    }

    // 2. Determine allowed collections strictly by role
    const canReadStudents = [
      'superadmin',
      'admin',
      'accountant',
      'it_support',
      'counsellor',
      'registrar',
      'teacher',
    ].includes(role);
    const canReadInvoices = ['superadmin', 'accountant', 'admin', 'teacher'].includes(role);
    const canReadAcademics = ['superadmin', 'admin', 'teacher'].includes(role);
    const canReadAdmissions = ['superadmin', 'admin', 'it_support', 'admissions_officer'].includes(
      role
    );
    const canReadApprovals = ['superadmin', 'teacher', 'accountant'].includes(role);

    const [
      studentsRes,
      invoicesRes,
      resultsRes,
      admitCardsRes,
      attendanceRes,
      applicationsRes,
      approvalsRes,
    ] = await Promise.all([
      canReadStudents
        ? listFirestoreCollectionWithToken(accessToken, 'students', 300, projectId)
        : Promise.resolve(null),
      canReadInvoices
        ? listFirestoreCollectionWithToken(accessToken, 'fee_invoices', 400, projectId)
        : Promise.resolve(null),
      canReadAcademics
        ? listFirestoreCollectionWithToken(accessToken, 'results', 400, projectId)
        : Promise.resolve(null),
      canReadAcademics
        ? listFirestoreCollectionWithToken(accessToken, 'admit_cards', 200, projectId)
        : Promise.resolve(null),
      canReadAcademics
        ? listFirestoreCollectionWithToken(accessToken, 'attendance', 300, projectId)
        : Promise.resolve(null),
      canReadAdmissions
        ? listFirestoreCollectionWithToken(accessToken, 'applications', 300, projectId)
        : Promise.resolve(null),
      canReadApprovals
        ? role === 'superadmin'
          ? listFirestoreCollectionWithToken(accessToken, 'pending_approvals', 200, projectId)
          : runFirestoreQueryWithToken(
              accessToken,
              'pending_approvals',
              'requestedBy',
              emailLower,
              undefined,
              projectId
            ).then((docs) => ({ ok: true, docs }))
        : Promise.resolve(null),
    ]);

    // Filter teacher datasets strictly to their assigned classes & scrub student portalPassword for non-superadmins
    let students: Record<string, any>[] | null = studentsRes?.ok ? studentsRes.docs : canReadStudents ? [] : null;
    if (students) {
      if (role === 'teacher') {
        students = students.filter((s) => assignedClassIds.has(String(s.classId || '')));
      }
      if (role !== 'superadmin' && role !== 'admin') {
        students = students.map((s) => ({ ...s, portalPassword: '' }));
      }
    }

    const allowedStudentIds = new Set(
      (students || []).map((s) => String(s.studentId || s.id || '').trim().toUpperCase())
    );

    let invoices: Record<string, any>[] | null = invoicesRes?.ok ? invoicesRes.docs : canReadInvoices ? [] : null;
    if (invoices && role === 'teacher') {
      invoices = invoices.filter(
        (inv) =>
          assignedClassIds.has(String(inv.classId || '')) ||
          allowedStudentIds.has(String(inv.studentId || '').trim().toUpperCase())
      );
    }

    let results: Record<string, any>[] | null = resultsRes?.ok ? resultsRes.docs : canReadAcademics ? [] : null;
    if (results && role === 'teacher') {
      results = results.filter((r) => assignedClassIds.has(String(r.classId || '')));
    }

    let admitCards: Record<string, any>[] | null = admitCardsRes?.ok
      ? admitCardsRes.docs
      : canReadAcademics
        ? []
        : null;
    if (admitCards && role === 'teacher') {
      admitCards = admitCards.filter((c) => assignedClassIds.has(String(c.classId || '')));
    }

    let attendance: Record<string, any>[] | null = attendanceRes?.ok
      ? attendanceRes.docs
      : canReadAcademics
        ? []
        : null;
    if (attendance && role === 'teacher') {
      attendance = attendance.filter((a) => assignedClassIds.has(String(a.classId || '')));
    }

    const applications: Record<string, any>[] | null = applicationsRes?.ok
      ? applicationsRes.docs
      : canReadAdmissions
        ? []
        : null;

    const approvals: Record<string, any>[] | null = approvalsRes?.ok
      ? approvalsRes.docs
      : canReadApprovals
        ? []
        : null;

    return NextResponse.json(
      {
        ok: true,
        configured: true,
        role,
        email: emailLower,
        data: {
          classes,
          students,
          invoices,
          results,
          admitCards,
          attendance,
          applications,
          approvals,
        },
      },
      { headers: { 'Cache-Control': 'no-store, private, max-age=0' } }
    );
  } catch (err: any) {
    console.error('[/api/staff/workspace GET]', err);
    return NextResponse.json(
      { ok: false, error: 'Failed to load role workspace.' },
      { status: 500 }
    );
  }
}
