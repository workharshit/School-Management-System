import { z } from 'zod';
import { RoleEnum } from './auth';

/**
 * Envelope encrypted field payload structure.
 * Ciphertext is an opaque string containing AES-256-GCM ciphertext + auth tag.
 * Wrapped DEK is encrypted using Cloud KMS Key Encryption Key (KEK).
 */
export const EncryptedFieldSchema = z.object({
  ciphertext: z.string().describe('Base64 encoded ciphertext'),
  wrappedDek: z.string().describe('Base64 encoded Data Encryption Key wrapped by KMS'),
  iv: z.string().describe('Base64 encoded initialization vector'),
  keyId: z.string().describe('KMS Key resource ID or version reference')
});

export type EncryptedField = z.infer<typeof EncryptedFieldSchema>;

/**
 * Admin Profile stored strictly in /admin_profiles/{uid}.
 * Separated from general users collection to prevent listing and enumeration.
 * PII fields are encrypted at field-level with Cloud KMS envelope encryption.
 */
export const AdminProfileSchema = z.object({
  uid: z.string(),
  displayName: z.string(),
  roleId: RoleEnum,
  mfaEnabled: z.boolean().default(true),
  mfaFactors: z.array(z.string()).min(1, 'MFA is mandatory for admin-tier accounts'),
  
  // Field-level encrypted PII
  personalPhone: EncryptedFieldSchema.optional(),
  personalEmail: EncryptedFieldSchema.optional(),
  nationalIdHash: z.string().optional().describe('One-way HMAC hash for identification'),
  bankingDetails: EncryptedFieldSchema.optional(),

  keyId: z.string().default('projects/your-firebase-project-id/locations/asia-south1/keyRings/school-keyring/cryptoKeys/admin-pii-kek'),
  encVersion: z.number().default(1),
  createdAt: z.string().datetime().or(z.date()),
  updatedAt: z.string().datetime().or(z.date())
});

export type AdminProfile = z.infer<typeof AdminProfileSchema>;
