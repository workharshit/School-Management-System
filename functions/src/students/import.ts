import { onCall, HttpsError } from 'firebase-functions/v2/https';
import * as admin from 'firebase-admin';

export interface RawStudentImportRow {
  studentId: string;
  firstName: string;
  lastName: string;
  dob: string;
  gender: string;
  className: string;
  sectionName: string;
  guardianName: string;
  guardianPhone: string;
  guardianEmail?: string;
}

export interface ValidatedImportRow {
  rowNumber: number;
  data: RawStudentImportRow;
  action: 'create' | 'update' | 'reject';
  classId?: string;
  errors: string[];
}

export interface BulkImportResponse {
  dryRun: boolean;
  totalRows: number;
  toCreate: number;
  toUpdate: number;
  toReject: number;
  rows: ValidatedImportRow[];
  committed?: boolean;
}

const ADMIN_TIER_ROLES = ['superadmin', 'admin'];

/**
 * Validates date string strictly in YYYY-MM-DD format with real calendar date.
 */
function isValidDate(dateStr: string): boolean {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr.trim())) return false;
  const [year, month, day] = dateStr.trim().split('-').map(Number);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const dateObj = new Date(year, month - 1, day);
  return (
    dateObj.getFullYear() === year &&
    dateObj.getMonth() === month - 1 &&
    dateObj.getDate() === day
  );
}

/**
 * bulkImportStudents Callable Cloud Function
 * Admin-tier only. Supports dry-run validation and commit batch execution.
 * Does NOT auto-create parent login accounts.
 */
export const bulkImportStudents = onCall(async (request): Promise<BulkImportResponse> => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Authentication required.');
  }

  const role = request.auth.token.role;
  if (!ADMIN_TIER_ROLES.includes(role)) {
    throw new HttpsError('permission-denied', 'Only admin-tier users can perform bulk student imports.');
  }

  const { rows: inputRows, dryRun = true } = request.data || {};
  if (!Array.isArray(inputRows) || inputRows.length === 0) {
    throw new HttpsError('invalid-argument', 'Input must contain a non-empty array of student rows.');
  }

  const db = admin.firestore();

  // 1. Fetch all existing classes in the database for reference validation
  const classesSnapshot = await db.collection('classes').get();
  const classMap = new Map<string, { id: string; name: string; section: string }>();

  classesSnapshot.forEach((doc) => {
    const data = doc.data();
    const name = (data.name || data.className || '').trim().toLowerCase();
    const section = (data.section || data.sectionName || '').trim().toLowerCase();
    const key = `${name}::${section}`;
    classMap.set(key, { id: doc.id, name: data.name || data.className, section: data.section || data.sectionName });
  });

  // 2. Fetch existing student IDs from database
  const studentIds = inputRows
    .map((r: any) => String(r.studentId || '').trim())
    .filter(Boolean);

  const existingStudentIds = new Set<string>();
  if (studentIds.length > 0) {
    // Check in chunks of 30 for FieldPath.documentId() 'in' query or direct doc gets
    const chunks = [];
    for (let i = 0; i < studentIds.length; i += 30) {
      chunks.push(studentIds.slice(i, i + 30));
    }

    for (const chunk of chunks) {
      const snap = await db.collection('students')
        .where(admin.firestore.FieldPath.documentId(), 'in', chunk)
        .get();
      snap.forEach((doc) => existingStudentIds.add(doc.id));
    }
  }

  // 3. Track duplicates within the uploaded file itself
  const fileStudentIdCounts = new Map<string, number>();
  for (const row of inputRows) {
    const sId = String(row.studentId || '').trim();
    if (sId) {
      fileStudentIdCounts.set(sId, (fileStudentIdCounts.get(sId) || 0) + 1);
    }
  }

  // 4. Validate every row
  const validatedRows: ValidatedImportRow[] = [];
  let toCreate = 0;
  let toUpdate = 0;
  let toReject = 0;

  for (let i = 0; i < inputRows.length; i++) {
    const raw = inputRows[i];
    const rowNumber = i + 1;
    const errors: string[] = [];

    const studentId = String(raw.studentId || '').trim();
    const firstName = String(raw.firstName || '').trim();
    const lastName = String(raw.lastName || '').trim();
    const dob = String(raw.dob || '').trim();
    const gender = String(raw.gender || '').trim();
    const className = String(raw.className || '').trim();
    const sectionName = String(raw.sectionName || '').trim();
    const guardianName = String(raw.guardianName || '').trim();
    const guardianPhone = String(raw.guardianPhone || '').trim();
    const guardianEmail = raw.guardianEmail ? String(raw.guardianEmail).trim() : '';

    // Field validations
    if (!studentId) {
      errors.push('Missing studentId');
    } else if (fileStudentIdCounts.get(studentId)! > 1) {
      errors.push(`Duplicate studentId '${studentId}' found within uploaded file`);
    }

    if (!firstName) errors.push('Missing firstName');
    if (!lastName) errors.push('Missing lastName');

    if (!dob) {
      errors.push('Missing dob (Date of Birth)');
    } else if (!isValidDate(dob)) {
      errors.push(`Invalid dob '${dob}'. Expected format: YYYY-MM-DD (e.g. 2016-04-15)`);
    }

    if (!gender) {
      errors.push('Missing gender');
    }

    // Class & Section reference validation
    const classKey = `${className.toLowerCase()}::${sectionName.toLowerCase()}`;
    const matchedClass = classMap.get(classKey);
    if (!className || !sectionName) {
      errors.push('Missing className or sectionName');
    } else if (!matchedClass) {
      errors.push(`Class '${className}' section '${sectionName}' does not exist in classes collection`);
    }

    if (!guardianName) errors.push('Missing guardianName');
    if (!guardianPhone) errors.push('Missing guardianPhone');

    // Determine action
    let action: 'create' | 'update' | 'reject';
    if (errors.length > 0) {
      action = 'reject';
      toReject++;
    } else if (existingStudentIds.has(studentId)) {
      action = 'update';
      toUpdate++;
    } else {
      action = 'create';
      toCreate++;
    }

    validatedRows.push({
      rowNumber,
      data: {
        studentId,
        firstName,
        lastName,
        dob,
        gender,
        className,
        sectionName,
        guardianName,
        guardianPhone,
        guardianEmail
      },
      action,
      classId: matchedClass ? matchedClass.id : undefined,
      errors
    });
  }

  // 5. If dryRun is true, return preview counts and validation details without writing anything
  if (dryRun) {
    return {
      dryRun: true,
      totalRows: inputRows.length,
      toCreate,
      toUpdate,
      toReject,
      rows: validatedRows,
      committed: false
    };
  }

  // 6. Commit Mode: Write in batches chunked at 500 ops
  const rowsToCommit = validatedRows.filter((r) => r.action === 'create' || r.action === 'update');

  // Each student requires 2 writes: students/{studentId} and enrollments/{studentId}_{classId}
  // Max batch size is 500 ops -> 250 students per batch
  const BATCH_SIZE = 200;
  for (let b = 0; b < rowsToCommit.length; b += BATCH_SIZE) {
    const chunk = rowsToCommit.slice(b, b + BATCH_SIZE);
    const batch = db.batch();

    for (const item of chunk) {
      const { data, classId } = item;
      const studentRef = db.collection('students').doc(data.studentId);
      const enrollmentRef = db.collection('enrollments').doc(`${data.studentId}_${classId}`);

      // 1. Write students document (NO parent login accounts auto-created)
      batch.set(
        studentRef,
        {
          id: data.studentId,
          studentId: data.studentId,
          firstName: data.firstName,
          lastName: data.lastName,
          dob: data.dob,
          gender: data.gender,
          classId,
          className: data.className,
          sectionName: data.sectionName,
          guardianName: data.guardianName,
          guardianPhone: data.guardianPhone,
          guardianEmail: data.guardianEmail || '',
          status: 'active',
          updatedAt: admin.firestore.FieldValue.serverTimestamp()
        },
        { merge: true }
      );

      // 2. Write enrollments document linked to classId
      batch.set(
        enrollmentRef,
        {
          id: `${data.studentId}_${classId}`,
          studentId: data.studentId,
          classId,
          className: data.className,
          sectionName: data.sectionName,
          academicYear: '2026-2027',
          status: 'enrolled',
          enrolledAt: admin.firestore.FieldValue.serverTimestamp()
        },
        { merge: true }
      );
    }

    await batch.commit();
  }

  // 7. Write a SINGLE summarized audit log entry for the entire batch
  const classesReferenced = Array.from(new Set(rowsToCommit.map((r) => `${r.data.className}-${r.data.sectionName}`)));

  await db.collection('audit_logs').add({
    userId: request.auth.uid,
    action: 'BULK_STUDENT_IMPORT_COMMIT',
    tableName: 'students',
    recordId: 'batch',
    timestamp: admin.firestore.FieldValue.serverTimestamp(),
    metadata: {
      totalRows: inputRows.length,
      createdCount: toCreate,
      updatedCount: toUpdate,
      rejectedCount: toReject,
      classesReferenced
    }
  });

  return {
    dryRun: false,
    totalRows: inputRows.length,
    toCreate,
    toUpdate,
    toReject,
    rows: validatedRows,
    committed: true
  };
});
