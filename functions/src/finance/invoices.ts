import { onCall, HttpsError } from 'firebase-functions/v2/https';
import * as admin from 'firebase-admin';
import { envelopeEncrypt, envelopeDecrypt } from '../security/encryption';
import { KMS_CONFIG } from '../config/kms';


const FINANCE_AUTHORIZED_ROLES = ['superadmin', 'admin', 'accountant'];

/**
 * Callable function to securely create fee invoices with envelope-encrypted financial fields.
 * Direct client writes to fee_invoices/invoices are rejected by firestore.rules.
 */
export const createInvoice = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'User must be authenticated.');
  }

  const role = request.auth.token.role;
  if (!FINANCE_AUTHORIZED_ROLES.includes(role)) {
    throw new HttpsError('permission-denied', 'Only accountants or administrators can create invoices.');
  }

  const {
    invoiceId,
    studentId,
    studentName,
    grade,
    term,
    amount,
    dueDate,
    status = 'Pending'
  } = request.data || {};

  if (!invoiceId || !studentId || amount === undefined || !dueDate) {
    throw new HttpsError('invalid-argument', 'Missing required invoice parameters (invoiceId, studentId, amount, dueDate).');
  }

  // 1. Envelope-encrypt sensitive financial fields (amount, status)
  const encryptedAmount = await envelopeEncrypt(String(amount), 'finance');
  const encryptedStatus = await envelopeEncrypt(String(status), 'finance');

  const db = admin.firestore();

  // Document payload containing ONLY ciphertext - NEVER plaintext numeric amount or status
  const invoicePayload = {
    id: invoiceId,
    studentId,
    studentName: studentName || 'Student',
    grade: grade || 'Unassigned',
    term: term || 'General Term',
    dueDate,
    encryptedAmount,
    encryptedStatus,
    keyId: KMS_CONFIG.financeKeyName,
    encVersion: 1,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    updatedAt: admin.firestore.FieldValue.serverTimestamp()
  };

  // Write to fee_invoices and invoices collections
  await db.collection('fee_invoices').doc(invoiceId).set(invoicePayload);
  await db.collection('invoices').doc(invoiceId).set(invoicePayload);

  // 2. Write immutable audit log entry via Admin SDK
  await db.collection('audit_logs').add({
    userId: request.auth.uid,
    action: 'CREATE_FEE_INVOICE',
    tableName: 'fee_invoices',
    recordId: invoiceId,
    timestamp: admin.firestore.FieldValue.serverTimestamp(),
    metadata: {
      studentId,
      term,
      encKeyId: KMS_CONFIG.financeKeyName
    }
  });

  await db.collection('audit_log').add({
    userId: request.auth.uid,
    action: 'CREATE_FEE_INVOICE',
    tableName: 'fee_invoices',
    recordId: invoiceId,
    timestamp: admin.firestore.FieldValue.serverTimestamp()
  });

  return {
    success: true,
    invoiceId,
    keyId: KMS_CONFIG.financeKeyName,
    statusCiphertext: encryptedAmount.ciphertext
  };
});

/**
 * Callable function to record fee payments with envelope-encrypted financial fields.
 * Direct client writes to payments/fee_invoices are rejected by firestore.rules.
 */
export const recordPayment = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'User must be authenticated.');
  }

  const {
    invoiceId,
    paymentMethod = 'UPI',
    transactionRef = '',
    paidAmount
  } = request.data || {};

  if (!invoiceId) {
    throw new HttpsError('invalid-argument', 'invoiceId is required.');
  }

  const db = admin.firestore();
  const invoiceRef = db.collection('fee_invoices').doc(invoiceId);
  const invoiceSnap = await invoiceRef.get();

  if (!invoiceSnap.exists) {
    throw new HttpsError('not-found', 'Invoice not found.');
  }

  const invoiceData = invoiceSnap.data()!;
  const role = request.auth.token.role;
  const isFinanceStaff = FINANCE_AUTHORIZED_ROLES.includes(role);
  const isStudentOwner = request.auth.token.studentId === invoiceData.studentId;

  if (!isFinanceStaff && !isStudentOwner) {
    throw new HttpsError('permission-denied', 'Unauthorized to pay or record payment for this invoice.');
  }

  const receiptNumber = `RCP-${Math.floor(100000 + Math.random() * 900000)}`;

  // Envelope-encrypt payment method, paid amount, and updated status ('Paid')
  const encryptedStatus = await envelopeEncrypt('Paid', 'finance');
  const encryptedMethod = await envelopeEncrypt(String(paymentMethod), 'finance');
  const encryptedPaidAmount = await envelopeEncrypt(String(paidAmount || '0'), 'finance');

  // Update invoice document with ciphertext
  const updatePayload = {
    encryptedStatus,
    encryptedPaymentMethod: encryptedMethod,
    encryptedPaidAmount,
    receiptNumber,
    updatedAt: admin.firestore.FieldValue.serverTimestamp()
  };

  await invoiceRef.update(updatePayload);
  await db.collection('invoices').doc(invoiceId).update(updatePayload);

  // Store payment receipt document in payments collection with encrypted data
  const paymentPayload = {
    id: receiptNumber,
    invoiceId,
    studentId: invoiceData.studentId,
    encryptedAmount: encryptedPaidAmount,
    encryptedMethod,
    transactionRef: transactionRef || 'GATEWAY_SUCCESS',
    createdAt: admin.firestore.FieldValue.serverTimestamp()
  };

  await db.collection('payments').doc(receiptNumber).set(paymentPayload);

  // Write immutable audit log entry via Admin SDK
  await db.collection('audit_logs').add({
    userId: request.auth.uid,
    action: 'RECORD_FEE_PAYMENT',
    tableName: 'payments',
    recordId: receiptNumber,
    timestamp: admin.firestore.FieldValue.serverTimestamp(),
    metadata: {
      invoiceId,
      receiptNumber,
      studentId: invoiceData.studentId
    }
  });

  return {
    success: true,
    receiptNumber,
    invoiceId
  };
});

/**
 * Callable function to decrypt and view invoice details for authorized viewers:
 * - accountant, admin, superadmin
 * - OR the student/parent whose studentId / linkedStudentIds match the invoice
 * Logs every decryption action to the consolidated audit_logs collection.
 */
export const getInvoiceDetails = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'User must be authenticated.');
  }

  const { invoiceId } = request.data || {};
  if (!invoiceId) {
    throw new HttpsError('invalid-argument', 'invoiceId is required.');
  }

  const db = admin.firestore();
  const invoiceSnap = await db.collection('fee_invoices').doc(invoiceId).get();

  if (!invoiceSnap.exists) {
    throw new HttpsError('not-found', 'Invoice not found.');
  }

  const data = invoiceSnap.data()!;
  const role = request.auth.token.role;
  const callerStudentId = request.auth.token.studentId;
  const linkedStudentIds: string[] = request.auth.token.linkedStudentIds || [];

  const isStaff = FINANCE_AUTHORIZED_ROLES.includes(role);
  const isOwner = callerStudentId === data.studentId || linkedStudentIds.includes(data.studentId);

  if (!isStaff && !isOwner) {
    throw new HttpsError('permission-denied', 'You do not have permission to view this invoice.');
  }

  // 1. Decrypt sensitive financial fields using envelope decryption
  const decryptedAmount = await envelopeDecrypt(data.encryptedAmount, 'finance');
  const decryptedStatus = await envelopeDecrypt(data.encryptedStatus, 'finance');

  let decryptedMethod: string | null = null;
  let decryptedPaidAmount: string | null = null;

  if (data.encryptedPaymentMethod) {
    decryptedMethod = await envelopeDecrypt(data.encryptedPaymentMethod, 'finance');
  }
  if (data.encryptedPaidAmount) {
    decryptedPaidAmount = await envelopeDecrypt(data.encryptedPaidAmount, 'finance');
  }

  // 2. Write audit log entry in consolidated audit_logs collection
  await db.collection('audit_logs').add({
    userId: request.auth.uid,
    action: 'VIEW_INVOICE_DETAILS_DECRYPTED',
    tableName: 'fee_invoices',
    recordId: invoiceId,
    timestamp: admin.firestore.FieldValue.serverTimestamp(),
    metadata: {
      studentId: data.studentId,
      viewerRole: role || (isOwner ? 'student_or_guardian' : 'unknown')
    }
  });

  return {
    id: data.id,
    studentId: data.studentId,
    studentName: data.studentName,
    grade: data.grade,
    term: data.term,
    dueDate: data.dueDate,
    amount: Number(decryptedAmount),
    status: decryptedStatus,
    receiptNumber: data.receiptNumber || null,
    paymentMethod: decryptedMethod,
    paidAmount: decryptedPaidAmount ? Number(decryptedPaidAmount) : null,
    createdAt: data.createdAt
  };
});

/**
 * Callable function to decrypt and retrieve payment history for an authorized student or parent.
 * Logs access to the consolidated audit_logs collection.
 */
export const getPaymentHistory = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'User must be authenticated.');
  }

  const { studentId } = request.data || {};
  if (!studentId) {
    throw new HttpsError('invalid-argument', 'studentId is required.');
  }

  const role = request.auth.token.role;
  const callerStudentId = request.auth.token.studentId;
  const linkedStudentIds: string[] = request.auth.token.linkedStudentIds || [];

  const isStaff = FINANCE_AUTHORIZED_ROLES.includes(role);
  const isOwner = callerStudentId === studentId || linkedStudentIds.includes(studentId);

  if (!isStaff && !isOwner) {
    throw new HttpsError('permission-denied', 'Unauthorized to view payment history for this student.');
  }

  const db = admin.firestore();
  const querySnap = await db.collection('payments').where('studentId', '==', studentId).get();

  const payments = [];
  for (const doc of querySnap.docs) {
    const p = doc.data();
    const amount = await envelopeDecrypt(p.encryptedAmount, 'finance');
    const method = await envelopeDecrypt(p.encryptedMethod, 'finance');
    payments.push({
      id: p.id,
      invoiceId: p.invoiceId,
      studentId: p.studentId,
      amount: Number(amount),
      paymentMethod: method,
      transactionRef: p.transactionRef,
      createdAt: p.createdAt
    });
  }

  // Audit log entry in consolidated audit_logs collection
  await db.collection('audit_logs').add({
    userId: request.auth.uid,
    action: 'VIEW_PAYMENT_HISTORY_DECRYPTED',
    tableName: 'payments',
    recordId: studentId,
    timestamp: admin.firestore.FieldValue.serverTimestamp()
  });

  return { payments };
});

