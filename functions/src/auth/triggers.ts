import * as functions from 'firebase-functions/v1';
import * as admin from 'firebase-admin';

/**
 * Triggered automatically upon Firebase Auth user creation.
 * Provisions user profile in /users/{uid} with default roleId: null
 * awaiting SuperAdmin approval before granting access.
 */
export const onUserCreate = functions.auth.user().onCreate(async (user: functions.auth.UserRecord) => {
  const db = admin.firestore();

  await db.collection('users').doc(user.uid).set(
    {
      uid: user.uid,
      email: user.email || '',
      displayName: user.displayName || 'New User',
      roleId: null,
      disabled: false,
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    },
    { merge: true }
  );

  await db.collection('audit_logs').add({
    userId: user.uid,
    action: 'USER_REGISTERED',
    tableName: 'users',
    recordId: user.uid,
    timestamp: admin.firestore.FieldValue.serverTimestamp(),
    metadata: {
      email: user.email,
      providerData: user.providerData
    }
  });
});
