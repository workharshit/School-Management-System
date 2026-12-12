import { z } from 'zod';
import { EncryptedFieldSchema } from './adminProfile';

export const FINANCE_KMS_KEY_NAME = 'projects/your-firebase-project-id/locations/asia-south1/keyRings/school-keyring/cryptoKeys/finance-kek';

/**
 * Encrypted Fee structure (/fees/{feeId})
 * Sensitive amount field is envelope-encrypted string. Plaintext amounts are forbidden.
 */
export const FeeSchema = z.object({
  id: z.string(),
  description: z.string(),
  dueDate: z.string().datetime().or(z.date()),
  // Ciphertext string representing encrypted numeric amount
  encryptedAmount: EncryptedFieldSchema,
  keyId: z.string().default(FINANCE_KMS_KEY_NAME),
  encVersion: z.number().default(1),
  createdAt: z.string().datetime().or(z.date())
});

export type Fee = z.infer<typeof FeeSchema>;

/**
 * Encrypted Invoice structure (/invoices/{invoiceId})
 * Amount and status (paid/unpaid) are envelope-encrypted.
 */
export const InvoiceSchema = z.object({
  id: z.string(),
  studentId: z.string(),
  feeId: z.string(),
  dueDate: z.string().datetime().or(z.date()),
  paidDate: z.string().datetime().or(z.date()).optional().nullable(),
  // Ciphertext strings
  encryptedAmount: EncryptedFieldSchema,
  encryptedStatus: EncryptedFieldSchema.describe('Encrypted status: paid | unpaid | partial | overdue'),
  keyId: z.string().default(FINANCE_KMS_KEY_NAME),
  encVersion: z.number().default(1),
  createdAt: z.string().datetime().or(z.date())
});

export type Invoice = z.infer<typeof InvoiceSchema>;

/**
 * Encrypted Payment record (/payments/{paymentId})
 * Amount and method are envelope-encrypted. Card numbers are NEVER stored.
 */
export const PaymentSchema = z.object({
  id: z.string(),
  invoiceId: z.string(),
  studentId: z.string(),
  date: z.string().datetime().or(z.date()),
  stripePaymentIntentId: z.string().optional().describe('Opaque Stripe reference ID'),
  stripeCustomerId: z.string().optional().describe('Opaque Stripe customer ID'),
  // Ciphertext strings
  encryptedAmount: EncryptedFieldSchema,
  encryptedMethod: EncryptedFieldSchema.describe('Encrypted payment method e.g. stripe | bank_transfer'),
  keyId: z.string().default(FINANCE_KMS_KEY_NAME),
  encVersion: z.number().default(1),
  createdAt: z.string().datetime().or(z.date())
});

export type Payment = z.infer<typeof PaymentSchema>;

/**
 * Decrypted views returned only server-side by authenticated Cloud Functions
 */
export interface DecryptedInvoice {
  id: string;
  studentId: string;
  feeId: string;
  dueDate: string | Date;
  paidDate?: string | Date | null;
  amount: number;
  status: 'paid' | 'unpaid' | 'partial' | 'overdue';
  createdAt: string | Date;
}

export interface DecryptedPayment {
  id: string;
  invoiceId: string;
  studentId: string;
  date: string | Date;
  amount: number;
  method: string;
  stripePaymentIntentId?: string;
}
