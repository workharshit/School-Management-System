"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.getPaymentHistory = exports.getInvoiceDetails = exports.recordPayment = exports.createInvoice = void 0;
const https_1 = require("firebase-functions/v2/https");
const admin = __importStar(require("firebase-admin"));
const encryption_1 = require("../security/encryption");
const kms_1 = require("../config/kms");
const FINANCE_AUTHORIZED_ROLES = ['superadmin', 'admin', 'accountant'];
/**
 * Callable function to securely create fee invoices with envelope-encrypted financial fields.
 * Direct client writes to fee_invoices/invoices are rejected by firestore.rules.
 */
exports.createInvoice = (0, https_1.onCall)(async (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError('unauthenticated', 'User must be authenticated.');
    }
    const role = request.auth.token.role;
    if (!FINANCE_AUTHORIZED_ROLES.includes(role)) {
        throw new https_1.HttpsError('permission-denied', 'Only accountants or administrators can create invoices.');
    }
    const { invoiceId, studentId, studentName, grade, term, amount, dueDate, status = 'Pending' } = request.data || {};
    if (!invoiceId || !studentId || amount === undefined || !dueDate) {
        throw new https_1.HttpsError('invalid-argument', 'Missing required invoice parameters (invoiceId, studentId, amount, dueDate).');
    }
    // 1. Envelope-encrypt sensitive financial fields (amount, status)
    const encryptedAmount = await (0, encryption_1.envelopeEncrypt)(String(amount), 'finance');
    const encryptedStatus = await (0, encryption_1.envelopeEncrypt)(String(status), 'finance');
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
        keyId: kms_1.KMS_CONFIG.financeKeyName,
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
            encKeyId: kms_1.KMS_CONFIG.financeKeyName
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
        keyId: kms_1.KMS_CONFIG.financeKeyName,
        statusCiphertext: encryptedAmount.ciphertext
    };
});
/**
 * Callable function to record fee payments with envelope-encrypted financial fields.
 * Direct client writes to payments/fee_invoices are rejected by firestore.rules.
 */
exports.recordPayment = (0, https_1.onCall)(async (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError('unauthenticated', 'User must be authenticated.');
    }
    const { invoiceId, paymentMethod = 'UPI', transactionRef = '', paidAmount } = request.data || {};
    if (!invoiceId) {
        throw new https_1.HttpsError('invalid-argument', 'invoiceId is required.');
    }
    const db = admin.firestore();
    const invoiceRef = db.collection('fee_invoices').doc(invoiceId);
    const invoiceSnap = await invoiceRef.get();
    if (!invoiceSnap.exists) {
        throw new https_1.HttpsError('not-found', 'Invoice not found.');
    }
    const invoiceData = invoiceSnap.data();
    const role = request.auth.token.role;
    const isFinanceStaff = FINANCE_AUTHORIZED_ROLES.includes(role);
    const isStudentOwner = request.auth.token.studentId === invoiceData.studentId;
    if (!isFinanceStaff && !isStudentOwner) {
        throw new https_1.HttpsError('permission-denied', 'Unauthorized to pay or record payment for this invoice.');
    }
    const receiptNumber = `RCP-${Math.floor(100000 + Math.random() * 900000)}`;
    // Envelope-encrypt payment method, paid amount, and updated status ('Paid')
    const encryptedStatus = await (0, encryption_1.envelopeEncrypt)('Paid', 'finance');
    const encryptedMethod = await (0, encryption_1.envelopeEncrypt)(String(paymentMethod), 'finance');
    const encryptedPaidAmount = await (0, encryption_1.envelopeEncrypt)(String(paidAmount || '0'), 'finance');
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
exports.getInvoiceDetails = (0, https_1.onCall)(async (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError('unauthenticated', 'User must be authenticated.');
    }
    const { invoiceId } = request.data || {};
    if (!invoiceId) {
        throw new https_1.HttpsError('invalid-argument', 'invoiceId is required.');
    }
    const db = admin.firestore();
    const invoiceSnap = await db.collection('fee_invoices').doc(invoiceId).get();
    if (!invoiceSnap.exists) {
        throw new https_1.HttpsError('not-found', 'Invoice not found.');
    }
    const data = invoiceSnap.data();
    const role = request.auth.token.role;
    const callerStudentId = request.auth.token.studentId;
    const linkedStudentIds = request.auth.token.linkedStudentIds || [];
    const isStaff = FINANCE_AUTHORIZED_ROLES.includes(role);
    const isOwner = callerStudentId === data.studentId || linkedStudentIds.includes(data.studentId);
    if (!isStaff && !isOwner) {
        throw new https_1.HttpsError('permission-denied', 'You do not have permission to view this invoice.');
    }
    // 1. Decrypt sensitive financial fields using envelope decryption
    const decryptedAmount = await (0, encryption_1.envelopeDecrypt)(data.encryptedAmount, 'finance');
    const decryptedStatus = await (0, encryption_1.envelopeDecrypt)(data.encryptedStatus, 'finance');
    let decryptedMethod = null;
    let decryptedPaidAmount = null;
    if (data.encryptedPaymentMethod) {
        decryptedMethod = await (0, encryption_1.envelopeDecrypt)(data.encryptedPaymentMethod, 'finance');
    }
    if (data.encryptedPaidAmount) {
        decryptedPaidAmount = await (0, encryption_1.envelopeDecrypt)(data.encryptedPaidAmount, 'finance');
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
exports.getPaymentHistory = (0, https_1.onCall)(async (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError('unauthenticated', 'User must be authenticated.');
    }
    const { studentId } = request.data || {};
    if (!studentId) {
        throw new https_1.HttpsError('invalid-argument', 'studentId is required.');
    }
    const role = request.auth.token.role;
    const callerStudentId = request.auth.token.studentId;
    const linkedStudentIds = request.auth.token.linkedStudentIds || [];
    const isStaff = FINANCE_AUTHORIZED_ROLES.includes(role);
    const isOwner = callerStudentId === studentId || linkedStudentIds.includes(studentId);
    if (!isStaff && !isOwner) {
        throw new https_1.HttpsError('permission-denied', 'Unauthorized to view payment history for this student.');
    }
    const db = admin.firestore();
    const querySnap = await db.collection('payments').where('studentId', '==', studentId).get();
    const payments = [];
    for (const doc of querySnap.docs) {
        const p = doc.data();
        const amount = await (0, encryption_1.envelopeDecrypt)(p.encryptedAmount, 'finance');
        const method = await (0, encryption_1.envelopeDecrypt)(p.encryptedMethod, 'finance');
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
//# sourceMappingURL=invoices.js.map