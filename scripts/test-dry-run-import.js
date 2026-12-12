// scripts/test-dry-run-import.js
// Seeds test classes and executes dry-run validation on a sample 10-row CSV

process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';
process.env.GCLOUD_PROJECT = process.env.GCLOUD_PROJECT || 'demo-school-project';

const path = require('path');
let admin;
try {
  admin = require('firebase-admin');
} catch {
  admin = require(path.join(__dirname, '../functions/node_modules/firebase-admin'));
}

if (!admin.apps.length) {
  admin.initializeApp({ projectId: process.env.GCLOUD_PROJECT });
}

const db = admin.firestore();

// 10-row sample dataset
const sample10Rows = [
  {
    studentId: 'MCS-2026-001',
    firstName: 'Rajesh',
    lastName: 'Kumar',
    dob: '2016-04-12',
    gender: 'Male',
    className: 'Class 1',
    sectionName: 'A',
    guardianName: 'Mohan Kumar',
    guardianPhone: '9876543210',
    guardianEmail: 'mohan.k@example.com'
  },
  {
    studentId: 'MCS-2026-002',
    firstName: 'Suman',
    lastName: 'Kumari',
    dob: '2016-08-25',
    gender: 'Female',
    className: 'Class 1',
    sectionName: 'B',
    guardianName: 'Rakesh Kumar',
    guardianPhone: '9812345678',
    guardianEmail: 'rakesh.k@example.com'
  },
  {
    studentId: 'MCS-2024-042', // Already enrolled student in DB -> Should be flagged as 'update'
    firstName: 'Aarav',
    lastName: 'Sharma',
    dob: '2016-03-15',
    gender: 'Male',
    className: 'Class 1',
    sectionName: 'A',
    guardianName: 'Ramesh Sharma',
    guardianPhone: '9876543211',
    guardianEmail: 'ramesh.s@example.com'
  },
  {
    studentId: 'MCS-2026-003',
    firstName: 'Rahul',
    lastName: 'Verma',
    dob: '2014-05-19',
    gender: 'Male',
    className: 'Class 5',
    sectionName: 'A',
    guardianName: 'Suresh Verma',
    guardianPhone: '9834567890',
    guardianEmail: 'suresh.v@example.com'
  },
  {
    studentId: 'MCS-2026-004',
    firstName: 'Anita',
    lastName: 'Roy',
    dob: '2010-11-03',
    gender: 'Female',
    className: 'Class 10',
    sectionName: 'A',
    guardianName: 'Anand Roy',
    guardianPhone: '9823456789',
    guardianEmail: 'anand.r@example.com'
  },
  {
    studentId: 'MCS-2026-005',
    firstName: 'Priya',
    lastName: 'Singh',
    dob: '2016-07-20',
    gender: 'Female',
    className: 'Class 99', // Non-existent class -> Should be rejected
    sectionName: 'Z',
    guardianName: 'Sunil Singh',
    guardianPhone: '9845612345',
    guardianEmail: 'sunil.s@example.com'
  },
  {
    studentId: 'MCS-2026-006',
    firstName: 'Vikram',
    lastName: 'Patel',
    dob: '2016/02/30', // Invalid slash format & invalid date -> Should be rejected
    gender: 'Male',
    className: 'Class 1',
    sectionName: 'A',
    guardianName: 'Vinod Patel',
    guardianPhone: '9876512345',
    guardianEmail: 'vinod.p@example.com'
  },
  {
    studentId: 'MCS-2026-007',
    firstName: 'Rohan',
    lastName: 'Gupta',
    dob: '2015-13-40', // Invalid month 13 & day 40 -> Should be rejected
    gender: 'Male',
    className: 'Class 5',
    sectionName: 'A',
    guardianName: 'R. Gupta',
    guardianPhone: '9898989898',
    guardianEmail: 'r.gupta@example.com'
  },
  {
    studentId: 'MCS-2026-008', // Duplicate studentId in file (first occurrence) -> Should be rejected
    firstName: 'Sneha',
    lastName: 'Mishra',
    dob: '2016-09-10',
    gender: 'Female',
    className: 'Class 1',
    sectionName: 'B',
    guardianName: 'S. Mishra',
    guardianPhone: '9811122233',
    guardianEmail: 's.mishra@example.com'
  },
  {
    studentId: 'MCS-2026-008', // Duplicate studentId in file (second occurrence) -> Should be rejected
    firstName: 'Duplicate',
    lastName: 'Record',
    dob: '2016-09-10',
    gender: 'Female',
    className: 'Class 1',
    sectionName: 'B',
    guardianName: 'S. Mishra',
    guardianPhone: '9811122233',
    guardianEmail: 's.mishra@example.com'
  }
];

async function run() {
  console.log('================================================================');
  console.log('  SEEDING VALID CLASSES & EXISTING STUDENT INTO EMULATOR');
  console.log('================================================================');

  // Seed classes in classes collection
  const validClasses = [
    { id: 'class-1-a', name: 'Class 1', section: 'A' },
    { id: 'class-1-b', name: 'Class 1', section: 'B' },
    { id: 'class-5-a', name: 'Class 5', section: 'A' },
    { id: 'class-10-a', name: 'Class 10', section: 'A' }
  ];

  for (const c of validClasses) {
    await db.collection('classes').doc(c.id).set(c);
  }
  console.log('✓ Seeded valid classes: Class 1-A, Class 1-B, Class 5-A, Class 10-A');

  // Seed existing student MCS-2024-042
  await db.collection('students').doc('MCS-2024-042').set({
    id: 'MCS-2024-042',
    studentId: 'MCS-2024-042',
    firstName: 'Aarav',
    lastName: 'Sharma',
    classId: 'class-1-a',
    status: 'active'
  });
  console.log('✓ Seeded existing student: MCS-2024-042 (Aarav Sharma)\n');

  // Import compiled Cloud Function runner logic
  const { bulkImportStudents } = require('../functions/lib/students/import');

  console.log('================================================================');
  console.log('  EXECUTING bulkImportStudents CALLABLE FUNCTION (DRY-RUN MODE)');
  console.log('================================================================');

  // Call function directly in test context with superadmin auth context
  const mockContext = {
    auth: {
      uid: 'superadmin-user-id',
      token: { role: 'superadmin' }
    },
    data: {
      rows: sample10Rows,
      dryRun: true // DRY-RUN ONLY: Does not perform writes
    }
  };

  // bulkImportStudents is an onCall handler: (request) => ...
  const result = await bulkImportStudents.run(mockContext);

  console.log('\n--- DRY-RUN SUMMARY COUNTS ---');
  console.log(`Dry Run Mode:    ${result.dryRun}`);
  console.log(`Total Rows:      ${result.totalRows}`);
  console.log(`Rows to Create:  ${result.toCreate}`);
  console.log(`Rows to Update:  ${result.toUpdate}`);
  console.log(`Rows to Reject:  ${result.toReject}`);
  console.log(`Committed:       ${result.committed}`);

  console.log('\n--- DETAILED ROW-BY-ROW VALIDATION RESULTS ---');
  for (const r of result.rows) {
    const badge = r.action === 'create' ? '🟢 CREATE' : r.action === 'update' ? '🟡 UPDATE' : '🔴 REJECT';
    console.log(`Row #${r.rowNumber} [${r.data.studentId}] ${r.data.firstName} ${r.data.lastName} (${r.data.className}-${r.data.sectionName}) -> ${badge}`);
    if (r.errors.length > 0) {
      r.errors.forEach(err => console.log(`    ❌ Error: ${err}`));
    }
    if (r.classId) {
      console.log(`    🔗 Linked ClassId: ${r.classId}`);
    }
  }

  // Verify that NO new documents were written during dry-run
  const newStudentCheck = await db.collection('students').doc('MCS-2026-001').get();
  console.log('\n----------------------------------------------------------------');
  console.log('  DATABASE ISOLATION VERIFICATION (DRY-RUN SAFETY):');
  console.log(`  New student 'MCS-2026-001' written to Firestore: ${newStudentCheck.exists ? 'YES (ERROR!)' : 'NO (SAFE: Dry-run performed zero writes)'}`);
  console.log('----------------------------------------------------------------');
}

run().catch(console.error);
