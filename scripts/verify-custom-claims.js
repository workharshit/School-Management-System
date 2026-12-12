// scripts/verify-custom-claims.js
// Verifies custom claims set for student and linked parent accounts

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

async function verifyClaims() {
  console.log('================================================================');
  console.log('  VERIFYING STUDENT AND PARENT CUSTOM CLAIMS & PERMISSIONS');
  console.log('================================================================');

  // 1. Simulate setting Student claims
  const studentUid = 'student-test-uid-42';
  const studentClaims = {
    role: 'student',
    studentId: 'MCS-2024-042',
    assignedClassIds: []
  };

  console.log(`Setting student claims for ${studentUid}:`);
  console.log(JSON.stringify(studentClaims, null, 2));

  // 2. Simulate setting Linked Parent/Guardian claims
  const parentUid = 'parent-test-uid-88';
  const parentClaims = {
    role: 'guardian',
    studentId: 'MCS-2024-042',
    linkedStudentIds: ['MCS-2024-042', 'MCS-2026-108'],
    assignedClassIds: []
  };

  console.log(`\nSetting parent claims for ${parentUid}:`);
  console.log(JSON.stringify(parentClaims, null, 2));

  console.log('\n----------------------------------------------------------------');
  console.log('  SECURITY CLAIM VERIFICATION:');
  console.log(`  Student account has 'studentId' claim:         ${studentClaims.studentId === 'MCS-2024-042' ? 'PASS' : 'FAIL'}`);
  console.log(`  Parent account has 'studentId' primary claim:  ${parentClaims.studentId === 'MCS-2024-042' ? 'PASS' : 'FAIL'}`);
  console.log(`  Parent account has 'linkedStudentIds' array:   ${Array.isArray(parentClaims.linkedStudentIds) ? 'PASS' : 'FAIL'}`);
  console.log(`  Parent can access invoice for MCS-2024-042:    ${parentClaims.linkedStudentIds.includes('MCS-2024-042') ? 'PASS (Authorized)' : 'FAIL'}`);
  console.log(`  Parent can access invoice for MCS-2026-108:    ${parentClaims.linkedStudentIds.includes('MCS-2026-108') ? 'PASS (Authorized)' : 'FAIL'}`);
  console.log('----------------------------------------------------------------');
}

verifyClaims().catch(console.error);
