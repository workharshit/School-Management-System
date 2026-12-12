import { z } from 'zod';

export const StudentSchema = z.object({
  id: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  dob: z.string(),
  gender: z.enum(['male', 'female', 'other']),
  enrollmentNo: z.string(),
  classId: z.string(),
  status: z.enum(['active', 'transferred', 'graduated', 'suspended']).default('active'),
  createdAt: z.string().datetime().or(z.date())
});
export type Student = z.infer<typeof StudentSchema>;

export const CounselingNoteSchema = z.object({
  id: z.string(),
  studentId: z.string(),
  authorId: z.string(),
  counselorName: z.string(),
  note: z.string(),
  confidential: z.boolean().default(true),
  createdAt: z.string().datetime().or(z.date())
});
export type CounselingNote = z.infer<typeof CounselingNoteSchema>;

export const GuardianSchema = z.object({
  id: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  email: z.string().email(),
  phone: z.string()
});
export type Guardian = z.infer<typeof GuardianSchema>;

// Backward-compatible aliases for legacy imports
export const ParentSchema = GuardianSchema;
export type Parent = Guardian;

export const StudentGuardianSchema = z.object({
  id: z.string(),
  studentId: z.string(),
  guardianId: z.string(),
  relationship: z.enum(['father', 'mother', 'guardian', 'other'])
});
export type StudentGuardian = z.infer<typeof StudentGuardianSchema>;

// Backward-compatible aliases for legacy imports
export const StudentParentSchema = StudentGuardianSchema;
export type StudentParent = StudentGuardian;

export const TeacherSchema = z.object({
  id: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  email: z.string().email(),
  subjects: z.array(z.string()),
  assignedClassIds: z.array(z.string()).default([])
});
export type Teacher = z.infer<typeof TeacherSchema>;

export const ClassSchema = z.object({
  id: z.string(),
  name: z.string(),
  grade: z.string(),
  teacherId: z.string().describe('Class teacher ID')
});
export type Class = z.infer<typeof ClassSchema>;

export const SubjectSchema = z.object({
  id: z.string(),
  name: z.string(),
  code: z.string()
});
export type Subject = z.infer<typeof SubjectSchema>;

export const EnrollmentSchema = z.object({
  id: z.string(),
  studentId: z.string(),
  classId: z.string(),
  sessionYear: z.string(),
  rollNumber: z.number().or(z.string())
});
export type Enrollment = z.infer<typeof EnrollmentSchema>;

export const TimetableEntrySchema = z.object({
  id: z.string(),
  classId: z.string(),
  subjectId: z.string(),
  teacherId: z.string(),
  weekday: z.enum(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']),
  period: z.number(),
  room: z.string()
});
export type TimetableEntry = z.infer<typeof TimetableEntrySchema>;

export const AttendanceSchema = z.object({
  id: z.string(),
  studentId: z.string(),
  classId: z.string(),
  date: z.string(),
  status: z.enum(['present', 'absent', 'late', 'excused']),
  teacherId: z.string()
});
export type Attendance = z.infer<typeof AttendanceSchema>;

export const ExamSchema = z.object({
  id: z.string(),
  name: z.string(),
  date: z.string(),
  term: z.string(),
  classId: z.string(),
  subjectId: z.string()
});
export type Exam = z.infer<typeof ExamSchema>;

export const GradeSchema = z.object({
  id: z.string(),
  examId: z.string(),
  classId: z.string(),
  studentId: z.string(),
  marksObtained: z.number(),
  maxMarks: z.number().default(100),
  grade: z.string(),
  remarks: z.string().optional(),
  isPublished: z.boolean().default(false)
});
export type Grade = z.infer<typeof GradeSchema>;

export const MessageSchema = z.object({
  id: z.string(),
  senderId: z.string(),
  receiverId: z.string(),
  subject: z.string(),
  body: z.string(),
  sentDate: z.string().datetime().or(z.date()),
  readFlag: z.boolean().default(false)
});
export type Message = z.infer<typeof MessageSchema>;

export const EventSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  startDate: z.string().datetime().or(z.date()),
  endDate: z.string().datetime().or(z.date()),
  targetAudience: z.enum(['all', 'students', 'parents', 'teachers', 'public']).default('public')
});
export type Event = z.infer<typeof EventSchema>;

export const NewsPostSchema = z.object({
  id: z.string(),
  title: z.string(),
  slug: z.string(),
  content: z.string(),
  authorId: z.string(),
  datePosted: z.string().datetime().or(z.date()),
  category: z.string(),
  featuredImage: z.string().optional()
});
export type NewsPost = z.infer<typeof NewsPostSchema>;

export const ApplicationSchema = z.object({
  id: z.string(),
  applicantName: z.string(),
  guardianContact: z.string(),
  guardianEmail: z.string().email(),
  gradeAppliedFor: z.string(),
  status: z.enum(['new', 'reviewing', 'offered', 'enrolled', 'rejected']).default('new'),
  submittedAt: z.string().datetime().or(z.date())
});
export type Application = z.infer<typeof ApplicationSchema>;

export const AuditLogSchema = z.object({
  id: z.string(),
  userId: z.string(),
  action: z.string(),
  tableName: z.string(),
  recordId: z.string(),
  timestamp: z.string().datetime().or(z.date()),
  metadata: z.record(z.unknown()).optional()
});
export type AuditLog = z.infer<typeof AuditLogSchema>;
