import { describe, it, beforeAll, beforeEach, afterAll, expect } from 'vitest';
import {
  initializeTestEnvironment,
  RulesTestEnvironment,
  assertFails,
  assertSucceeds
} from '@firebase/rules-unit-testing';
import * as fs from 'fs';
import * as path from 'path';

const SUPERADMIN_CLAIMS = {
  role: 'superadmin',
  email: 'superadmin@publicschool.example.org',
  email_verified: true,
};

let testEnv: RulesTestEnvironment;
const PROJECT_ID = 'demo-school-project';

beforeAll(async () => {
  const rulesPath = path.resolve(__dirname, '../../firestore.rules');
  const rules = fs.readFileSync(rulesPath, 'utf8');

  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules,
      host: '127.0.0.1',
      port: 8080
    }
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
});

afterAll(async () => {
  await testEnv.cleanup();
});

describe('Section 4: Admin Account Hardening Rules', () => {
  const adminUid = 'admin-user-1';
  const otherAdminUid = 'admin-user-2';
  const teacherUid = 'teacher-user-1';

  beforeEach(async () => {
    // Seed admin profile using admin privileges (bypass rules)
    await testEnv.withSecurityRulesDisabled(async (context) => {
      const db = context.firestore();
      await db.doc(`admin_profiles/${adminUid}`).set({
        uid: adminUid,
        displayName: 'School Admin',
        roleId: 'admin',
        mfaEnabled: true,
        encryptedPhone: {
          ciphertext: 'c2VjcmV0LWNpcGhlcnRleHQ=',
          wrappedDek: 'd3JhcHBlZC1kZWs=',
          iv: 'aXYxMjM0',
          keyId: 'admin-pii-key'
        }
      });
      await db.doc(`admin_profiles/${otherAdminUid}`).set({
        uid: otherAdminUid,
        displayName: 'Other Admin',
        roleId: 'admin',
        mfaEnabled: true
      });
    });
  });

  it('Admin can get their own profile', async () => {
    const adminContext = testEnv.authenticatedContext(adminUid, { role: 'admin', email_verified: true });
    const db = adminContext.firestore();
    await assertSucceeds(db.doc(`admin_profiles/${adminUid}`).get());
  });

  it('Admin CANNOT get another admin profile', async () => {
    const adminContext = testEnv.authenticatedContext(adminUid, { role: 'admin', email_verified: true });
    const db = adminContext.firestore();
    await assertFails(db.doc(`admin_profiles/${otherAdminUid}`).get());
  });

  it('Admin CANNOT list admin_profiles collection (list denied to all)', async () => {
    const adminContext = testEnv.authenticatedContext(adminUid, { role: 'admin', email_verified: true });
    const db = adminContext.firestore();
    await assertFails(db.collection('admin_profiles').get());
  });

  it('Superadmin can get an admin profile document', async () => {
    const superadminContext = testEnv.authenticatedContext('REPLACE_WITH_SUPERADMIN_UID', SUPERADMIN_CLAIMS);
    const db = superadminContext.firestore();
    await assertSucceeds(db.doc(`admin_profiles/${adminUid}`).get());
  });

  it('Superadmin CANNOT list admin_profiles collection directly from client (must use audited Cloud Function)', async () => {
    const superadminContext = testEnv.authenticatedContext('REPLACE_WITH_SUPERADMIN_UID', SUPERADMIN_CLAIMS);
    const db = superadminContext.firestore();
    await assertFails(db.collection('admin_profiles').get());
  });

  it('Teacher gets HARD DENY on admin_profiles (cannot get any doc, cannot list)', async () => {
    const teacherContext = testEnv.authenticatedContext(teacherUid, {
      role: 'teacher',
      email_verified: true,
      assignedClassIds: ['class-1']
    });
    const db = teacherContext.firestore();

    // Teacher cannot get admin profile
    await assertFails(db.doc(`admin_profiles/${adminUid}`).get());
    // Teacher cannot get even their own UID in admin_profiles if they attempted
    await assertFails(db.doc(`admin_profiles/${teacherUid}`).get());
    // Teacher cannot list
    await assertFails(db.collection('admin_profiles').get());
  });

  it('Direct client writes to admin_profiles are denied for all roles', async () => {
    const superadminContext = testEnv.authenticatedContext('REPLACE_WITH_SUPERADMIN_UID', SUPERADMIN_CLAIMS);
    const adminContext = testEnv.authenticatedContext(adminUid, { role: 'admin', email_verified: true });

    await assertFails(superadminContext.firestore().doc('admin_profiles/new-admin').set({ uid: 'new-admin' }));
    await assertFails(adminContext.firestore().doc(`admin_profiles/${adminUid}`).update({ displayName: 'Hacked' }));
  });
});

describe('Section 4a & 6: Financial Data Lockdown & Ciphertext Storage', () => {
  beforeEach(async () => {
    // Seed initial financial documents via server/admin context
    await testEnv.withSecurityRulesDisabled(async (context) => {
      const db = context.firestore();
      await db.doc('fees/fee-term-1').set({
        id: 'fee-term-1',
        description: 'Term 1 Tuition Fee',
        dueDate: '2026-10-01T00:00:00Z',
        encryptedAmount: {
          ciphertext: 'ZW5jcnlwdGVkLWFtb3VudC0xMDAw',
          wrappedDek: 'd3JhcHBlZC1kZWstZmluYW5jZQ==',
          iv: 'aXY5ODc2',
          keyId: 'finance-key'
        },
        keyId: 'projects/your-firebase-project-id/locations/asia-south1/keyRings/school-keyring/cryptoKeys/finance-kek',
        encVersion: 1
      });

      await db.doc('invoices/inv-001').set({
        id: 'inv-001',
        studentId: 'student-123',
        feeId: 'fee-term-1',
        dueDate: '2026-10-01T00:00:00Z',
        encryptedAmount: {
          ciphertext: 'ZW5jcnlwdGVkLWFtb3VudC0xMDAw',
          wrappedDek: 'd3JhcHBlZC1kZWstZmluYW5jZQ==',
          iv: 'aXY5ODc2',
          keyId: 'finance-key'
        },
        encryptedStatus: {
          ciphertext: 'ZW5jcnlwdGVkLXN0YXR1cy11bnBhaWQ=',
          wrappedDek: 'd3JhcHBlZC1kZWstZmluYW5jZQ==',
          iv: 'aXY5ODc2',
          keyId: 'finance-key'
        },
        keyId: 'finance-key',
        encVersion: 1
      });
    });
  });

  it('Direct client writes to fees are DENIED for all roles (including superadmin & admin)', async () => {
    const superadmin = testEnv.authenticatedContext('REPLACE_WITH_SUPERADMIN_UID', { role: 'superadmin' });
    const accountant = testEnv.authenticatedContext('accountant-uid', { role: 'accountant' });
    const teacher = testEnv.authenticatedContext('teacher-uid', { role: 'teacher' });

    await assertFails(superadmin.firestore().collection('fees').add({ description: 'New Fee' }));
    await assertFails(accountant.firestore().doc('fees/fee-term-1').update({ description: 'Updated' }));
    await assertFails(teacher.firestore().doc('fees/fee-term-1').delete());
  });

  it('Direct client writes to invoices are DENIED for all roles', async () => {
    const superadmin = testEnv.authenticatedContext('REPLACE_WITH_SUPERADMIN_UID', { role: 'superadmin' });
    const student = testEnv.authenticatedContext('student-uid', { role: 'student', studentId: 'student-123' });

    await assertFails(superadmin.firestore().collection('invoices').add({ studentId: 'student-123' }));
    await assertFails(student.firestore().doc('invoices/inv-001').update({ paidDate: '2026-09-17' }));
  });

  it('Direct client writes to payments are DENIED for all roles', async () => {
    const student = testEnv.authenticatedContext('student-uid', { role: 'student', studentId: 'student-123' });
    const superadmin = testEnv.authenticatedContext('REPLACE_WITH_SUPERADMIN_UID', { role: 'superadmin' });

    await assertFails(student.firestore().collection('payments').add({
      invoiceId: 'inv-001',
      studentId: 'student-123'
    }));
    await assertFails(superadmin.firestore().collection('payments').add({
      invoiceId: 'inv-001',
      studentId: 'student-123'
    }));
  });

  it('Student can read their own invoice, but cannot read another student invoice', async () => {
    const studentOwner = testEnv.authenticatedContext('student-uid', { role: 'student', studentId: 'student-123' });
    const otherStudent = testEnv.authenticatedContext('other-uid', { role: 'student', studentId: 'student-999' });

    await assertSucceeds(studentOwner.firestore().doc('invoices/inv-001').get());
    await assertFails(otherStudent.firestore().doc('invoices/inv-001').get());
  });

  it('Raw document in Firestore stores encrypted ciphertext, never plaintext numeric amount', async () => {
    // Authenticated read of raw invoice document
    const studentOwner = testEnv.authenticatedContext('student-uid', { role: 'student', studentId: 'student-123' });
    const snap = await studentOwner.firestore().doc('invoices/inv-001').get();
    const data = snap.data();

    // Verify raw fields are ciphertext objects/strings and no plaintext numeric 'amount' exists
    expect(data?.amount).toBeUndefined();
    expect(typeof data?.encryptedAmount?.ciphertext).toBe('string');
    expect(typeof data?.encryptedStatus?.ciphertext).toBe('string');
    expect(data?.keyId).toBe('finance-key');
  });
});

describe('Academic & Sensitive Records Rules (Teacher scoping & Counseling Notes)', () => {
  const teacherUid = 'teacher-1';
  const assignedClass = 'class-math-101';
  const otherClass = 'class-science-202';

  beforeEach(async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      const db = context.firestore();
      await db.doc(`students/student-math-1`).set({
        id: 'student-math-1',
        firstName: 'Aarav',
        lastName: 'Sharma',
        classId: assignedClass
      });
      await db.doc(`students/student-math-1/counseling_notes/note-1`).set({
        id: 'note-1',
        studentId: 'student-math-1',
        note: 'Confidential counseling session log',
        confidential: true
      });
      await db.doc(`attendance/att-math-1`).set({
        id: 'att-math-1',
        classId: assignedClass,
        studentId: 'student-math-1',
        status: 'present',
        teacherId: teacherUid
      });
      await db.doc(`attendance/att-science-1`).set({
        id: 'att-science-1',
        classId: otherClass,
        studentId: 'student-sci-1',
        status: 'present',
        teacherId: 'teacher-2'
      });
    });
  });

  it('Teacher can read/write attendance and grades for their assigned class', async () => {
    const teacherContext = testEnv.authenticatedContext(teacherUid, {
      role: 'teacher',
      email_verified: true,
      assignedClassIds: [assignedClass]
    });
    const db = teacherContext.firestore();

    // Read attendance for assigned class
    await assertSucceeds(db.doc(`attendance/att-math-1`).get());

    // Create attendance for assigned class
    await assertSucceeds(db.doc('attendance/att-math-2').set({
      classId: assignedClass,
      studentId: 'student-math-1',
      status: 'present',
      teacherId: teacherUid
    }));

    // Create grade for assigned class
    await assertSucceeds(db.doc('grades/grade-math-1').set({
      classId: assignedClass,
      studentId: 'student-math-1',
      examId: 'exam-1',
      marksObtained: 88,
      grade: 'A',
      isPublished: false
    }));
  });

  it('Teacher CANNOT read or write attendance or grades for an unassigned class', async () => {
    const teacherContext = testEnv.authenticatedContext(teacherUid, {
      role: 'teacher',
      email_verified: true,
      assignedClassIds: [assignedClass]
    });
    const db = teacherContext.firestore();

    // Read attendance for another class fails
    await assertFails(db.doc(`attendance/att-science-1`).get());

    // Write attendance for another class fails
    await assertFails(db.doc('attendance/att-sci-2').set({
      classId: otherClass,
      studentId: 'student-sci-1',
      status: 'present',
      teacherId: teacherUid
    }));

    // Write grade for another class fails
    await assertFails(db.doc('grades/grade-sci-1').set({
      classId: otherClass,
      studentId: 'student-sci-1',
      examId: 'exam-2',
      marksObtained: 92,
      grade: 'A+'
    }));
  });

  it('Teacher gets hard deny on counseling_notes', async () => {
    const teacherContext = testEnv.authenticatedContext(teacherUid, {
      role: 'teacher',
      email_verified: true,
      assignedClassIds: [assignedClass]
    });
    const db = teacherContext.firestore();

    await assertFails(
      db.doc(`students/student-math-1/counseling_notes/note-1`).get()
    );
  });

  it('Superadmin can read counseling_notes', async () => {
    const superadmin = testEnv.authenticatedContext('REPLACE_WITH_SUPERADMIN_UID', SUPERADMIN_CLAIMS);
    const db = superadmin.firestore();

    await assertSucceeds(
      db.doc(`students/student-math-1/counseling_notes/note-1`).get()
    );
  });
});

describe('Section 6.6 & Requirement (2)+(3): fee_invoices and audit_logs Strict Lockdown', () => {
  it('Direct client writes to fee_invoices are DENIED for all roles', async () => {
    const superadmin = testEnv.authenticatedContext('REPLACE_WITH_SUPERADMIN_UID', SUPERADMIN_CLAIMS);
    const accountant = testEnv.authenticatedContext('accountant-uid', { role: 'accountant', email_verified: true });
    const student = testEnv.authenticatedContext('student-uid', { role: 'student', studentId: 'student-123' });

    await assertFails(superadmin.firestore().collection('fee_invoices').add({ studentId: 'student-123', amount: 5000 }));
    await assertFails(accountant.firestore().doc('fee_invoices/inv-001').set({ amount: 5000 }));
    await assertFails(student.firestore().doc('fee_invoices/inv-001').update({ status: 'Paid' }));
  });

  it('Direct client creates to audit_logs and audit_log are DENIED for ALL clients (only Admin SDK writes)', async () => {
    const superadmin = testEnv.authenticatedContext('REPLACE_WITH_SUPERADMIN_UID', SUPERADMIN_CLAIMS);
    const accountant = testEnv.authenticatedContext('accountant-uid', { role: 'accountant', email_verified: true });
    const teacher = testEnv.authenticatedContext('teacher-uid', { role: 'teacher', email_verified: true });
    const anonymous = testEnv.unauthenticatedContext();

    await assertFails(superadmin.firestore().collection('audit_logs').add({ action: 'MALICIOUS_LOG' }));
    await assertFails(accountant.firestore().collection('audit_logs').add({ action: 'MALICIOUS_LOG' }));
    await assertFails(teacher.firestore().collection('audit_logs').add({ action: 'MALICIOUS_LOG' }));
    await assertFails(anonymous.firestore().collection('audit_logs').add({ action: 'MALICIOUS_LOG' }));

    await assertFails(superadmin.firestore().collection('audit_log').add({ action: 'MALICIOUS_LOG' }));
    await assertFails(accountant.firestore().collection('audit_log').add({ action: 'MALICIOUS_LOG' }));
  });

  it('Superadmin CAN read audit_logs; unauthenticated and normal users CANNOT', async () => {
    const superadmin = testEnv.authenticatedContext('REPLACE_WITH_SUPERADMIN_UID', SUPERADMIN_CLAIMS);
    const teacher = testEnv.authenticatedContext('teacher-uid', { role: 'teacher', email_verified: true });

    await testEnv.withSecurityRulesDisabled(async (context) => {
      await context.firestore().doc('audit_logs/log-test-1').set({ action: 'SYSTEM_BOOT', timestamp: '2026-09-18' });
    });

    await assertSucceeds(superadmin.firestore().doc('audit_logs/log-test-1').get());
    await assertFails(teacher.firestore().doc('audit_logs/log-test-1').get());
  });
});

describe('Multi-Student Guardian Access: Reading Records for Multiple Linked Children', () => {
  const guardianUid = 'guardian-parent-42';
  const child1Id = 'student-101';
  const child2Id = 'student-102';
  const unlinkedChildId = 'student-999';

  beforeEach(async () => {
    // Seed records for 2 linked children and 1 unlinked child using rules-disabled admin context
    await testEnv.withSecurityRulesDisabled(async (context) => {
      const db = context.firestore();

      // Child 1 documents
      await db.doc(`students/${child1Id}`).set({
        id: child1Id,
        firstName: 'Aarav',
        lastName: 'Sharma',
        classId: 'class-1-A'
      });
      await db.doc(`fee_invoices/inv-${child1Id}`).set({
        id: `inv-${child1Id}`,
        studentId: child1Id,
        term: 'Term 1',
        amount: 4500
      });
      await db.doc(`payments/pay-${child1Id}`).set({
        id: `pay-${child1Id}`,
        studentId: child1Id,
        invoiceId: `inv-${child1Id}`,
        amount: 4500
      });
      await db.doc(`attendance/att-${child1Id}`).set({
        id: `att-${child1Id}`,
        studentId: child1Id,
        classId: 'class-1-A',
        status: 'present'
      });
      await db.doc(`grades/grd-${child1Id}`).set({
        id: `grd-${child1Id}`,
        studentId: child1Id,
        classId: 'class-1-A',
        grade: 'A',
        isPublished: true
      });

      // Child 2 documents
      await db.doc(`students/${child2Id}`).set({
        id: child2Id,
        firstName: 'Ananya',
        lastName: 'Sharma',
        classId: 'class-4-B'
      });
      await db.doc(`fee_invoices/inv-${child2Id}`).set({
        id: `inv-${child2Id}`,
        studentId: child2Id,
        term: 'Term 1',
        amount: 5200
      });
      await db.doc(`payments/pay-${child2Id}`).set({
        id: `pay-${child2Id}`,
        studentId: child2Id,
        invoiceId: `inv-${child2Id}`,
        amount: 5200
      });
      await db.doc(`attendance/att-${child2Id}`).set({
        id: `att-${child2Id}`,
        studentId: child2Id,
        classId: 'class-4-B',
        status: 'present'
      });
      await db.doc(`grades/grd-${child2Id}`).set({
        id: `grd-${child2Id}`,
        studentId: child2Id,
        classId: 'class-4-B',
        grade: 'A+',
        isPublished: true
      });

      // Unlinked Child 3 documents
      await db.doc(`students/${unlinkedChildId}`).set({
        id: unlinkedChildId,
        firstName: 'Other',
        lastName: 'Kid',
        classId: 'class-9-C'
      });
      await db.doc(`fee_invoices/inv-${unlinkedChildId}`).set({
        id: `inv-${unlinkedChildId}`,
        studentId: unlinkedChildId,
        term: 'Term 1',
        amount: 6000
      });
      await db.doc(`payments/pay-${unlinkedChildId}`).set({
        id: `pay-${unlinkedChildId}`,
        studentId: unlinkedChildId,
        invoiceId: `inv-${unlinkedChildId}`,
        amount: 6000
      });
    });
  });

  it('Guardian with 2 linked students can read fee_invoices for BOTH children', async () => {
    const guardianContext = testEnv.authenticatedContext(guardianUid, {
      role: 'guardian',
      linkedStudentIds: [child1Id, child2Id]
    });
    const db = guardianContext.firestore();

    // Can read Child 1 invoice
    await assertSucceeds(db.doc(`fee_invoices/inv-${child1Id}`).get());
    // Can read Child 2 invoice
    await assertSucceeds(db.doc(`fee_invoices/inv-${child2Id}`).get());
  });

  it('Guardian with 2 linked students can read payments for BOTH children', async () => {
    const guardianContext = testEnv.authenticatedContext(guardianUid, {
      role: 'guardian',
      linkedStudentIds: [child1Id, child2Id]
    });
    const db = guardianContext.firestore();

    // Can read Child 1 payment
    await assertSucceeds(db.doc(`payments/pay-${child1Id}`).get());
    // Can read Child 2 payment
    await assertSucceeds(db.doc(`payments/pay-${child2Id}`).get());
  });

  it('Guardian can get student profile, attendance, and published grades for BOTH children', async () => {
    const guardianContext = testEnv.authenticatedContext(guardianUid, {
      role: 'guardian',
      linkedStudentIds: [child1Id, child2Id]
    });
    const db = guardianContext.firestore();

    // Student documents for both children
    await assertSucceeds(db.doc(`students/${child1Id}`).get());
    await assertSucceeds(db.doc(`students/${child2Id}`).get());

    // Attendance records for both children
    await assertSucceeds(db.doc(`attendance/att-${child1Id}`).get());
    await assertSucceeds(db.doc(`attendance/att-${child2Id}`).get());

    // Published grade records for both children
    await assertSucceeds(db.doc(`grades/grd-${child1Id}`).get());
    await assertSucceeds(db.doc(`grades/grd-${child2Id}`).get());
  });

  it('Guardian CANNOT read fee_invoices, payments, or student docs for unlinked students', async () => {
    const guardianContext = testEnv.authenticatedContext(guardianUid, {
      role: 'guardian',
      linkedStudentIds: [child1Id, child2Id]
    });
    const db = guardianContext.firestore();

    // Hard deny on unlinked child's invoice
    await assertFails(db.doc(`fee_invoices/inv-${unlinkedChildId}`).get());
    // Hard deny on unlinked child's payment
    await assertFails(db.doc(`payments/pay-${unlinkedChildId}`).get());
    // Hard deny on unlinked child's student doc
    await assertFails(db.doc(`students/${unlinkedChildId}`).get());
  });

  it('Direct client writes to fee_invoices and payments remain strictly DENIED for guardian', async () => {
    const guardianContext = testEnv.authenticatedContext(guardianUid, {
      role: 'guardian',
      linkedStudentIds: [child1Id, child2Id]
    });
    const db = guardianContext.firestore();

    // Cannot write invoice
    await assertFails(db.collection('fee_invoices').add({ studentId: child1Id, amount: 100 }));
    await assertFails(db.doc(`fee_invoices/inv-${child1Id}`).update({ status: 'Forgiven' }));

    // Cannot write payment directly
    await assertFails(db.collection('payments').add({ studentId: child1Id, amount: 100 }));
  });
});

describe('Single SuperAdmin Anti-Hacker Lock & Teacher/Student Boundary Isolation', () => {
  beforeEach(async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      const db = context.firestore();
      await db.doc('classes/class-1-a').set({
        id: 'class-1-a',
        className: 'Class 1',
        sectionName: 'A',
        classTeacherEmail: 'teacher1@publicschool.example.org',
      });
      await db.doc('classes/class-2-a').set({
        id: 'class-2-a',
        className: 'Class 2',
        sectionName: 'A',
        classTeacherEmail: 'teacher2@publicschool.example.org',
      });
      await db.doc('students/MCS-2026-101').set({
        id: 'MCS-2026-101',
        firstName: 'Riya',
        classId: 'class-1-a',
      });
      await db.doc('students/MCS-2026-201').set({
        id: 'MCS-2026-201',
        firstName: 'Kabir',
        classId: 'class-2-a',
      });
      await db.doc('admit_cards/AC-1A-PUB').set({
        classId: 'class-1-a',
        published: true,
        examTitle: 'Annual Exam',
      });
      await db.doc('admit_cards/AC-1A-PRIV').set({
        classId: 'class-1-a',
        published: false,
        examTitle: 'Draft Exam',
      });
    });
  });

  it('Rejects any spoofed SuperAdmin whose UID or email does not match the hardcoded rule lock', async () => {
    const attackerWrongUid = testEnv.authenticatedContext('hacker-uid-999', SUPERADMIN_CLAIMS);
    const attackerWrongEmail = testEnv.authenticatedContext('REPLACE_WITH_SUPERADMIN_UID', {
      role: 'superadmin',
      email: 'hacker@evil.com',
      email_verified: true,
    });
    const legitimateSuperAdmin = testEnv.authenticatedContext('REPLACE_WITH_SUPERADMIN_UID', {
      email: 'superadmin@publicschool.example.org',
    });

    await assertFails(attackerWrongUid.firestore().doc('classes/class-3-a').set({ id: 'class-3-a' }));
    await assertFails(attackerWrongEmail.firestore().doc('classes/class-3-a').set({ id: 'class-3-a' }));
    await assertSucceeds(legitimateSuperAdmin.firestore().doc('classes/class-3-a').set({ id: 'class-3-a' }));
  });

  it('Allows teacher to edit ONLY their assigned class students and denies other classes & admin collections', async () => {
    const teacher1 = testEnv.authenticatedContext('t1-uid', {
      role: 'teacher',
      email: 'teacher1@publicschool.example.org',
      email_verified: true,
      assignedClassIds: ['class-1-a'],
    });
    const db = teacher1.firestore();

    await assertSucceeds(db.doc('students/MCS-2026-101').get());
    await assertSucceeds(db.doc('students/MCS-2026-101').update({ firstName: 'Riya Updated' }));
    await assertFails(db.doc('students/MCS-2026-201').get());
    await assertFails(db.doc('students/MCS-2026-201').update({ firstName: 'Tampered' }));
    await assertFails(db.collection('students').get()); // Unfiltered full student dump denied!
    await assertFails(db.collection('applications').get());
    await assertFails(db.doc('settings/school').set({ maintenance: true }));
  });

  it('Allows student ONLY read-only access to own profile & published own-class admit card; zero writes', async () => {
    const student = testEnv.authenticatedContext('stu-uid-101', {
      role: 'student',
      studentId: 'MCS-2026-101',
      classId: 'class-1-a',
    });
    const db = student.firestore();

    await assertSucceeds(db.doc('students/MCS-2026-101').get());
    await assertFails(db.doc('students/MCS-2026-201').get());
    await assertFails(db.collection('students').get());
    await assertFails(db.doc('students/MCS-2026-101').update({ firstName: 'Self Edit' }));
    await assertSucceeds(db.doc('admit_cards/AC-1A-PUB').get());
    await assertFails(db.doc('admit_cards/AC-1A-PRIV').get());
  });
});

