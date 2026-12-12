import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { firebaseConfig } from '@/lib/firebase/config';
import {
  deleteFirestoreDocWithToken,
  getFirestoreDocWithToken,
  getServiceAccountAccessToken,
  runFirestoreQueryWithStatus,
  runFirestoreQueryWithToken,
  sanitizeFcmTopicSegment,
  sendFcmTopicNotification,
  setFirestoreDocWithToken,
} from '@/lib/firebase/serverAdmin';
import { verifySessionToken } from '@/lib/security/sessionToken';
import { STAFF_ROLE_SET } from '@/lib/security/roles';
import { sanitizeRecordForStudentPortal } from '@/lib/security/sanitizeActor';

const DATA_FILE = path.join(
  process.env.VERCEL ? '/tmp' : process.cwd(),
  '.school-sync-cache.json'
);

interface SyncSnapshot {
  invoices: Record<string, any[]>;
  results: Record<string, any[]>;
  admitCards: Record<string, any[]>;
  attendance: Record<string, any[]>;
  students: Record<string, any>;
}

function readSnapshot(): SyncSnapshot {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf-8');
      return JSON.parse(raw) as SyncSnapshot;
    }
  } catch {
    // ignore corrupt cache
  }
  return { invoices: {}, results: {}, admitCards: {}, attendance: {}, students: {} };
}

function writeSnapshot(snap: SyncSnapshot): void {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(snap), 'utf-8');
  } catch (err) {
    console.warn('[api/store/sync] write failed:', err);
  }
}

function flattenClassAttendanceForStudent(
  classAttendanceDocs: Record<string, any>[],
  studentId: string
): any[] {
  const cleanId = studentId.toUpperCase();
  const out: any[] = [];
  for (const doc of classAttendanceDocs) {
    if (!Array.isArray(doc.entries)) continue;
    const match = doc.entries.find(
      (e: any) => String(e?.studentId || '').toUpperCase() === cleanId
    );
    if (match) {
      out.push({
        id: `ATT-${doc.classId}-${doc.date}-${cleanId}`,
        classId: doc.classId,
        studentId: cleanId,
        date: doc.date,
        status: match.status,
        markedBy: doc.markedBy || '',
      });
    }
  }
  return out;
}

export async function GET(req: NextRequest) {
  const studentId = req.nextUrl.searchParams.get('studentId')?.trim().toUpperCase();
  const classId = req.nextUrl.searchParams.get('classId')?.trim();

  if (!studentId) {
    return NextResponse.json({ ok: false, error: 'Missing studentId' }, { status: 400 });
  }

  const authHeader = req.headers.get('authorization') || '';
  const bearerPortalToken = authHeader.toLowerCase().startsWith('bearer ')
    ? authHeader.slice(7).trim()
    : '';
  const adminToken = req.cookies.get('mcs_admin_session')?.value;
  const portalToken = req.cookies.get('mcs_portal_session')?.value || bearerPortalToken;
  const fbStudentToken = req.cookies.get('mcs_portal_fb')?.value;
  const adminSess = await verifySessionToken(adminToken);
  const portalSess = await verifySessionToken(portalToken);

  const isAuthorizedStudent =
    portalSess && portalSess.role === 'student' && portalSess.uid === studentId;
  if (!adminSess && !isAuthorizedStudent) {
    return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  }

  const snap = readSnapshot();
  let stu = snap.students[studentId] || null;
  let invoices = snap.invoices[studentId] || [];
  let results = (snap.results[studentId] || []).filter((r: any) => r.published === true);
  let effectiveClassId = classId || stu?.classId || '';
  let admitCards = effectiveClassId
    ? (snap.admitCards[effectiveClassId] || []).filter((c: any) => c.published === true)
    : [];
  let attendance = snap.attendance[studentId] || [];

  // Primary: fetch authoritative data via Firebase Service Account (works across all phones without student Auth users)
  const adminAuth = await getServiceAccountAccessToken();
  const bearerToken = adminAuth?.accessToken || fbStudentToken || '';
  const projectId = adminAuth?.projectId || firebaseConfig.projectId;

  if (bearerToken) {
    try {
      let fsStudent = await getFirestoreDocWithToken(
        bearerToken,
        'students',
        studentId,
        projectId
      );
      if (!fsStudent) {
        const matches = await runFirestoreQueryWithToken(
          bearerToken,
          'students',
          'studentId',
          studentId,
          undefined,
          projectId
        );
        fsStudent = matches[0] || null;
      }
      if (fsStudent) {
        stu = fsStudent;
        effectiveClassId = stu?.classId || effectiveClassId;
      }

      const [fsInvoicesRes, fsResultsRes, fsCardsRes, fsAttendanceRes] = await Promise.all([
        runFirestoreQueryWithStatus(bearerToken, 'fee_invoices', 'studentId', studentId, undefined, projectId),
        runFirestoreQueryWithStatus(
          bearerToken,
          'results',
          'studentId',
          studentId,
          { fieldPath: 'published', value: true },
          projectId
        ),
        effectiveClassId
          ? runFirestoreQueryWithStatus(
              bearerToken,
              'admit_cards',
              'classId',
              effectiveClassId,
              { fieldPath: 'published', value: true },
              projectId
            )
          : Promise.resolve({ ok: false, docs: [] }),
        effectiveClassId
          ? runFirestoreQueryWithStatus(
              bearerToken,
              'attendance',
              'classId',
              effectiveClassId,
              undefined,
              projectId
            )
          : Promise.resolve({ ok: false, docs: [] }),
      ]);

      if (fsInvoicesRes.ok) invoices = fsInvoicesRes.docs;
      if (fsResultsRes.ok) results = fsResultsRes.docs;
      if (fsCardsRes.ok) admitCards = fsCardsRes.docs;
      if (fsAttendanceRes.ok) {
        attendance = flattenClassAttendanceForStudent(fsAttendanceRes.docs, studentId);
      }
    } catch {
      // keep snapshot fallback
    }
  }

  const rawSafeStudent = stu
    ? { ...stu, id: stu.id || studentId, studentId: stu.studentId || studentId, portalPassword: '' }
    : null;

  const isStudentView = !adminSess;
  const safeStudent =
    isStudentView && rawSafeStudent
      ? sanitizeRecordForStudentPortal(rawSafeStudent, 'School Administration')
      : rawSafeStudent;

  return NextResponse.json(
    {
      ok: true,
      student: safeStudent,
      invoices: isStudentView
        ? invoices.map((inv: any) => sanitizeRecordForStudentPortal(inv, 'Accounts Office'))
        : invoices,
      results: isStudentView
        ? results.map((r: any) => sanitizeRecordForStudentPortal(r, 'Academic Evaluation Cell'))
        : results,
      admitCards: isStudentView
        ? admitCards.map((c: any) => sanitizeRecordForStudentPortal(c, 'Examination Cell'))
        : admitCards,
      attendance: isStudentView
        ? attendance.map((a: any) => sanitizeRecordForStudentPortal(a, 'Class Teacher'))
        : attendance,
    },
    {
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      },
    }
  );
}

async function isTeacherAssignedToClass(
  adminAuth: { accessToken: string; projectId: string } | null,
  email: string,
  classId: string
): Promise<boolean> {
  if (!adminAuth || !email || !classId) return false;
  const clsDoc = await getFirestoreDocWithToken(
    adminAuth.accessToken,
    'classes',
    classId,
    adminAuth.projectId
  );
  if (!clsDoc) return false;
  return (
    String(clsDoc.classTeacherEmail || '')
      .trim()
      .toLowerCase() === email.trim().toLowerCase()
  );
}

async function resolveUniqueStudentId(
  adminAuth: { accessToken: string; projectId: string } | null,
  snap: SyncSnapshot,
  preferredId?: string
): Promise<string> {
  const year = new Date().getFullYear();
  const cleanPref = String(preferredId || '').trim().toUpperCase();

  const isTaken = async (candidate: string): Promise<boolean> => {
    if (!candidate) return true;
    if (snap.students[candidate]) return true;
    if (!adminAuth) return false;
    const byDoc = await getFirestoreDocWithToken(
      adminAuth.accessToken,
      'students',
      candidate,
      adminAuth.projectId
    );
    if (byDoc) return true;
    const byField = await runFirestoreQueryWithToken(
      adminAuth.accessToken,
      'students',
      'studentId',
      candidate,
      undefined,
      adminAuth.projectId
    );
    return byField.length > 0;
  };

  if (cleanPref && !(await isTaken(cleanPref))) {
    return cleanPref;
  }

  for (let i = 0; i < 20; i++) {
    const code = crypto.randomInt(100000, 1000000);
    const candidate = `MCS-${year}-${code}`;
    if (!(await isTaken(candidate))) {
      return candidate;
    }
  }

  return `MCS-${year}-${Date.now().toString().slice(-6)}`;
}

export async function POST(req: NextRequest) {
  const cookieToken = req.cookies.get('mcs_admin_session')?.value;
  const session = await verifySessionToken(cookieToken);
  if (!session || !STAFF_ROLE_SET.has(session.role)) {
    return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const snap = readSnapshot();
    const adminAuth = await getServiceAccountAccessToken();
    const role = session.role;
    const sessionEmail = (session.email || '').trim().toLowerCase();

    const isFinanceAuthorized = role === 'superadmin' || role === 'accountant' || role === 'admin';
    const isClassAuthorized = role === 'superadmin' || role === 'admin' || role === 'registrar';
    const isStudentAuthorized = ['superadmin', 'admin', 'teacher', 'registrar'].includes(role);
    const isAcademicAuthorized = ['superadmin', 'admin', 'teacher'].includes(role);
    const isAdmissionsAuthorized = ['superadmin', 'admin', 'admissions_officer'].includes(role);
    const firestoreWrites: Promise<unknown>[] = [];
    const responsePayload: Record<string, any> = { ok: true };

    if (body.type === 'invoices' && body.studentId && Array.isArray(body.items)) {
      if (!isFinanceAuthorized) {
        return NextResponse.json(
          {
            ok: false,
            error: 'Forbidden: only SuperAdmin, General Admin, and Finance Admin can modify fees.',
          },
          { status: 403 }
        );
      }
      const sid = String(body.studentId).trim().toUpperCase();
      snap.invoices[sid] = body.items;
      if (adminAuth && isFinanceAuthorized) {
        const itemsToPersist = body.singleInvoice ? [body.singleInvoice] : body.items;
        for (const inv of itemsToPersist) {
          if (inv?.id) {
            firestoreWrites.push(
              setFirestoreDocWithToken(
                adminAuth.accessToken,
                'fee_invoices',
                String(inv.id),
                { ...inv, studentId: String(inv.studentId || sid).trim().toUpperCase() },
                adminAuth.projectId
              )
            );
          }
        }
        if (body.notifyFee === true && body.singleInvoice) {
          const inv = body.singleInvoice;
          const label = String(inv.month || inv.term || 'School Fee').trim();
          const amt = Number(inv.amount || 0);
          const due = String(inv.dueDate || '').trim();
          firestoreWrites.push(
            sendFcmTopicNotification({
              topic: `student_${sanitizeFcmTopicSegment(sid)}`,
              title: `New Fee Added: ${label}`,
              body: `Fee of ₹${amt} has been added${due ? ` (Due ${due})` : ''}. Open the Fee tab for full details.`,
              data: { type: 'fee', studentId: sid },
            })
          );
        }
      }
    } else if (body.type === 'deleteInvoice' && body.invoiceId) {
      if (!isFinanceAuthorized) {
        return NextResponse.json(
          {
            ok: false,
            error:
              'Forbidden: only SuperAdmin, General Admin, and Finance Admin can delete invoices.',
          },
          { status: 403 }
        );
      }
      const targetId = String(body.invoiceId);
      const sid = body.studentId ? String(body.studentId).trim().toUpperCase() : '';
      if (sid && Array.isArray(snap.invoices[sid])) {
        snap.invoices[sid] = snap.invoices[sid].filter((i: any) => i.id !== targetId);
      }
      if (adminAuth) {
        firestoreWrites.push(
          deleteFirestoreDocWithToken(
            adminAuth.accessToken,
            'fee_invoices',
            targetId,
            adminAuth.projectId
          )
        );
      }
    } else if (body.type === 'results' && body.studentId && Array.isArray(body.items)) {
      if (!isAcademicAuthorized) {
        return NextResponse.json(
          { ok: false, error: 'Forbidden: role cannot modify student results.' },
          { status: 403 }
        );
      }
      const sid = String(body.studentId).trim().toUpperCase();
      if (role === 'teacher') {
        const classIdsToCheck = new Set<string>(
          body.items.map((r: any) => String(r?.classId || '').trim()).filter(Boolean)
        );
        for (const cid of classIdsToCheck) {
          if (!(await isTeacherAssignedToClass(adminAuth, sessionEmail, cid))) {
            return NextResponse.json(
              { ok: false, error: 'Forbidden: teachers can only edit results for their own assigned class.' },
              { status: 403 }
            );
          }
        }
      }
      snap.results[sid] = body.items;
      if (adminAuth) {
        for (const r of body.items) {
          if (r?.id) {
            firestoreWrites.push(
              setFirestoreDocWithToken(
                adminAuth.accessToken,
                'results',
                String(r.id),
                { ...r, studentId: String(r.studentId || sid).trim().toUpperCase() },
                adminAuth.projectId
              )
            );
          }
        }
        if (body.notifyStudentResult?.published === true) {
          const r = body.notifyStudentResult;
          const term = String(r.termTitle || 'Examination Result').trim();
          const pct = r.percentage ? ` (${r.percentage})` : '';
          firestoreWrites.push(
            sendFcmTopicNotification({
              topic: `student_${sanitizeFcmTopicSegment(sid)}`,
              title: `Result Released: ${term}`,
              body: `Your ${term} report card${pct} is now live. Open the Result tab to view & download.`,
              data: { type: 'result', studentId: sid },
            })
          );
        }
      }
    } else if (body.type === 'notifyClassResult' && body.classId) {
      if (!isAcademicAuthorized) {
        return NextResponse.json({ ok: false, error: 'Forbidden' }, { status: 403 });
      }
      const cid = String(body.classId);
      if (role === 'teacher' && !(await isTeacherAssignedToClass(adminAuth, sessionEmail, cid))) {
        return NextResponse.json({ ok: false, error: 'Forbidden: not assigned to this class.' }, { status: 403 });
      }
      if (adminAuth) {
        const term = String(body.termTitle || 'Examination Results').trim();
        const clsLabel = String(body.className || 'your class').trim();
        firestoreWrites.push(
          sendFcmTopicNotification({
            topic: `class_${sanitizeFcmTopicSegment(cid)}`,
            title: `Class Result Published: ${term}`,
            body: `${term} results for ${clsLabel} are now released. Open the Result tab to view your report card.`,
            data: { type: 'result', classId: cid },
          })
        );
      }
    } else if (body.type === 'deleteResult' && body.resultId) {
      if (!isAcademicAuthorized) {
        return NextResponse.json({ ok: false, error: 'Forbidden' }, { status: 403 });
      }
      const rid = String(body.resultId);
      if (role === 'teacher' && adminAuth) {
        const existingRes = await getFirestoreDocWithToken(
          adminAuth.accessToken,
          'results',
          rid,
          adminAuth.projectId
        );
        if (
          existingRes?.classId &&
          !(await isTeacherAssignedToClass(adminAuth, sessionEmail, String(existingRes.classId)))
        ) {
          return NextResponse.json({ ok: false, error: 'Forbidden: not assigned to this class.' }, { status: 403 });
        }
      }
      const sid = body.studentId ? String(body.studentId).trim().toUpperCase() : '';
      if (sid && Array.isArray(snap.results[sid])) {
        snap.results[sid] = snap.results[sid].filter((r: any) => r.id !== rid);
      }
      if (adminAuth) {
        firestoreWrites.push(
          deleteFirestoreDocWithToken(adminAuth.accessToken, 'results', rid, adminAuth.projectId)
        );
      }
    } else if (body.type === 'admitCards' && body.classId && Array.isArray(body.items)) {
      if (!isAcademicAuthorized) {
        return NextResponse.json(
          { ok: false, error: 'Forbidden: role cannot modify admit cards.' },
          { status: 403 }
        );
      }
      const cid = String(body.classId);
      if (role === 'teacher' && !(await isTeacherAssignedToClass(adminAuth, sessionEmail, cid))) {
        return NextResponse.json(
          { ok: false, error: 'Forbidden: teachers can only edit admit cards for their own class.' },
          { status: 403 }
        );
      }
      snap.admitCards[cid] = body.items;
      if (adminAuth) {
        for (const c of body.items) {
          if (c?.id) {
            firestoreWrites.push(
              setFirestoreDocWithToken(
                adminAuth.accessToken,
                'admit_cards',
                String(c.id),
                c,
                adminAuth.projectId
              )
            );
          }
        }
        if (body.notifyAdmitCard?.published === true) {
          const c = body.notifyAdmitCard;
          const title = String(c.examTitle || 'Examination').trim();
          const cls = `${String(c.className || '').trim()}${c.sectionName ? `-${String(c.sectionName).trim()}` : ''}`.trim();
          firestoreWrites.push(
            sendFcmTopicNotification({
              topic: `class_${sanitizeFcmTopicSegment(cid)}`,
              title: `Admit Card Released: ${title}`,
              body: `Official hall ticket for ${cls || 'your class'} is now live. Open the AdmitCard tab to view & download.`,
              data: { type: 'admit_card', classId: cid },
            })
          );
        }
      }
    } else if (body.type === 'deleteAdmitCard' && body.cardId) {
      if (!isAcademicAuthorized) {
        return NextResponse.json({ ok: false, error: 'Forbidden' }, { status: 403 });
      }
      const cardId = String(body.cardId);
      const cid = body.classId ? String(body.classId) : '';
      if (role === 'teacher' && adminAuth) {
        const existingCard = await getFirestoreDocWithToken(
          adminAuth.accessToken,
          'admit_cards',
          cardId,
          adminAuth.projectId
        );
        const checkCid = String(existingCard?.classId || cid);
        if (checkCid && !(await isTeacherAssignedToClass(adminAuth, sessionEmail, checkCid))) {
          return NextResponse.json({ ok: false, error: 'Forbidden: not assigned to this class.' }, { status: 403 });
        }
      }
      if (cid && Array.isArray(snap.admitCards[cid])) {
        snap.admitCards[cid] = snap.admitCards[cid].filter((c: any) => c.id !== cardId);
      }
      if (adminAuth) {
        firestoreWrites.push(
          deleteFirestoreDocWithToken(
            adminAuth.accessToken,
            'admit_cards',
            cardId,
            adminAuth.projectId
          )
        );
      }
    } else if (body.type === 'attendance') {
      if (!isAcademicAuthorized) {
        return NextResponse.json(
          { ok: false, error: 'Forbidden: role cannot modify attendance.' },
          { status: 403 }
        );
      }
      const rawCid = String(body.rawRecord?.classId || '');
      if (role === 'teacher' && rawCid && !(await isTeacherAssignedToClass(adminAuth, sessionEmail, rawCid))) {
        return NextResponse.json(
          { ok: false, error: 'Forbidden: teachers can only mark attendance for their own class.' },
          { status: 403 }
        );
      }
      if (body.studentId && Array.isArray(body.items)) {
        snap.attendance[String(body.studentId).toUpperCase()] = body.items;
      }
      if (adminAuth && body.rawRecord?.classId && body.rawRecord?.date) {
        const docId = `${body.rawRecord.classId}_${body.rawRecord.date}`;
        firestoreWrites.push(
          setFirestoreDocWithToken(
            adminAuth.accessToken,
            'attendance',
            docId,
            body.rawRecord,
            adminAuth.projectId
          )
        );
      }
    } else if (body.type === 'enrollStudent' && body.student) {
      if (!isStudentAuthorized) {
        return NextResponse.json(
          { ok: false, error: 'Forbidden: role cannot enroll students.' },
          { status: 403 }
        );
      }
      const targetCid = String(body.student.classId || '');
      if (role === 'teacher' && !(await isTeacherAssignedToClass(adminAuth, sessionEmail, targetCid))) {
        return NextResponse.json(
          { ok: false, error: 'Forbidden: teachers can only enroll students in their own assigned class.' },
          { status: 403 }
        );
      }

      const finalSid = await resolveUniqueStudentId(adminAuth, snap, body.student.studentId);
      const nowIso = new Date().toISOString();
      let savedInvoice: Record<string, any> | null = null;
      let computedFeeStatus = String(body.student.feeStatus || 'Cleared');

      if (body.initialInvoice && Number(body.initialInvoice.amount) > 0) {
        if (!isFinanceAuthorized) {
          return NextResponse.json(
            { ok: false, error: 'Forbidden: role cannot create fee invoices during enrollment.' },
            { status: 403 }
          );
        }
        const rawInv = body.initialInvoice;
        const amount = Number(rawInv.amount) || 0;
        const paidAmount = Math.min(amount, Math.max(0, Number(rawInv.paidAmount) || 0));
        const status =
          paidAmount >= amount && amount > 0
            ? 'Paid'
            : paidAmount > 0
              ? 'Partial'
              : 'Pending';
        computedFeeStatus = status === 'Paid' ? 'Cleared' : 'Pending';
        const invId = `INV-${finalSid}-${Date.now().toString().slice(-6)}-${crypto.randomInt(100, 1000)}`;
        const invoiceDoc: Record<string, any> = {
          ...rawInv,
          id: invId,
          studentId: finalSid,
          classId: String(rawInv.classId || targetCid || ''),
          amount,
          paidAmount,
          status,
          updatedAt: nowIso,
        };
        savedInvoice = invoiceDoc;
        const existingInvs = Array.isArray(snap.invoices[finalSid]) ? snap.invoices[finalSid] : [];
        snap.invoices[finalSid] = [invoiceDoc, ...existingInvs];
        if (adminAuth) {
          firestoreWrites.push(
            setFirestoreDocWithToken(
              adminAuth.accessToken,
              'fee_invoices',
              invId,
              invoiceDoc,
              adminAuth.projectId
            )
          );
          const label = String(invoiceDoc.month || invoiceDoc.term || 'School Fee').trim();
          firestoreWrites.push(
            sendFcmTopicNotification({
              topic: `student_${sanitizeFcmTopicSegment(finalSid)}`,
              title: `New Fee Added: ${label}`,
              body: `Fee of ₹${amount} has been added${invoiceDoc.dueDate ? ` (Due ${invoiceDoc.dueDate})` : ''}. Open the Fee tab for full details.`,
              data: { type: 'fee', studentId: finalSid },
            })
          );
        }
      }

      const finalStudent = {
        ...body.student,
        id: finalSid,
        studentId: finalSid,
        feeStatus: computedFeeStatus,
        updatedAt: nowIso,
      };
      snap.students[finalSid] = finalStudent;
      if (adminAuth) {
        firestoreWrites.push(
          setFirestoreDocWithToken(
            adminAuth.accessToken,
            'students',
            finalSid,
            finalStudent,
            adminAuth.projectId
          )
        );
      }

      responsePayload.studentId = finalSid;
      responsePayload.student = finalStudent;
      responsePayload.invoice = savedInvoice;
    } else if (body.type === 'student' && body.student?.studentId) {
      if (!isStudentAuthorized) {
        return NextResponse.json(
          { ok: false, error: 'Forbidden: role cannot modify student profiles.' },
          { status: 403 }
        );
      }
      const sid = String(body.student.studentId).trim().toUpperCase();
      const targetCid = String(body.student.classId || '');
      if (role === 'teacher' && !(await isTeacherAssignedToClass(adminAuth, sessionEmail, targetCid))) {
        return NextResponse.json(
          { ok: false, error: 'Forbidden: teachers can only edit students in their own assigned class.' },
          { status: 403 }
        );
      }
      let safeStudentPayload = { ...body.student, studentId: sid };
      if (adminAuth && role !== 'superadmin' && role !== 'admin') {
        const existingStu = await getFirestoreDocWithToken(
          adminAuth.accessToken,
          'students',
          sid,
          adminAuth.projectId
        );
        if (existingStu?.portalPassword) {
          safeStudentPayload = { ...safeStudentPayload, portalPassword: existingStu.portalPassword };
        }
      }
      snap.students[sid] = safeStudentPayload;
      if (adminAuth) {
        firestoreWrites.push(
          setFirestoreDocWithToken(
            adminAuth.accessToken,
            'students',
            sid,
            safeStudentPayload,
            adminAuth.projectId
          )
        );
      }
    } else if (body.type === 'class' && body.classData?.id) {
      if (!isClassAuthorized) {
        return NextResponse.json(
          { ok: false, error: 'Forbidden: role cannot create or update class folders.' },
          { status: 403 }
        );
      }
      const cls = body.classData;
      if (adminAuth) {
        firestoreWrites.push(
          setFirestoreDocWithToken(
            adminAuth.accessToken,
            'classes',
            String(cls.id),
            {
              ...cls,
              classTeacherEmail: String(cls.classTeacherEmail || '').trim().toLowerCase(),
              updatedAt: new Date().toISOString(),
            },
            adminAuth.projectId
          )
        );
      }
    } else if (body.type === 'deleteClass' && body.classId) {
      if (role !== 'superadmin' && role !== 'admin') {
        return NextResponse.json(
          { ok: false, error: 'Forbidden: only SuperAdmin or General Admin can delete class folders.' },
          { status: 403 }
        );
      }
      if (adminAuth) {
        firestoreWrites.push(
          deleteFirestoreDocWithToken(
            adminAuth.accessToken,
            'classes',
            String(body.classId),
            adminAuth.projectId
          )
        );
      }
    } else if (body.type === 'applicationStatus' && body.id && body.status) {
      if (!isAdmissionsAuthorized) {
        return NextResponse.json(
          { ok: false, error: 'Forbidden: role cannot update admissions applications.' },
          { status: 403 }
        );
      }
      if (adminAuth) {
        const appId = String(body.id).trim();
        const existingApp = await getFirestoreDocWithToken(
          adminAuth.accessToken,
          'applications',
          appId,
          adminAuth.projectId
        );
        if (existingApp) {
          firestoreWrites.push(
            setFirestoreDocWithToken(
              adminAuth.accessToken,
              'applications',
              appId,
              {
                ...existingApp,
                status: String(body.status),
                updatedBy: sessionEmail,
                updatedAt: new Date().toISOString(),
              },
              adminAuth.projectId
            )
          );
        }
      }
    } else if (body.type === 'bulkSnapshot') {
      if (role !== 'superadmin') {
        return NextResponse.json({ ok: true, skipped: true });
      }
      if (Array.isArray(body.students)) {
        for (const s of body.students) {
          if (s?.studentId) snap.students[String(s.studentId).toUpperCase()] = s;
        }
      }
      if (Array.isArray(body.invoices)) {
        const grouped: Record<string, any[]> = {};
        for (const inv of body.invoices) {
          const sid = String(inv?.studentId || '').toUpperCase();
          if (!sid) continue;
          grouped[sid] = grouped[sid] || [];
          grouped[sid].push(inv);
        }
        for (const [sid, list] of Object.entries(grouped)) {
          snap.invoices[sid] = list;
        }
      }
      if (Array.isArray(body.results)) {
        const grouped: Record<string, any[]> = {};
        for (const r of body.results) {
          const sid = String(r?.studentId || '').toUpperCase();
          if (!sid) continue;
          grouped[sid] = grouped[sid] || [];
          grouped[sid].push(r);
        }
        for (const [sid, list] of Object.entries(grouped)) {
          snap.results[sid] = list;
        }
      }
      if (Array.isArray(body.admitCards)) {
        const grouped: Record<string, any[]> = {};
        for (const c of body.admitCards) {
          const cid = String(c?.classId || '');
          if (!cid) continue;
          grouped[cid] = grouped[cid] || [];
          grouped[cid].push(c);
        }
        for (const [cid, list] of Object.entries(grouped)) {
          snap.admitCards[cid] = list;
        }
      }
    }

    writeSnapshot(snap);
    if (firestoreWrites.length > 0) {
      await Promise.allSettled(firestoreWrites);
    }
    return NextResponse.json(responsePayload);
  } catch (err) {
    console.error('[api/store/sync] error:', err);
    return NextResponse.json({ ok: false, error: 'Sync failed' }, { status: 500 });
  }
}
