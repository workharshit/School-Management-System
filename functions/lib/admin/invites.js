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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendStaffInvite = void 0;
const https_1 = require("firebase-functions/v2/https");
const params_1 = require("firebase-functions/params");
const admin = __importStar(require("firebase-admin"));
const mail_1 = __importDefault(require("@sendgrid/mail"));
const sendgridApiKey = (0, params_1.defineSecret)('SENDGRID_API_KEY');
const ADMIN_TIER_ROLES = ['superadmin', 'admin'];
/**
 * Callable Cloud Function: sendStaffInvite
 *
 * Verifies caller has superadmin or admin privileges.
 * Integrates SendGrid via Secret Manager (secret: SENDGRID_API_KEY).
 * Creates a pending staff_invites document in Firestore.
 * Dispatches the invitation email via SendGrid API.
 *
 * ONLY confirms success if SendGrid returns HTTP 202 (Accepted).
 * If SendGrid fails or is unconfigured, logs detailed error in audit_logs
 * and surfaces the exact error to the client instead of swallowing it silently.
 */
exports.sendStaffInvite = (0, https_1.onCall)({ secrets: [sendgridApiKey] }, async (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError('unauthenticated', 'User must be authenticated.');
    }
    const callerRole = request.auth.token.role;
    if (!ADMIN_TIER_ROLES.includes(callerRole)) {
        throw new https_1.HttpsError('permission-denied', 'Only administrators can issue staff invitations.');
    }
    const { name, email, department, designation, role } = (request.data || {});
    if (!name || !email || !role) {
        throw new https_1.HttpsError('invalid-argument', 'Name, email, and role are required fields.');
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
        throw new https_1.HttpsError('invalid-argument', 'Invalid email address provided.');
    }
    const db = admin.firestore();
    // 1. Resolve SendGrid API Key from Secret Manager or environment
    let apiKey = process.env.SENDGRID_API_KEY || '';
    try {
        if (!apiKey && sendgridApiKey) {
            apiKey = sendgridApiKey.value();
        }
    }
    catch {
        // Secret not yet bound or local emulator execution
    }
    if (!apiKey) {
        // Record failure in audit_logs
        await db.collection('audit_logs').add({
            userId: request.auth.uid,
            action: 'STAFF_INVITE_SENDGRID_KEY_MISSING',
            tableName: 'staff_invites',
            recordId: email,
            timestamp: admin.firestore.FieldValue.serverTimestamp(),
            metadata: {
                error: 'SENDGRID_API_KEY secret is not provisioned in Secret Manager or environment variables.',
                recipient: email,
                requestedRole: role
            }
        });
        throw new https_1.HttpsError('failed-precondition', 'SendGrid API key is not configured in Google Cloud Secret Manager (secret: SENDGRID_API_KEY). Email delivery was not initiated.');
    }
    mail_1.default.setApiKey(apiKey);
    // 2. Generate invitation token & create invite record in Firestore
    const inviteRef = db.collection('staff_invites').doc();
    const inviteId = inviteRef.id;
    const inviteToken = Buffer.from(`${inviteId}:${Date.now()}:${Math.random()}`).toString('base64url');
    const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://your-firebase-project-id.firebaseapp.com').replace(/\/+$/, '');
    const inviteUrl = `${baseUrl}/login?invite=${inviteToken}`;
    const senderEmail = process.env.SENDGRID_SENDER_EMAIL || 'admissions@publicschool.example.org';
    await inviteRef.set({
        id: inviteId,
        name,
        email,
        department: department || 'General',
        designation: designation || 'Staff',
        role,
        invitedBy: request.auth.uid,
        status: 'sending',
        createdAt: admin.firestore.FieldValue.serverTimestamp()
    });
    // 3. Dispatch email via SendGrid
    const msg = {
        to: email,
        from: {
            email: senderEmail,
            name: 'Public School Administration'
        },
        subject: `Official Invitation: Join Public School Staff Portal (${role.toUpperCase()})`,
        text: `Hello ${name},\n\nYou have been invited by the administration of Public School to join the faculty portal with the role of '${role}'.\n\nPlease complete your account activation and mandatory MFA enrollment at:\n${inviteUrl}\n\nThis invitation is valid for 7 days.\n\nWarm regards,\nPublic School Administration`,
        html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px;">
          <h2 style="color: #0f172a; margin-top: 0;">Public School</h2>
          <p style="font-size: 14px; color: #475569;">Hello <strong>${name}</strong>,</p>
          <p style="font-size: 14px; color: #475569;">
            You have been officially invited to join the <strong>Public School Faculty &amp; Staff Portal</strong> with the role of <strong>${role.toUpperCase()}</strong> (${designation}, ${department}).
          </p>
          <div style="margin: 24px 0; text-align: center;">
            <a href="${inviteUrl}" style="background-color: #00b8e6; color: #020617; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: bold; display: inline-block;">
              Activate Account &amp; Setup MFA &rarr;
            </a>
          </div>
          <p style="font-size: 12px; color: #94a3b8;">
            Note: In compliance with institutional security guidelines, MFA setup is mandatory upon first login. This invitation link will expire in 7 days.
          </p>
          <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
          <p style="font-size: 11px; color: #94a3b8;">
            Public School &bull; 123 Education Lane, Campus City &bull; Helpline: +1 (555) 010-2000
          </p>
        </div>
      `
    };
    let sendGridResponse;
    try {
        sendGridResponse = await mail_1.default.send(msg);
    }
    catch (err) {
        const statusCode = err.code || err.statusCode || 500;
        const sendGridErrors = err.response?.body?.errors || [];
        const errorDetail = sendGridErrors.length > 0
            ? sendGridErrors.map((e) => e.message).join('; ')
            : err.message || 'Unknown SendGrid transmission error';
        // Log delivery failure in audit_logs
        await db.collection('audit_logs').add({
            userId: request.auth.uid,
            action: 'STAFF_INVITE_EMAIL_FAILED',
            tableName: 'staff_invites',
            recordId: inviteId,
            timestamp: admin.firestore.FieldValue.serverTimestamp(),
            metadata: {
                recipient: email,
                statusCode,
                error: errorDetail,
                sendGridErrors
            }
        });
        // Update invite record with failed status
        await inviteRef.set({
            status: 'failed',
            error: errorDetail,
            failedAt: admin.firestore.FieldValue.serverTimestamp()
        }, { merge: true });
        // DO NOT swallow the error — throw it directly so the admin UI receives the exact failure reason
        throw new https_1.HttpsError('internal', `SendGrid delivery failed (HTTP ${statusCode}): ${errorDetail}`);
    }
    // 4. Verify SendGrid accepted delivery (HTTP 202)
    const responseStatus = sendGridResponse[0]?.statusCode;
    const messageId = sendGridResponse[0]?.headers?.['x-message-id'] || 'sg-msg-accepted';
    if (responseStatus !== 202) {
        await inviteRef.set({
            status: 'rejected_by_provider',
            statusCode: responseStatus,
            updatedAt: admin.firestore.FieldValue.serverTimestamp()
        }, { merge: true });
        throw new https_1.HttpsError('internal', `SendGrid did not accept the message. Received status code ${responseStatus} instead of 202 Accepted.`);
    }
    // 5. Update Firestore invite record only after confirmed SendGrid HTTP 202
    await inviteRef.set({
        status: 'delivered',
        deliveryConfirmed: true,
        provider: 'sendgrid',
        statusCode: responseStatus,
        messageId,
        sentAt: admin.firestore.FieldValue.serverTimestamp()
    }, { merge: true });
    // 6. Log success in audit_logs
    await db.collection('audit_logs').add({
        userId: request.auth.uid,
        action: 'STAFF_INVITE_DELIVERED',
        tableName: 'staff_invites',
        recordId: inviteId,
        timestamp: admin.firestore.FieldValue.serverTimestamp(),
        metadata: {
            recipient: email,
            role,
            provider: 'sendgrid',
            statusCode: responseStatus,
            messageId
        }
    });
    return {
        success: true,
        statusCode: responseStatus,
        messageId,
        inviteId,
        email,
        role,
        deliveryConfirmed: true
    };
});
//# sourceMappingURL=invites.js.map