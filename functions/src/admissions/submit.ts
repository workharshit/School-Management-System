import { onCall, HttpsError } from 'firebase-functions/v2/https';
import * as admin from 'firebase-admin';
import { z } from 'zod';

const ApplicationPayloadSchema = z.object({
  applicantName: z.string().min(2),
  guardianContact: z.string().min(10),
  guardianEmail: z.string().email(),
  gradeAppliedFor: z.string().min(1),
  previousSchool: z.string().optional(),
  guardianName: z.string().min(2),
  dob: z.string().min(1),
  gender: z.enum(['male', 'female', 'other']),
  address: z.string().min(5)
});

/**
 * Public callable function to submit admissions applications.
 * Validates data server-side and writes directly to /applications collection.
 */
export const submitApplication = onCall(
  {
    enforceAppCheck: false, // Set to true once App Check tokens are provisioned
    cors: true
  },
  async (request) => {
    const rawData = request.data;
    const parseResult = ApplicationPayloadSchema.safeParse(rawData);

    if (!parseResult.success) {
      throw new HttpsError(
        'invalid-argument',
        'Invalid application payload',
        parseResult.error.flatten()
      );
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
  }
);
