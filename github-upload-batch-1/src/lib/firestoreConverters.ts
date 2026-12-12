import {
  FirestoreDataConverter,
  QueryDocumentSnapshot,
  SnapshotOptions,
  DocumentData
} from 'firebase/firestore';
import { z } from 'zod';
import {
  UserSchema, User,
  AdminProfileSchema, AdminProfile,
  FeeSchema, Fee,
  InvoiceSchema, Invoice,
  PaymentSchema, Payment,
  StudentSchema, Student,
  CounselingNoteSchema, CounselingNote,
  AttendanceSchema, Attendance,
  GradeSchema, Grade,
  ApplicationSchema, Application
} from '../types';

export function createConverter<T>(
  schema: z.ZodTypeAny,
  idField: string = 'id'
): FirestoreDataConverter<T> {
  return {
    toFirestore(modelObject: T): DocumentData {
      const parsed = schema.parse(modelObject) as Record<string, unknown>;
      const data: Record<string, unknown> = { ...parsed };
      delete data[idField];
      return data;
    },
    fromFirestore(
      snapshot: QueryDocumentSnapshot,
      options: SnapshotOptions
    ): T {
      const data = snapshot.data(options);
      return schema.parse({ ...data, [idField]: snapshot.id }) as T;
    }
  };
}

export const userConverter = createConverter<User>(UserSchema, 'uid');
export const adminProfileConverter = createConverter<AdminProfile>(AdminProfileSchema, 'uid');
export const feeConverter = createConverter<Fee>(FeeSchema, 'id');
export const invoiceConverter = createConverter<Invoice>(InvoiceSchema, 'id');
export const paymentConverter = createConverter<Payment>(PaymentSchema, 'id');
export const studentConverter = createConverter<Student>(StudentSchema, 'id');
export const counselingNoteConverter = createConverter<CounselingNote>(CounselingNoteSchema, 'id');
export const attendanceConverter = createConverter<Attendance>(AttendanceSchema, 'id');
export const gradeConverter = createConverter<Grade>(GradeSchema, 'id');
export const applicationConverter = createConverter<Application>(ApplicationSchema, 'id');
