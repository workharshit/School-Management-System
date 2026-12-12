// scripts/make-admin.js
// Bootstrap script to promote an existing Firebase Auth user to 'superadmin' or 'admin'
// Usage:
//   set GOOGLE_APPLICATION_CREDENTIALS=C:\path\to\service-account.json
//   node scripts/make-admin.js <user-email-or-uid> [superadmin|admin]

const path = require('path');
let admin;
try {
  admin = require('firebase-admin');
} catch {
  admin = require(path.join(__dirname, '../functions/node_modules/firebase-admin'));
}

const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || process.env.GCLOUD_PROJECT || 'your-firebase-project-id';

async function main() {
  const identifier = process.argv[2];
  const role = process.argv[3] || 'superadmin';

  if (!identifier) {
    console.error('Usage: node scripts/make-admin.js <email-or-uid> [superadmin|admin]');
    process.exit(1);
  }

  if (!['superadmin', 'admin', 'accountant', 'it_support'].includes(role)) {
    console.error('Invalid admin-tier role. Choose: superadmin, admin, accountant, it_support');
    process.exit(1);
  }

  if (!admin.apps.length) {
    admin.initializeApp({ projectId: PROJECT_ID });
  }

  const auth = admin.auth();
  const db = admin.firestore();

  const user = identifier.includes('@')
    ? await auth.getUserByEmail(identifier)
    : await auth.getUser(identifier);

  // 1. Set Custom Claims in Firebase Auth ID Token
  await auth.setCustomUserClaims(user.uid, {
    role,
    assignedClassIds: []
  });

  // 2. Sync /users/{uid}
  await db.collection('users').doc(user.uid).set(
    {
      uid: user.uid,
      email: user.email || '',
      displayName: user.displayName || 'School Administrator',
      roleId: role,
      disabled: false,
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    },
    { merge: true }
  );

  // 3. Create /admin_profiles/{uid}
  await db.collection('admin_profiles').doc(user.uid).set(
    {
      uid: user.uid,
      displayName: user.displayName || 'School Administrator',
      roleId: role,
      mfaEnabled: (user.multiFactor?.enrolledFactors?.length || 0) > 0,
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    },
    { merge: true }
  );

  // 4. Write audit log entry
  await db.collection('audit_logs').add({
    userId: 'bootstrap-cli',
    action: 'BOOTSTRAP_ADMIN_ROLE',
    tableName: 'users',
    recordId: user.uid,
    timestamp: admin.firestore.FieldValue.serverTimestamp(),
    metadata: { email: user.email, assignedRole: role }
  });

  console.log(`SUCCESS: Granted '${role}' custom claim to ${user.email || user.uid} (UID: ${user.uid}) in project '${PROJECT_ID}'.`);
  console.log('NOTE: The user must sign out and sign back in (or refresh their ID token) for the new role claim to take effect.');
}

main().catch((err) => {
  console.error('FAILED to set admin role:', err.message);
  process.exit(1);
});
