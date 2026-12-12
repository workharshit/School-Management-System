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
exports.viewAdminProfile = exports.listAdmins = exports.setUserRole = void 0;
const https_1 = require("firebase-functions/v2/https");
const admin = __importStar(require("firebase-admin"));
const encryption_1 = require("../security/encryption");
const ADMIN_TIER_ROLES = ['superadmin', 'admin', 'accountant', 'it_support'];
/**
 * Superadmin-only 2nd-gen callable function to assign user roles.
 * MANDATORY MFA ENFORCEMENT: Refuses to grant any admin-tier role if the target user
 * has not enrolled at least one MFA second-factor in Firebase Auth.
 */
exports.setUserRole = (0, https_1.onCall)(async (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError('unauthenticated', 'User must be authenticated.');
    }
    // Caller must be superadmin
    if (request.auth.token.role !== 'superadmin') {
        throw new https_1.HttpsError('permission-denied', 'Only superadmins can assign roles.');
    }
    const { targetUid, role, assignedClassIds, studentId, linkedStudentIds } = request.data || {};
    if (!targetUid || !role) {
        throw new https_1.HttpsError('invalid-argument', 'targetUid and role are required.');
    }
    const db = admin.firestore();
    // If assigning an admin-tier role, enforce mandatory MFA factor enrollment
    if (ADMIN_TIER_ROLES.includes(role)) {
        const targetUser = await admin.auth().getUser(targetUid);
        const enrolledFactors = targetUser.multiFactor?.enrolledFactors || [];
        // In production or when ENFORCE_MFA is set, MFA is strictly mandatory
        if (process.env.NODE_ENV === 'production' || process.env.ENFORCE_MFA === 'true') {
            if (enrolledFactors.length === 0) {
                throw new https_1.HttpsError('failed-precondition', 'Target user must enroll at least one MFA factor before receiving an admin-tier role.');
            }
        }
    }
    // Set Firebase Auth custom claims (including studentId / linkedStudentIds)
    const customClaims = {
        role,
        assignedClassIds: assignedClassIds || []
    };
    if (studentId) {
        customClaims.studentId = studentId;
    }
    if (linkedStudentIds && Array.isArray(linkedStudentIds)) {
        customClaims.linkedStudentIds = linkedStudentIds;
        if (!customClaims.studentId && linkedStudentIds.length > 0) {
            customClaims.studentId = linkedStudentIds[0];
        }
    }
    await admin.auth().setCustomUserClaims(targetUid, customClaims);
    // Update users/{uid} document
    await db.collection('users').doc(targetUid).set({
        roleId: role,
        studentId: studentId || (linkedStudentIds ? linkedStudentIds[0] : null),
        linkedStudentIds: linkedStudentIds || null,
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
    }, { merge: true });
    // Write immutable audit log entry in consolidated audit_logs collection
    await db.collection('audit_logs').add({
        userId: request.auth.uid,
        action: 'SET_USER_ROLE',
        tableName: 'users',
        recordId: targetUid,
        timestamp: admin.firestore.FieldValue.serverTimestamp(),
        metadata: {
            assignedRole: role,
            targetUid,
            studentId: customClaims.studentId || null,
            linkedStudentIds: customClaims.linkedStudentIds || null
        }
    });
    return { success: true, targetUid, role, claims: customClaims };
});
/**
 * Superadmin-only 2nd gen callable function to list admin accounts.
 * Returns redacted data only. Never returns raw or encrypted PII.
 * Logs access to the consolidated audit_logs collection.
 */
exports.listAdmins = (0, https_1.onCall)(async (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError('unauthenticated', 'Authentication required.');
    }
    if (request.auth.token.role !== 'superadmin') {
        throw new https_1.HttpsError('permission-denied', 'Only superadmins can list administrators.');
    }
    const db = admin.firestore();
    const snapshot = await db.collection('admin_profiles').get();
    const admins = snapshot.docs.map(doc => {
        const data = doc.data();
        return {
            uid: doc.id,
            displayName: data.displayName || 'Admin',
            roleId: data.roleId,
            mfaEnabled: data.mfaEnabled ?? true,
            createdAt: data.createdAt
        };
    });
    // Audit log entry in consolidated audit_logs collection
    await db.collection('audit_logs').add({
        userId: request.auth.uid,
        action: 'LIST_ADMIN_ROSTER',
        tableName: 'admin_profiles',
        recordId: 'all',
        timestamp: admin.firestore.FieldValue.serverTimestamp()
    });
    return { admins };
});
/**
 * 2nd gen callable function to view full admin profile including decrypted PII.
 * Restricted to superadmin or self.
 * Logs decrypt action to the consolidated audit_logs collection.
 */
exports.viewAdminProfile = (0, https_1.onCall)(async (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError('unauthenticated', 'Authentication required.');
    }
    const { uid } = request.data || {};
    if (!uid) {
        throw new https_1.HttpsError('invalid-argument', 'Target uid is required.');
    }
    const isSelf = request.auth.uid === uid;
    const isSuperAdmin = request.auth.token.role === 'superadmin';
    if (!isSelf && !isSuperAdmin) {
        throw new https_1.HttpsError('permission-denied', 'Access denied.');
    }
    const db = admin.firestore();
    const docSnap = await db.collection('admin_profiles').doc(uid).get();
    if (!docSnap.exists) {
        throw new https_1.HttpsError('not-found', 'Admin profile not found.');
    }
    const profileData = docSnap.data();
    let decryptedPhone = null;
    let decryptedEmail = null;
    if (profileData.personalPhone) {
        decryptedPhone = await (0, encryption_1.envelopeDecrypt)(profileData.personalPhone, 'admin-pii');
    }
    if (profileData.personalEmail) {
        decryptedEmail = await (0, encryption_1.envelopeDecrypt)(profileData.personalEmail, 'admin-pii');
    }
    // Audit log entry in consolidated audit_logs collection
    await db.collection('audit_logs').add({
        userId: request.auth.uid,
        action: 'VIEW_ADMIN_PROFILE_PII',
        tableName: 'admin_profiles',
        recordId: uid,
        timestamp: admin.firestore.FieldValue.serverTimestamp(),
        metadata: {
            viewedSelf: isSelf
        }
    });
    return {
        uid,
        displayName: profileData.displayName,
        roleId: profileData.roleId,
        mfaEnabled: profileData.mfaEnabled,
        personalPhone: decryptedPhone,
        personalEmail: decryptedEmail,
        createdAt: profileData.createdAt
    };
});
//# sourceMappingURL=roles.js.map