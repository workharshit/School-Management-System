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
exports.submitApplication = void 0;
const https_1 = require("firebase-functions/v2/https");
const admin = __importStar(require("firebase-admin"));
const zod_1 = require("zod");
const ApplicationPayloadSchema = zod_1.z.object({
    applicantName: zod_1.z.string().min(2),
    guardianContact: zod_1.z.string().min(10),
    guardianEmail: zod_1.z.string().email(),
    gradeAppliedFor: zod_1.z.string().min(1),
    previousSchool: zod_1.z.string().optional(),
    guardianName: zod_1.z.string().min(2),
    dob: zod_1.z.string().min(1),
    gender: zod_1.z.enum(['male', 'female', 'other']),
    address: zod_1.z.string().min(5)
});
/**
 * Public callable function to submit admissions applications.
 * Validates data server-side and writes directly to /applications collection.
 */
exports.submitApplication = (0, https_1.onCall)({
    enforceAppCheck: false, // Set to true once App Check tokens are provisioned
    cors: true
}, async (request) => {
    const rawData = request.data;
    const parseResult = ApplicationPayloadSchema.safeParse(rawData);
    if (!parseResult.success) {
        throw new https_1.HttpsError('invalid-argument', 'Invalid application payload', parseResult.error.flatten());
    }
    const applicationData = parseResult.data;
    const db = admin.firestore();
    const applicationRef = db.collection('applications').doc();
    const applicationId = applicationRef.id;
    await applicationRef.set({
        id: applicationId,
        ...applicationData,
        status: 'new',
        submittedAt: admin.firestore.FieldValue.serverTimestamp()
    });
    // Write audit log entry
    await db.collection('audit_log').add({
        userId: request.auth?.uid || 'anonymous_applicant',
        action: 'SUBMIT_APPLICATION',
        tableName: 'applications',
        recordId: applicationId,
        timestamp: admin.firestore.FieldValue.serverTimestamp(),
        metadata: {
            applicantName: applicationData.applicantName,
            gradeAppliedFor: applicationData.gradeAppliedFor
        }
    });
    return {
        success: true,
        applicationId,
        message: 'Application successfully registered.'
    };
});
//# sourceMappingURL=submit.js.map