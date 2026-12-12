import { z } from 'zod';

export const RoleEnum = z.enum([
  'superadmin',
  'admin',
  'admissions_officer',
  'teacher',
  'accountant',
  'app_admin',
  'counsellor',
  'registrar',
  'librarian',
  'transport_supervisor',
  'it_support',
  'student',
  'guardian'
]);

export type Role = z.infer<typeof RoleEnum>;

export const ADMIN_TIER_ROLES: Role[] = [
  'superadmin',
  'admin',
  'accountant',
  'it_support',
  'app_admin'
];

export function isAdminTierRole(role: Role): boolean {
  return ADMIN_TIER_ROLES.includes(role);
}

export const UserSchema = z.object({
  uid: z.string(),
  email: z.string().email(),
  displayName: z.string(),
  roleId: RoleEnum,
  disabled: z.boolean().default(false),
  createdAt: z.string().datetime().or(z.date())
});

export type User = z.infer<typeof UserSchema>;

export const RoleMetadataSchema = z.object({
  id: RoleEnum,
  name: z.string(),
  description: z.string()
});

export type RoleMetadata = z.infer<typeof RoleMetadataSchema>;

export interface CustomClaims {
  role: Role;
  mfaEnrolled?: boolean;
  assignedClassIds?: string[];
  studentId?: string;
  guardianId?: string;
  parentId?: string;
  linkedStudentIds?: string[];
  [key: string]: unknown;
}
