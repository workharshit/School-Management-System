"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.KMS_CONFIG = void 0;
/**
 * Cloud KMS Key Configurations segregated by data domain.
 * Principle of least privilege: Cloud Functions interacting with finance records
 * are granted access strictly to FINANCE_KEY_NAME, while admin profile handlers
 * are granted access strictly to ADMIN_PII_KEY_NAME.
 */
const projectId = process.env.GOOGLE_CLOUD_PROJECT ||
    process.env.GCLOUD_PROJECT ||
    process.env.FIREBASE_PROJECT_ID ||
    'your-firebase-project-id';
const locationId = process.env.KMS_LOCATION_ID || 'asia-south1';
const keyRingId = process.env.KMS_KEY_RING_ID || 'school-keyring';
exports.KMS_CONFIG = {
    projectId,
    locationId,
    keyRingId,
    // Key domain 1: Admin PII (Phone, Personal Email, Banking)
    adminPiiKeyName: `projects/${projectId}/locations/${locationId}/keyRings/${keyRingId}/cryptoKeys/admin-pii-kek`,
    // Key domain 2: Financial Data (Fees, Invoices, Payments)
    financeKeyName: `projects/${projectId}/locations/${locationId}/keyRings/${keyRingId}/cryptoKeys/finance-kek`,
};
//# sourceMappingURL=kms.js.map