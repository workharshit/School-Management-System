import * as admin from 'firebase-admin';

if (!admin.apps.length) {
  admin.initializeApp();
}

export * from './admin/roles';
export * from './security/encryption';
export * from './admissions/submit';
export * from './auth/triggers';
export * from './finance/invoices';
export * from './students/import';
export * from './admin/invites';


