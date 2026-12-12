'use client';

import {
  syncClassToFirestore,
  deleteClassFromFirestore,
  syncStudentToFirestore,
  syncApprovalToFirestore,
  syncCmsLinksToFirestore,
  syncInvoiceToFirestore,
  deleteInvoiceFromFirestore,
  syncSystemSettingsToFirestore,
  syncFeesContentToFirestore,
  syncResultToFirestore,
  deleteResultFromFirestore,
  syncAdmitCardToFirestore,
  deleteAdmitCardFromFirestore,
  syncAttendanceToFirestore,
} from '../firebase/classesSync';

// Unified client-side reactive store with localStorage persistence and cross-tab sync

export interface StoredApplication {
  id: string;
  studentName: string;
  grade: string;
  guardianName: string;
  guardianPhone: string;
  guardianEmail: string;
  parentName: string;
  parentPhone: string;
  parentEmail: string;
  dob: string;
  submissionDate: string;
  status: 'Pending' | 'Under Review' | 'Interview Scheduled' | 'Admitted' | 'Rejected';
  notes?: string;
}

export interface StoredNewsItem {
  id: string;
  category: string;
  date: string;
  title: string;
  summary: string;
  createdAt?: string;
}

export interface StoredCircular {
  id: string;
  title: string;
  date: string;
  isNew: boolean;
  createdAt?: string;
}

export interface StoredCampusPost {
  id: string;
  title: string;
  category: string;
  description: string;
  photos: string[];
  date: string;
  createdAt?: string;
}

export interface StoredGalleryItem {
  id: string;
  title: string;
  category: 'campus' | 'academics' | 'sports' | 'cultural';
  image: string;
  caption?: string;
  createdAt?: string;
}

export interface StoredTopper {
  id: string;
  name: string;
  standard: string;
  score: string;
  badge: string;
  photoUrl?: string;
}

export interface StoredAboutTeacher {
  id: string;
  name: string;
  photoUrl?: string;
  designation?: string;
  experience: string;
  classesTaught: string;
}

export interface StoredAboutContent {
  heroBadge: string;
  heroTitle: string;
  heroSubtitle: string;
  missionTitle: string;
  missionText: string;
  visionTitle: string;
  visionText: string;
  valuesTitle: string;
  valuesText: string;
  leadership: {
    name: string;
    role: string;
    creds: string;
    message: string;
  }[];
  teachers?: StoredAboutTeacher[];
  facilities: {
    title: string;
    desc: string;
  }[];
}

export interface StoredCurriculumStage {
  title: string;
  focus: string;
  subjects: string[];
}

export interface StoredCurriculumContent {
  heroBadge: string;
  heroTitle: string;
  heroSubtitle: string;
  stages: StoredCurriculumStage[];
  ctaTitle: string;
  ctaSubtitle: string;
}

export interface StoredFeeInvoice {
  id: string;
  studentId: string;
  studentName: string;
  classId?: string;
  grade: string;
  term: string;
  month?: string;
  tuitionFee?: number;
  busCharges?: number;
  otherCharges?: number;
  otherChargesLabel?: string;
  amount: number;
  paidAmount: number;
  dueDate: string;
  status: 'Paid' | 'Partial' | 'Pending' | 'Overdue';
  paymentMode?: string;
  receiptNumber?: string;
  updatedAt?: string;
}

export interface StoredStudent {
  id: string;
  studentId: string;
  firstName: string;
  lastName: string;
  dob: string;
  gender: string;
  className: string;
  sectionName: string;
  classId: string;
  rollNo: number;
  fatherName?: string;
  motherName?: string;
  address?: string;
  guardianName: string;
  guardianPhone: string;
  guardianEmail: string;
  portalPassword?: string;
  attendanceRate: number;
  feeStatus: 'Cleared' | 'Pending' | 'Overdue';
  status: 'active' | 'inactive';
}

export interface StoredClassSection {
  id: string;
  className: string;
  sectionName: string;
  classTeacher: string;
  classTeacherEmail?: string;
  room: string;
  capacity: number;
  enrolledCount: number;
}

export interface StoredAttendanceRecord {
  id: string;
  classId: string;
  studentId: string;
  date: string; // YYYY-MM-DD
  status: 'Present' | 'Absent' | 'Holiday';
  markedBy: string;
}

export interface StoredAdmitCardSchedule {
  date: string;
  subject: string;
  time: string;
}

export interface StoredAdmitCard {
  id: string;
  classId: string;
  className: string;
  sectionName: string;
  examTitle: string;
  examSession: string;
  startDate: string;
  endDate: string;
  examCenter: string;
  reportingTime: string;
  instructions: string;
  schedule: StoredAdmitCardSchedule[];
  published: boolean;
  updatedBy: string;
  updatedAt: string;
}

export interface StoredSubjectMark {
  code: string;
  name: string;
  theory: number;
  practical: number;
  maxMarks: number;
  grade: string;
}

export interface StoredStudentResult {
  id: string;
  classId: string;
  studentId: string;
  studentName: string;
  rollNo: number;
  termTitle: string;
  subjects: StoredSubjectMark[];
  totalObtained: number;
  totalMax: number;
  percentage: string;
  overallGrade: string;
  remarks: string;
  resultStatus: 'Pass' | 'Promoted' | 'Needs Improvement';
  published: boolean;
  updatedBy: string;
  updatedAt: string;
}

export interface StoredTimetableEntry {
  id: string;
  classId: string;
  className: string;
  weekday: 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday';
  period: number;
  timeSlot: string;
  subject: string;
  teacher: string;
  room: string;
}

export interface StoredCounselingNote {
  id: string;
  studentId: string;
  studentName: string;
  counselorName: string;
  category: 'Academic' | 'Behavioral' | 'Career' | 'Wellbeing';
  summary: string;
  followUpDate: string;
  createdAt: string;
  confidential: true;
}

export interface StoredQuickLink {
  title: string;
  url: string;
}

export interface StoredFeeStructureRow {
  grade: string;
  admissionFee: string;
  tuitionPerQuarter: string;
  annualComposite: string;
  includes: string;
}

export interface StoredFeesPageContent {
  eyebrow: string;
  title: string;
  subtitle: string;
  scheduleTitle: string;
  scheduleNote: string;
  rows: StoredFeeStructureRow[];
}

export const DEFAULT_FEES_CONTENT: StoredFeesPageContent = {
  eyebrow: 'TUITION & BILLING',
  title: 'Transparent fee structure.',
  subtitle:
    'View the official fee schedule below. Fee balances and receipts can be checked anytime in the Student & Parent Portal, and payments are accepted at the School Accounts Counter.',
  scheduleTitle: 'Academic Year 2026–2027 Schedule',
  scheduleNote: 'Payable at the School Accounts Counter (check due balances in Parent Portal).',
  rows: [
    {
      grade: 'Pre-Primary (Nursery, LKG, UKG)',
      admissionFee: '₹12,000',
      tuitionPerQuarter: '₹7,500',
      annualComposite: '₹30,000',
      includes: 'Activity material, phonics kits, wellness, play equipment.',
    },
    {
      grade: 'Primary School (Grades I – V)',
      admissionFee: '₹15,000',
      tuitionPerQuarter: '₹9,000',
      annualComposite: '₹36,000',
      includes: 'Computer lab, library, co-curricular clubs, physical education.',
    },
    {
      grade: 'Middle School (Grades VI – VIII)',
      admissionFee: '₹18,000',
      tuitionPerQuarter: '₹11,000',
      annualComposite: '₹44,000',
      includes: 'Science labs, AI robotics coding modules, sports equipment.',
    },
    {
      grade: 'Secondary (Grades IX – X)',
      admissionFee: '₹20,000',
      tuitionPerQuarter: '₹13,500',
      annualComposite: '₹54,000',
      includes: 'CBSE board practical labs, mock series, academic counseling.',
    },
    {
      grade: 'Senior Secondary (Grades XI – XII)',
      admissionFee: '₹22,000',
      tuitionPerQuarter: '₹16,500',
      annualComposite: '₹66,000',
      includes: 'Science / Commerce clinics, test modules, career seminars.',
    },
  ],
};

export interface StoredSystemSettings {
  schoolName: string;
  trustName: string;
  cbseAffiliationNo: string;
  activeSession: string;
  admissionsOpen: boolean;
  currentTerm: string;
  officialPhone: string;
  officialEmail: string;
  campusAddress: string;
  mfaEnforced: boolean;
  sessionTimeoutMins: number;
}

export const DEFAULT_SYSTEM_SETTINGS: StoredSystemSettings = {
  schoolName: 'Public School',
  trustName: 'Public School Educational Trust',
  cbseAffiliationNo: '0000000',
  activeSession: '2026–2027',
  admissionsOpen: true,
  currentTerm: 'Term 2 (Half-Yearly)',
  officialPhone: '+1 (555) 010-2000',
  officialEmail: 'admissions@publicschool.example.org',
  campusAddress: '123 Education Lane, Campus City - 100001',
  mfaEnforced: true,
  sessionTimeoutMins: 60,
};

const DEFAULT_ACADEMIC_LINKS: StoredQuickLink[] = [
  { title: 'CBSE Affiliated Curriculum (Pre-Nursery to XII)', url: '/curriculum' },
  { title: 'Prescribed Book List & Uniform Guidelines', url: '/about' },
  { title: 'Class Timetable & Daily Academic Schedule', url: '/curriculum' },
  { title: 'Code of Student Conduct & Discipline Rules', url: '/policies' },
  { title: 'Academic Calendar Session 2026–2027', url: '/events' },
];

const DEFAULT_DOWNLOADS: StoredQuickLink[] = [
  { title: 'Online Admission Registration Form (PDF)', url: '/admissions' },
  { title: 'Public School Prospectus 2026–27', url: '/about' },
  { title: 'Detailed Fee Structure Schedule 2026–27', url: '/fees' },
  { title: 'Transfer Certificate (TC) Application Form', url: '/contact' },
];

export interface StoredAnnouncement {
  id: string;
  title: string;
  targetAudience: 'all' | 'guardians' | 'students' | 'teachers' | 'admissions';
  channels: ('email' | 'sms' | 'push')[];
  message: string;
  sentBy: string;
  sentAt: string;
  recipientCount: number;
}

export type ApprovalActionType =
  | 'FEE_PAYMENT_HIGH_VALUE'
  | 'FEE_INVOICE_EDIT'
  | 'FEE_INVOICE_DELETE'
  | 'FEE_PAID_ROLLBACK'
  | 'FEE_NEW_HIGH_VALUE'
  | 'RESULT_PUBLISHED_EDIT'
  | 'RESULT_STATUS_OVERRIDE'
  | 'RESULT_BULK_PUBLISH'
  | 'ADMIT_CARD_PUBLISH'
  | 'STUDENT_CRITICAL_EDIT'
  | 'STUDENT_PASSWORD_RESET'
  | 'STUDENT_DELETE'
  | 'STUDENT_BULK_IMPORT'
  | 'ATTENDANCE_BACKDATED_EDIT';

export interface StoredApprovalRequest {
  id: string;
  actionType: ApprovalActionType;
  title: string;
  description: string;
  reason: string;
  classId: string;
  className?: string;
  studentId?: string;
  studentName?: string;
  beforeSummary: string;
  afterSummary: string;
  payload: Record<string, any>;
  requestedBy: string;
  requestedRole: string;
  requestedAt: string;
  expiresAt: string;
  status: 'Pending' | 'Approved' | 'Rejected' | 'Expired';
  reviewedBy?: string;
  reviewedAt?: string;
  reviewNote?: string;
}

export interface StoredStaffMember {
  id: string;
  name: string;
  email: string;
  department: string;
  designation: string;
  role:
    | 'superadmin'
    | 'admin'
    | 'admissions_officer'
    | 'teacher'
    | 'accountant'
    | 'app_admin'
    | 'counsellor'
    | 'registrar'
    | 'it_support';
  uid?: string;
  disabled?: boolean;
  mfaEnrolled: boolean;
  status: 'Active' | 'Invited' | 'Disabled';
}

export interface StoredAuditEntry {
  id: string;
  action: string;
  actor: string;
  table: string;
  recordId: string;
  timestamp: string;
  ipAddress: string;
  details: string;
  status: 'SUCCESS' | 'WARNING' | 'DENIED';
}

const DEFAULT_APPLICATIONS: StoredApplication[] = [];

const DEFAULT_NEWS: StoredNewsItem[] = [];

const DEFAULT_CIRCULARS: StoredCircular[] = [];

const DEFAULT_INVOICES: StoredFeeInvoice[] = [];

const DEFAULT_STUDENTS: StoredStudent[] = [];

const DEFAULT_CLASSES: StoredClassSection[] = [];

const DEFAULT_ADMIT_CARDS: StoredAdmitCard[] = [];

const DEFAULT_RESULTS: StoredStudentResult[] = [];

const DEFAULT_GALLERY: StoredGalleryItem[] = [
  {
    id: 'gal-campus-main',
    title: 'Public School Main Campus',
    category: 'campus',
    image: '/images/background.png',
    caption: 'Academic campus & learning blocks.',
  },
];

const DEFAULT_TOPPERS: StoredTopper[] = [];

const DEFAULT_ABOUT_CONTENT: StoredAboutContent = {
  heroBadge: 'About the School',
  heroTitle: 'Nurturing potential for over two decades.',
  heroSubtitle:
    'Public School Educational Trust institution dedicated to CBSE academic excellence and character formation.',
  missionTitle: 'Cultivate inquisitive thinkers',
  missionText:
    'Provide an inclusive, intellectually stimulating environment that encourages critical inquiry, ethical responsibility, and active leadership.',
  visionTitle: 'Empower future leaders',
  visionText:
    'Be recognized as a premier center of learning, graduating compassionate, skilled individuals ready for higher education and civic life.',
  valuesTitle: 'Integrity & Excellence',
  valuesText:
    'Integrity, humility, intellectual curiosity, mutual respect, and perseverance form the bedrock of our student culture.',
  leadership: [
    {
      name: 'Dr. Eleanor Vance',
      role: 'Principal, Public School',
      creds: 'M.Sc., B.Ed., Over 20 Years in Educational Leadership',
      message:
        'Our vision is centered on creating a learning environment that encourages curiosity, resilience, and community responsibility.',
    },
    {
      name: 'Prof. Marcus Sterling',
      role: 'Director, Public School',
      creds: 'Institutional Governance & Academic Strategic Growth',
      message:
        'We focus on balanced academic rigor, modern laboratories, and values-driven mentorship so every student thrives.',
    },
  ],
  facilities: [
    {
      title: 'Science Laboratories',
      desc: 'Physics, Chemistry, and Biology laboratories equipped with practical apparatus and safety gear.',
    },
    {
      title: 'Computer & Coding Lab',
      desc: 'Networked computing lab supporting foundational digital literacy, Python, and project work.',
    },
    {
      title: 'Central Library',
      desc: 'Curated reference textbooks, periodicals, and quiet reading spaces.',
    },
    {
      title: 'Sports & Athletics',
      desc: 'Open grounds for cricket, athletics, badminton, and supervised physical education.',
    },
    {
      title: 'Smart Classrooms',
      desc: 'Interactive audio-visual instructional aids supporting conceptual clarity.',
    },
    {
      title: 'School Transport',
      desc: 'Supervised bus routes covering surrounding neighborhoods and transit corridors.',
    },
  ],
  teachers: [],
};

const DEFAULT_CURRICULUM_CONTENT: StoredCurriculumContent = {
  heroBadge: 'CBSE & NEP 2020',
  heroTitle: 'Rigorous, balanced curriculum.',
  heroSubtitle:
    'Structured progression from foundational early learning to Senior Secondary Science and Commerce streams.',
  stages: [
    {
      title: 'Foundational Stage (Nursery – UKG)',
      focus: 'Play-based cognitive exploration and language enrichment',
      subjects: [
        'Sensory Development & Motor Skills',
        'English Phonics & Storytelling',
        'Early Numeracy & Math Play',
        'Hindi Varnamala',
        'Art, Music & Free Expression',
      ],
    },
    {
      title: 'Preparatory Stage (Grades I – V)',
      focus: 'Core competencies in literacy, numeracy, and scientific inquiry',
      subjects: [
        'English Language & Reading',
        'Hindi / Regional Language',
        'Mathematics & Mental Math',
        'Environmental Studies (EVS)',
        'Computer Basics',
      ],
    },
    {
      title: 'Middle School (Grades VI – VIII)',
      focus: 'Disciplinary depth, experimental science, and logical reasoning',
      subjects: [
        'Physics, Chemistry & Biology Labs',
        'Algebra & Geometry',
        'Social Sciences',
        'Languages (English, Hindi, Sanskrit)',
        'Coding & Digital Foundations',
      ],
    },
    {
      title: 'Secondary & Senior Secondary (Grades IX – XII)',
      focus: 'CBSE Board exam mastery and university entrance readiness',
      subjects: [
        'Science Stream: Physics, Chemistry, Math / Biology, Computer Science, English Core',
        'Commerce Stream: Accountancy, Business Studies, Economics, Applied Math, English Core',
      ],
    },
  ],
  ctaTitle: 'Questions about grade placement?',
  ctaSubtitle:
    'Connect with our academic coordinators for guidance on syllabus, age criteria, and subject combinations.',
};

const DEFAULT_TIMETABLE: StoredTimetableEntry[] = [];

const DEFAULT_COUNSELING_NOTES: StoredCounselingNote[] = [];

const DEFAULT_ANNOUNCEMENTS: StoredAnnouncement[] = [];

const DEFAULT_STAFF: StoredStaffMember[] = [];

const DEFAULT_AUDIT_LOGS: StoredAuditEntry[] = [];

const LEGACY_DUMMY_IDS = new Set([
  'APP-2026-081',
  'APP-2026-080',
  'APP-2026-079',
  'APP-2026-078',
  'INV-2026-101',
  'INV-2026-102',
  'INV-2026-103',
  'INV-2026-104',
  'INV-2026-105',
  'INV-2026-106',
  'MCS-2024-042',
  'MCS-2023-118',
  'MCS-2022-094',
  'MCS-2024-009',
  'MCS-2025-055',
  'class-1-a',
  'class-1-b',
  'class-5-a',
  'class-10-a',
  'AC-class-1-a-term1',
  'RES-MCS-2024-042-term1',
  'tt-1',
  'tt-2',
  'tt-3',
  'tt-4',
  'tt-5',
  'CN-2026-01',
  'CN-2026-02',
  'ANN-101',
  'ANN-102',
  'STF-001',
  'STF-002',
  'STF-003',
  'STF-004',
  'STF-005',
  'STF-006',
  'STF-007',
  'AUD-9022',
  'AUD-9021',
  'AUD-9020',
  'AUD-9019',
  'AUD-9018',
]);

function purgeLegacyDummyDataOnce(): void {
  if (typeof window === 'undefined') return;
  try {
    if (localStorage.getItem('mcs_store_clean_v1') === '1') return;
    const keys = [
      'mcs_applications',
      'mcs_news',
      'mcs_circulars',
      'mcs_invoices',
      'mcs_students',
      'mcs_classes',
      'mcs_admit_cards',
      'mcs_results',
      'mcs_timetable',
      'mcs_counseling_notes',
      'mcs_announcements',
      'mcs_staff',
      'mcs_audit_logs',
    ];
    for (const k of keys) {
      const raw = localStorage.getItem(k);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const cleaned = parsed.filter(
          (item: { id?: string; studentId?: string }) =>
            !(item.id && LEGACY_DUMMY_IDS.has(item.id)) &&
            !(item.studentId && LEGACY_DUMMY_IDS.has(item.studentId))
        );
        localStorage.setItem(k, JSON.stringify(cleaned));
      }
    }
    const activeStu = localStorage.getItem('mcs_portal_student_id');
    if (activeStu && LEGACY_DUMMY_IDS.has(activeStu)) {
      localStorage.removeItem('mcs_portal_student_id');
    }
    localStorage.setItem('mcs_store_clean_v1', '1');
  } catch {
    // Ignore storage quota or malformed JSON
  }
}

// Helper to safely get from localStorage
function getLocal<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  purgeLegacyDummyDataOnce();
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

// Helper to safely set in localStorage
function setLocal<T>(key: string, val: T): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(val));
    window.dispatchEvent(new Event(`mcs_store_${key}`));
  } catch (err) {
    console.error(err);
  }
}

function pushServerSync(payload: Record<string, unknown>): void {
  if (typeof window === 'undefined' || typeof fetch !== 'function') return;
  try {
    void fetch('/api/store/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).catch(() => {});
  } catch {
    // ignore in non-browser/test envs
  }
}

async function pushCmsFeed(
  payload: Record<string, unknown>
): Promise<{ ok: boolean; error?: string; photosSaved?: number }> {
  if (typeof window === 'undefined' || typeof fetch !== 'function') {
    return { ok: true };
  }
  try {
    const res = await fetch('/api/cms/feed', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.ok) {
      return { ok: false, error: json?.error || `Server error (${res.status})` };
    }
    return { ok: true, photosSaved: json?.photosSaved };
  } catch {
    return { ok: false, error: 'Network error while saving to server.' };
  }
}

function mergeByTimestamp<T extends { id: string; updatedAt?: string }>(
  current: T[],
  remote: T[]
): T[] {
  const byId = new Map<string, T>();
  current.forEach((item) => byId.set(item.id, item));
  remote.forEach((r) => {
    const local = byId.get(r.id);
    if (local?.updatedAt && r.updatedAt && local.updatedAt > r.updatedAt) {
      return;
    }
    byId.set(r.id, r);
  });
  return Array.from(byId.values());
}

function nowFormatted(): string {
  return new Date().toISOString().replace('T', ' ').slice(0, 19);
}

function computeInvoiceStatus(amount: number, paidAmount: number, existingStatus?: StoredFeeInvoice['status']): StoredFeeInvoice['status'] {
  if (paidAmount >= amount && amount > 0) return 'Paid';
  if (paidAmount > 0 && paidAmount < amount) return 'Partial';
  if (existingStatus === 'Overdue') return 'Overdue';
  return 'Pending';
}

export const SchoolStore = {
  // Unique Student ID (MCS-<CURRENT_YEAR>-XXXXXX 6-digit) & Strong Random Password Generators
  generateUniqueStudentId(existingOverride?: Set<string>, yearOverride?: number): string {
    const existing =
      existingOverride || new Set(this.getStudents().map((s) => s.studentId.trim().toUpperCase()));
    const year = yearOverride ?? new Date().getFullYear();

    const randomSixDigits = (): number => {
      if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
        const arr = new Uint32Array(1);
        crypto.getRandomValues(arr);
        return 100000 + (arr[0] % 900000);
      }
      return Math.floor(100000 + Math.random() * 900000);
    };

    // Generate unique non-sequential 6-digit code: MCS-YYYY-123456
    for (let attempt = 0; attempt < 5000; attempt++) {
      const code = randomSixDigits();
      const candidate = `MCS-${year}-${code}`;
      if (!existing.has(candidate)) {
        return candidate;
      }
    }
    let fallback = `MCS-${year}-${randomSixDigits()}`;
    while (existing.has(fallback)) {
      fallback = `MCS-${year}-${randomSixDigits()}`;
    }
    return fallback;
  },

  generateRandomPassword(): string {
    const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const lower = 'abcdefghjkmnpqrstuvwxyz';
    const digits = '23456789';
    const symbols = '@#$%!';
    const pick = (pool: string) => pool[Math.floor(Math.random() * pool.length)];
    const parts = [
      pick(upper),
      pick(upper),
      pick(lower),
      pick(lower),
      pick(lower),
      pick(digits),
      pick(digits),
      pick(symbols),
    ];
    for (let i = parts.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [parts[i], parts[j]] = [parts[j], parts[i]];
    }
    return parts.join('');
  },

  // Applications
  getApplications(): StoredApplication[] {
    return getLocal<StoredApplication[]>('mcs_applications', DEFAULT_APPLICATIONS);
  },
  hydrateApplications(remote: StoredApplication[]): void {
    if (!remote || remote.length === 0) return;
    const current = this.getApplications();
    const byId = new Map<string, StoredApplication>();
    current.forEach((a) => byId.set(a.id, a));
    remote.forEach((a) => byId.set(a.id, a));
    setLocal('mcs_applications', Array.from(byId.values()));
  },
  addApplication(app: StoredApplication): void {
    const existing = this.getApplications();
    setLocal('mcs_applications', [app, ...existing]);
  },
  updateApplicationStatus(id: string, status: StoredApplication['status']): void {
    const apps = this.getApplications().map((a) => (a.id === id ? { ...a, status } : a));
    setLocal('mcs_applications', apps);
    pushServerSync({ type: 'applicationStatus', id, status });
    this.addAuditLog({
      action: 'ADMISSION_STATUS_CHANGE',
      actor: this.getActiveAdminSession().email,
      table: 'applications',
      recordId: id,
      details: `Updated application status to "${status}".`,
      status: 'SUCCESS',
    });
  },

  // News (Synced to Firestore + Student Android App Notice Board)
  getNews(): StoredNewsItem[] {
    return getLocal<StoredNewsItem[]>('mcs_news', DEFAULT_NEWS);
  },
  hydrateNews(remote: StoredNewsItem[]): void {
    if (!Array.isArray(remote)) return;
    setLocal('mcs_news', remote);
  },
  addNews(item: StoredNewsItem): void {
    const saved = { ...item, createdAt: item.createdAt || new Date().toISOString() };
    const list = this.getNews();
    setLocal('mcs_news', [saved, ...list]);
    pushCmsFeed({ action: 'add_news', item: saved });
  },
  deleteNews(id: string): void {
    const list = this.getNews().filter((n) => n.id !== id);
    setLocal('mcs_news', list);
    pushCmsFeed({ action: 'delete_news', id });
  },

  // Circulars (Synced to Firestore + Student Android App)
  getCirculars(): StoredCircular[] {
    return getLocal<StoredCircular[]>('mcs_circulars', DEFAULT_CIRCULARS);
  },
  hydrateCirculars(remote: StoredCircular[]): void {
    if (!Array.isArray(remote)) return;
    setLocal('mcs_circulars', remote);
  },
  addCircular(circ: StoredCircular): void {
    const saved = { ...circ, createdAt: circ.createdAt || new Date().toISOString() };
    const list = this.getCirculars();
    setLocal('mcs_circulars', [saved, ...list]);
    pushCmsFeed({ action: 'add_circular', item: saved });
  },
  deleteCircular(id: string): void {
    const list = this.getCirculars().filter((c) => c.id !== id);
    setLocal('mcs_circulars', list);
    pushCmsFeed({ action: 'delete_circular', id });
  },

  // School Campus Updates & Photos (Admin CMS -> Android App Home)
  getCampusPosts(): StoredCampusPost[] {
    return getLocal<StoredCampusPost[]>('mcs_campus_posts', []);
  },
  hydrateCampusPosts(remote: StoredCampusPost[]): void {
    if (!Array.isArray(remote)) return;
    setLocal('mcs_campus_posts', remote);
  },
  addCampusPost(post: StoredCampusPost): void {
    const saved = { ...post, createdAt: post.createdAt || new Date().toISOString() };
    const list = this.getCampusPosts().filter((p) => p.id !== saved.id);
    setLocal('mcs_campus_posts', [saved, ...list]);
    void pushCmsFeed({ action: 'add_campus', item: saved });
  },
  async addCampusPostRemote(
    post: StoredCampusPost
  ): Promise<{ ok: boolean; error?: string; photosSaved?: number }> {
    const saved = { ...post, createdAt: post.createdAt || new Date().toISOString() };
    const list = this.getCampusPosts().filter((p) => p.id !== saved.id);
    setLocal('mcs_campus_posts', [saved, ...list]);
    return pushCmsFeed({ action: 'add_campus', item: saved });
  },
  deleteCampusPost(id: string): void {
    const list = this.getCampusPosts().filter((p) => p.id !== id);
    setLocal('mcs_campus_posts', list);
    pushCmsFeed({ action: 'delete_campus', id });
  },

  // Invoices & Month-wise Student Fee Management
  getInvoices(): StoredFeeInvoice[] {
    return getLocal<StoredFeeInvoice[]>('mcs_invoices', DEFAULT_INVOICES);
  },
  hydrateInvoices(remote: StoredFeeInvoice[]): void {
    if (!remote || remote.length === 0) return;
    setLocal('mcs_invoices', mergeByTimestamp(this.getInvoices(), remote));
  },
  getStudentInvoices(studentId: string): StoredFeeInvoice[] {
    const cleanId = studentId.trim().toUpperCase();
    return this.getInvoices().filter((inv) => inv.studentId.trim().toUpperCase() === cleanId);
  },
  syncStudentFeeStatus(studentId: string): void {
    const cleanId = studentId.trim().toUpperCase();
    const stuInvoices = this.getStudentInvoices(cleanId);
    let nextFeeStatus: StoredStudent['feeStatus'] = 'Cleared';
    if (stuInvoices.some((i) => i.status === 'Overdue')) {
      nextFeeStatus = 'Overdue';
    } else if (stuInvoices.some((i) => i.status === 'Pending' || i.status === 'Partial')) {
      nextFeeStatus = 'Pending';
    }
    let updatedTarget: StoredStudent | undefined;
    const updatedStudents = this.getStudents().map((s) => {
      if (s.studentId.trim().toUpperCase() !== cleanId) return s;
      updatedTarget = { ...s, feeStatus: nextFeeStatus };
      return updatedTarget;
    });
    setLocal('mcs_students', updatedStudents);
    if (updatedTarget) {
      void syncStudentToFirestore(updatedTarget);
      pushServerSync({ type: 'student', student: updatedTarget });
    }
  },
  addInvoice(inv: StoredFeeInvoice): void {
    const cleanStudentId = inv.studentId.trim().toUpperCase();
    const matchedStudent = this.getStudents().find(
      (s) => s.studentId.trim().toUpperCase() === cleanStudentId
    );
    const status = computeInvoiceStatus(inv.amount, inv.paidAmount, inv.status);
    const savedInv: StoredFeeInvoice = {
      ...inv,
      studentId: cleanStudentId,
      classId: inv.classId || matchedStudent?.classId || '',
      grade:
        inv.grade ||
        (matchedStudent ? `${matchedStudent.className}-${matchedStudent.sectionName}` : ''),
      status,
      updatedAt: new Date().toISOString(),
    };
    const list = [savedInv, ...this.getInvoices()];
    setLocal('mcs_invoices', list);
    void syncInvoiceToFirestore(savedInv);
    pushServerSync({
      type: 'invoices',
      studentId: cleanStudentId,
      singleInvoice: savedInv,
      notifyFee: true,
      items: this.getStudentInvoices(cleanStudentId),
    });
    this.syncStudentFeeStatus(cleanStudentId);
    this.addAuditLog({
      action: 'FEE_INVOICE_CREATED',
      actor: 'admin@publicschool.example.org',
      table: 'fee_invoices',
      recordId: savedInv.id,
      details: `Created invoice (${savedInv.month || savedInv.term}) ₹${savedInv.amount} (Paid: ₹${savedInv.paidAmount}) for ${cleanStudentId}.`,
      status: 'SUCCESS',
    });
  },
  updateInvoice(id: string, updates: Partial<StoredFeeInvoice>): void {
    let targetStudentId = '';
    const updated = this.getInvoices().map((inv) => {
      if (inv.id !== id) return inv;
      targetStudentId = inv.studentId;
      const tuitionFee = updates.tuitionFee !== undefined ? updates.tuitionFee : (inv.tuitionFee ?? inv.amount);
      const busCharges = updates.busCharges !== undefined ? updates.busCharges : (inv.busCharges ?? 0);
      const otherCharges = updates.otherCharges !== undefined ? updates.otherCharges : (inv.otherCharges ?? 0);
      const hasBreakdown =
        updates.tuitionFee !== undefined ||
        updates.busCharges !== undefined ||
        updates.otherCharges !== undefined;
      const amount =
        updates.amount !== undefined
          ? updates.amount
          : hasBreakdown
          ? tuitionFee + busCharges + otherCharges
          : inv.amount;
      const paidAmount = Math.min(amount, Math.max(0, updates.paidAmount !== undefined ? updates.paidAmount : inv.paidAmount));
      const status = computeInvoiceStatus(amount, paidAmount, updates.status || inv.status);
      return {
        ...inv,
        ...updates,
        tuitionFee,
        busCharges,
        otherCharges,
        amount,
        paidAmount,
        status,
        updatedAt: new Date().toISOString(),
      };
    });
    setLocal('mcs_invoices', updated);
    const updatedInv = updated.find((i) => i.id === id);
    if (updatedInv) {
      void syncInvoiceToFirestore(updatedInv);
    }
    if (targetStudentId) {
      pushServerSync({
        type: 'invoices',
        studentId: targetStudentId,
        singleInvoice: updatedInv,
        items: this.getStudentInvoices(targetStudentId),
      });
      this.syncStudentFeeStatus(targetStudentId);
      this.addAuditLog({
        action: 'FEE_INVOICE_UPDATED',
        actor: 'admin@publicschool.example.org',
        table: 'fee_invoices',
        recordId: id,
        details: `Updated fee details/charges for invoice ${id} (${targetStudentId}).`,
        status: 'SUCCESS',
      });
    }
  },
  deleteInvoice(id: string): void {
    const target = this.getInvoices().find((i) => i.id === id);
    setLocal(
      'mcs_invoices',
      this.getInvoices().filter((i) => i.id !== id)
    );
    void deleteInvoiceFromFirestore(id);
    if (target) {
      pushServerSync({
        type: 'deleteInvoice',
        invoiceId: id,
        studentId: target.studentId,
      });
      this.syncStudentFeeStatus(target.studentId);
    }
  },
  recordPayment(id: string, mode: string, receiptNumber: string): void {
    let targetStudentId = '';
    const nowIso = new Date().toISOString();
    const invoices = this.getInvoices().map((inv) => {
      if (inv.id !== id) return inv;
      targetStudentId = inv.studentId;
      return {
        ...inv,
        status: 'Paid' as const,
        paidAmount: inv.amount,
        paymentMode: mode,
        receiptNumber,
        updatedAt: nowIso,
      };
    });
    setLocal('mcs_invoices', invoices);
    const paidInv = invoices.find((i) => i.id === id);
    if (paidInv) {
      void syncInvoiceToFirestore(paidInv);
    }
    if (targetStudentId) {
      pushServerSync({
        type: 'invoices',
        studentId: targetStudentId,
        singleInvoice: paidInv,
        items: this.getStudentInvoices(targetStudentId),
      });
      this.syncStudentFeeStatus(targetStudentId);
    }
    this.addAuditLog({
      action: 'FEE_PAYMENT_RECORDED',
      actor: 'finance@publicschool.example.org',
      table: 'payments',
      recordId: id,
      details: `Recorded payment (${mode}). Generated receipt #${receiptNumber}.`,
      status: 'SUCCESS',
    });
  },

  // Students
  getStudents(): StoredStudent[] {
    return getLocal<StoredStudent[]>('mcs_students', DEFAULT_STUDENTS);
  },
  upsertStudents(incoming: StoredStudent[], syncRemote = true): void {
    const current = [...this.getStudents()];
    for (const s of incoming) {
      const idx = current.findIndex((c) => c.studentId === s.studentId);
      if (idx >= 0) {
        const preservedPassword =
          s.portalPassword && s.portalPassword.trim() !== ''
            ? s.portalPassword
            : current[idx].portalPassword;
        current[idx] = { ...current[idx], ...s, portalPassword: preservedPassword };
      } else {
        current.unshift(s);
      }
      if (syncRemote) {
        void syncStudentToFirestore(s);
        pushServerSync({ type: 'student', student: s });
      }
    }
    setLocal('mcs_students', current);
  },
  addStudent(student: StoredStudent): void {
    this.upsertStudents([student]);
    this.addAuditLog({
      action: 'STUDENT_CREATED',
      actor: this.getActiveAdminSession().email,
      table: 'students',
      recordId: student.studentId,
      details: `Enrolled ${student.firstName} ${student.lastName} into ${student.className}-${student.sectionName} with unique ID ${student.studentId}.`,
      status: 'SUCCESS',
    });
  },
  async enrollStudentAtomic(
    student: StoredStudent,
    initialInvoice?: StoredFeeInvoice | null
  ): Promise<{ studentId: string; student: StoredStudent; invoice?: StoredFeeInvoice | null }> {
    let finalStudent: StoredStudent = {
      ...student,
      id: student.studentId.trim().toUpperCase(),
      studentId: student.studentId.trim().toUpperCase(),
    };
    let finalInvoice: StoredFeeInvoice | null = initialInvoice || null;

    if (typeof window !== 'undefined' && typeof fetch === 'function') {
      try {
        const res = await fetch('/api/store/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: 'enrollStudent',
            student: finalStudent,
            initialInvoice: finalInvoice,
          }),
        });
        const data = await res.json().catch(() => null);
        if (res.ok && data?.ok && data.studentId) {
          finalStudent = {
            ...finalStudent,
            ...(data.student || {}),
            id: data.studentId,
            studentId: data.studentId,
          };
          if (data.invoice) {
            finalInvoice = data.invoice as StoredFeeInvoice;
          }
        }
      } catch {
        // Fallback to local generation + client Firestore sync below
      }
    }

    this.upsertStudents([finalStudent], false);
    void syncStudentToFirestore(finalStudent);
    if (finalInvoice) {
      const cleanInv: StoredFeeInvoice = {
        ...finalInvoice,
        studentId: finalStudent.studentId,
      };
      const existingInvs = this.getInvoices().filter((i) => i.id !== cleanInv.id);
      setLocal('mcs_invoices', [cleanInv, ...existingInvs]);
      void syncInvoiceToFirestore(cleanInv);
      finalInvoice = cleanInv;
    }

    this.addAuditLog({
      action: 'STUDENT_CREATED',
      actor: this.getActiveAdminSession().email,
      table: 'students',
      recordId: finalStudent.studentId,
      details: `Enrolled ${finalStudent.firstName} ${finalStudent.lastName} into ${finalStudent.className}-${finalStudent.sectionName} with unique ID ${finalStudent.studentId}${finalInvoice ? ` and initial fee ₹${finalInvoice.amount}` : ''}.`,
      status: 'SUCCESS',
    });

    return {
      studentId: finalStudent.studentId,
      student: finalStudent,
      invoice: finalInvoice,
    };
  },
  updateStudent(studentId: string, updates: Partial<StoredStudent>): void {
    const current = this.getStudents();
    const existingStu = current.find((s) => s.studentId === studentId);
    const activeRole = this.getActiveAdminSession().role;
    const canEditPassword = activeRole === 'superadmin' || activeRole === 'admin';
    const sanitizedUpdates: Partial<StoredStudent> = { ...updates };
    if (!canEditPassword || !sanitizedUpdates.portalPassword || !sanitizedUpdates.portalPassword.trim()) {
      delete sanitizedUpdates.portalPassword;
    } else {
      sanitizedUpdates.portalPassword = sanitizedUpdates.portalPassword.trim();
    }
    const previousPassword = existingStu?.portalPassword;
    const updated = current.map((s) =>
      s.studentId === studentId
        ? {
            ...s,
            ...sanitizedUpdates,
            guardianName:
              sanitizedUpdates.fatherName !== undefined
                ? sanitizedUpdates.fatherName
                : sanitizedUpdates.guardianName !== undefined
                ? sanitizedUpdates.guardianName
                : s.guardianName,
          }
        : s
    );
    setLocal('mcs_students', updated);
    const updatedStu = updated.find((s) => s.studentId === studentId);
    if (updatedStu) {
      void syncStudentToFirestore(updatedStu, previousPassword);
      pushServerSync({ type: 'student', student: updatedStu });
    }
    this.addAuditLog({
      action: 'STUDENT_PROFILE_UPDATED',
      actor: this.getActiveAdminSession().email,
      table: 'students',
      recordId: studentId,
      details: `Updated personal/guardian details for student ${studentId}.`,
      status: 'SUCCESS',
    });
  },

  // Portal Authentication (Student ID + Password)
  authenticateStudent(studentId: string, password: string): { ok: boolean; student?: StoredStudent; error?: string } {
    const cleanId = studentId.trim().toUpperCase();
    const stu = this.getStudents().find((s) => s.studentId.toUpperCase() === cleanId);
    if (!stu) {
      return { ok: false, error: `No student found with ID '${cleanId}'.` };
    }
    if (!stu.portalPassword || stu.portalPassword !== password) {
      return { ok: false, error: 'Incorrect password for this Student ID.' };
    }
    if (typeof window !== 'undefined') {
      localStorage.setItem('mcs_portal_student_id', stu.studentId);
      window.dispatchEvent(new Event('mcs_portal_session_change'));
    }
    return { ok: true, student: stu };
  },
  getActivePortalStudent(): StoredStudent | null {
    const list = this.getStudents();
    if (typeof window === 'undefined') return null;
    const savedId = localStorage.getItem('mcs_portal_student_id');
    if (!savedId) return null;
    return list.find((s) => s.studentId === savedId) || null;
  },

  // Admin / Teacher Active Session Context
  getActiveAdminSession(): { role: string; email: string } {
    if (typeof window === 'undefined') {
      return { role: 'superadmin', email: 'superadmin@publicschool.example.org' };
    }
    const role = localStorage.getItem('mcs_dev_role') || 'superadmin';
    const email = localStorage.getItem('mcs_admin_email') || 'superadmin@publicschool.example.org';
    return { role, email };
  },
  setActiveAdminSession(role: string, email: string): void {
    if (typeof window === 'undefined') return;
    localStorage.setItem('mcs_dev_role', role);
    localStorage.setItem('mcs_admin_email', email.trim().toLowerCase());
    window.dispatchEvent(new Event('mcs_admin_session_change'));
  },

  // Class Folders (Create, Rename, Delete, Role-Scoped Visibility)
  getClasses(): StoredClassSection[] {
    return getLocal<StoredClassSection[]>('mcs_classes', DEFAULT_CLASSES);
  },
  getClassesForUser(role: string, email: string): StoredClassSection[] {
    const all = this.getClasses();
    if (role === 'teacher') {
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanEmail) return [];
      return all.filter(
        (c) => (c.classTeacherEmail || '').trim().toLowerCase() === cleanEmail
      );
    }
    return all;
  },
  addClass(cls: StoredClassSection): void {
    const normalized: StoredClassSection = {
      ...cls,
      classTeacherEmail: (cls.classTeacherEmail || '').trim().toLowerCase(),
    };
    const current = this.getClasses();
    const exists = current.some((c) => c.id === normalized.id);
    if (exists) {
      setLocal(
        'mcs_classes',
        current.map((c) => (c.id === normalized.id ? { ...c, ...normalized } : c))
      );
    } else {
      setLocal('mcs_classes', [...current, normalized]);
    }
    void syncClassToFirestore(normalized);
    pushServerSync({ type: 'class', classData: normalized });
    this.addAuditLog({
      action: 'CLASS_FOLDER_CREATED',
      actor: this.getActiveAdminSession().email,
      table: 'classes',
      recordId: normalized.id,
      details: `Created class folder ${normalized.className}-${normalized.sectionName} (Room: ${normalized.room}, Teacher: ${normalized.classTeacher} <${normalized.classTeacherEmail || 'unassigned'}>).`,
      status: 'SUCCESS',
    });
  },
  hydrateClasses(remoteClasses: StoredClassSection[]): void {
    if (!remoteClasses || remoteClasses.length === 0) return;
    const current = this.getClasses();
    const byId = new Map<string, StoredClassSection>();
    current.forEach((c) => byId.set(c.id, c));
    remoteClasses.forEach((rc) => {
      byId.set(rc.id, {
        ...rc,
        classTeacherEmail: (rc.classTeacherEmail || '').trim().toLowerCase(),
      });
    });
    setLocal('mcs_classes', Array.from(byId.values()));
  },
  renameClass(
    id: string,
    newClassName: string,
    newSectionName: string,
    classTeacher?: string,
    room?: string,
    classTeacherEmail?: string
  ): void {
    const cleanName = newClassName.trim();
    const cleanSec = newSectionName.trim().toUpperCase();
    const updatedClasses = this.getClasses().map((c) =>
      c.id === id
        ? {
            ...c,
            className: cleanName,
            sectionName: cleanSec,
            classTeacher: classTeacher !== undefined ? classTeacher : c.classTeacher,
            classTeacherEmail: classTeacherEmail !== undefined ? classTeacherEmail.trim().toLowerCase() : c.classTeacherEmail,
            room: room !== undefined ? room : c.room,
          }
        : c
    );
    setLocal('mcs_classes', updatedClasses);
    const updatedTarget = updatedClasses.find((c) => c.id === id);
    if (updatedTarget) {
      void syncClassToFirestore(updatedTarget);
      pushServerSync({ type: 'class', classData: updatedTarget });
    }

    // Cascade updated className/sectionName to enrolled students & timetable slots
    const updatedStudents = this.getStudents().map((s) =>
      s.classId === id ? { ...s, className: cleanName, sectionName: cleanSec } : s
    );
    setLocal('mcs_students', updatedStudents);

    const updatedTimetable = this.getTimetable().map((t) =>
      t.classId === id ? { ...t, className: `${cleanName}-${cleanSec}` } : t
    );
    setLocal('mcs_timetable', updatedTimetable);

    this.addAuditLog({
      action: 'CLASS_FOLDER_RENAMED',
      actor: 'admin@publicschool.example.org',
      table: 'classes',
      recordId: id,
      details: `Renamed class folder '${id}' to '${cleanName}-${cleanSec}'.`,
      status: 'SUCCESS',
    });
  },
  deleteClass(id: string): void {
    const target = this.getClasses().find((c) => c.id === id);
    setLocal(
      'mcs_classes',
      this.getClasses().filter((c) => c.id !== id)
    );
    void deleteClassFromFirestore(id);
    pushServerSync({ type: 'deleteClass', classId: id });
    setLocal(
      'mcs_timetable',
      this.getTimetable().filter((t) => t.classId !== id)
    );
    this.addAuditLog({
      action: 'CLASS_FOLDER_DELETED',
      actor: 'admin@publicschool.example.org',
      table: 'classes',
      recordId: id,
      details: `Deleted class folder '${target ? `${target.className}-${target.sectionName}` : id}'.`,
      status: 'WARNING',
    });
  },

  // Timetable
  getTimetable(): StoredTimetableEntry[] {
    return getLocal<StoredTimetableEntry[]>('mcs_timetable', DEFAULT_TIMETABLE);
  },
  addTimetableEntry(entry: StoredTimetableEntry): { ok: boolean; conflict?: string } {
    const current = this.getTimetable();
    const teacherConflict = current.find(
      (e) => e.weekday === entry.weekday && e.period === entry.period && e.teacher === entry.teacher
    );
    if (teacherConflict) {
      return {
        ok: false,
        conflict: `Teacher conflict: ${entry.teacher} is already assigned to ${teacherConflict.className} on ${entry.weekday} Period ${entry.period}.`,
      };
    }
    const roomConflict = current.find(
      (e) => e.weekday === entry.weekday && e.period === entry.period && e.room === entry.room
    );
    if (roomConflict) {
      return {
        ok: false,
        conflict: `Room conflict: ${entry.room} is occupied by ${roomConflict.className} on ${entry.weekday} Period ${entry.period}.`,
      };
    }
    setLocal('mcs_timetable', [...current, entry]);
    return { ok: true };
  },
  deleteTimetableEntry(id: string): void {
    setLocal(
      'mcs_timetable',
      this.getTimetable().filter((e) => e.id !== id)
    );
  },

  // Counseling Notes (Confidential)
  getCounselingNotes(): StoredCounselingNote[] {
    return getLocal<StoredCounselingNote[]>('mcs_counseling_notes', DEFAULT_COUNSELING_NOTES);
  },
  addCounselingNote(note: StoredCounselingNote): void {
    const list = this.getCounselingNotes();
    setLocal('mcs_counseling_notes', [note, ...list]);
    this.addAuditLog({
      action: 'COUNSELING_NOTE_ADDED',
      actor: note.counselorName,
      table: 'counseling_notes',
      recordId: note.id,
      details: `Confidential note logged for student ${note.studentId}.`,
      status: 'SUCCESS',
    });
  },

  // Communications / Announcements
  getAnnouncements(): StoredAnnouncement[] {
    return getLocal<StoredAnnouncement[]>('mcs_announcements', DEFAULT_ANNOUNCEMENTS);
  },
  addAnnouncement(ann: StoredAnnouncement): void {
    const list = this.getAnnouncements();
    setLocal('mcs_announcements', [ann, ...list]);
    this.addAuditLog({
      action: 'ANNOUNCEMENT_DISPATCHED',
      actor: ann.sentBy,
      table: 'messages',
      recordId: ann.id,
      details: `Broadcast "${ann.title}" to ${ann.targetAudience} (${ann.channels.join(', ')}).`,
      status: 'SUCCESS',
    });
  },

  // Staff Directory
  getStaff(): StoredStaffMember[] {
    return getLocal<StoredStaffMember[]>('mcs_staff', DEFAULT_STAFF);
  },
  addStaffMember(staff: StoredStaffMember): void {
    const list = this.getStaff();
    setLocal('mcs_staff', [...list, staff]);
  },
  updateStaffRole(id: string, role: StoredStaffMember['role']): void {
    const updated = this.getStaff().map((s) => (s.id === id ? { ...s, role } : s));
    setLocal('mcs_staff', updated);
    this.addAuditLog({
      action: 'SET_USER_ROLE',
      actor: 'superadmin@publicschool.example.org',
      table: 'users',
      recordId: id,
      details: `Updated staff role claim to "${role}".`,
      status: 'SUCCESS',
    });
  },

  // Consolidated Audit Logs (/audit_logs)
  getAuditLogs(): StoredAuditEntry[] {
    return getLocal<StoredAuditEntry[]>('mcs_audit_logs', DEFAULT_AUDIT_LOGS);
  },
  addAuditLog(entry: Omit<StoredAuditEntry, 'id' | 'timestamp' | 'ipAddress'> & Partial<Pick<StoredAuditEntry, 'id' | 'timestamp' | 'ipAddress'>>): void {
    const logs = this.getAuditLogs();
    const record: StoredAuditEntry = {
      id: entry.id || `AUD-${Math.floor(9023 + Math.random() * 900)}`,
      timestamp: entry.timestamp || nowFormatted(),
      ipAddress: entry.ipAddress || '127.0.0.1',
      ...entry,
    };
    setLocal('mcs_audit_logs', [record, ...logs]);
  },

  // Daily Attendance Register (Teacher -> Class Folder -> Student Portal)
  getAttendance(): StoredAttendanceRecord[] {
    return getLocal<StoredAttendanceRecord[]>('mcs_attendance', []);
  },
  getAttendanceForClassDate(classId: string, date: string): StoredAttendanceRecord[] {
    return this.getAttendance().filter((a) => a.classId === classId && a.date === date);
  },
  getStudentAttendanceRecords(studentId: string): StoredAttendanceRecord[] {
    return this.getAttendance()
      .filter((a) => a.studentId === studentId)
      .sort((a, b) => b.date.localeCompare(a.date));
  },
  saveClassAttendance(
    classId: string,
    date: string,
    entries: { studentId: string; status: 'Present' | 'Absent' | 'Holiday' }[],
    markedBy: string
  ): void {
    const others = this.getAttendance().filter(
      (a) => !(a.classId === classId && a.date === date)
    );
    const nextRecords: StoredAttendanceRecord[] = entries.map((e) => ({
      id: `ATT-${classId}-${date}-${e.studentId}`,
      classId,
      studentId: e.studentId,
      date,
      status: e.status,
      markedBy,
    }));
    const allRecords = [...nextRecords, ...others];
    setLocal('mcs_attendance', allRecords);
    void syncAttendanceToFirestore({ classId, date, entries, markedBy });
    pushServerSync({ type: 'attendance', rawRecord: { classId, date, entries, markedBy } });

    // Recalculate attendanceRate per affected student (working days = Present or Absent)
    const entryMap = new Map(entries.map((e) => [e.studentId, e.status]));
    const updatedStudents = this.getStudents().map((stu) => {
      if (!entryMap.has(stu.studentId)) return stu;
      const stuLogs = allRecords.filter(
        (r) => r.studentId === stu.studentId && (r.status === 'Present' || r.status === 'Absent')
      );
      if (stuLogs.length === 0) return stu;
      const presentCount = stuLogs.filter((r) => r.status === 'Present').length;
      const rate = Number(((presentCount / stuLogs.length) * 100).toFixed(1));
      return { ...stu, attendanceRate: rate };
    });
    setLocal('mcs_students', updatedStudents);

    this.addAuditLog({
      action: 'CLASS_ATTENDANCE_SAVED',
      actor: markedBy,
      table: 'attendance',
      recordId: `${classId}:${date}`,
      details: `Marked attendance for ${entries.length} students in ${classId} on ${date}.`,
      status: 'SUCCESS',
    });
  },

  // Class Admit Cards (Public / Private)
  getAdmitCards(): StoredAdmitCard[] {
    return getLocal<StoredAdmitCard[]>('mcs_admit_cards', DEFAULT_ADMIT_CARDS);
  },
  getAdmitCardsForClass(classId: string): StoredAdmitCard[] {
    return this.getAdmitCards().filter((c) => c.classId === classId);
  },
  getPublishedAdmitCardsForStudent(student: StoredStudent): StoredAdmitCard[] {
    return this.getAdmitCards().filter(
      (c) =>
        c.published &&
        (c.classId === student.classId ||
          (c.className.toLowerCase() === student.className.toLowerCase() &&
            c.sectionName.toLowerCase() === student.sectionName.toLowerCase()))
    );
  },
  upsertAdmitCard(card: StoredAdmitCard): void {
    const current = this.getAdmitCards();
    const exists = current.some((c) => c.id === card.id);
    const updated = exists
      ? current.map((c) => (c.id === card.id ? card : c))
      : [card, ...current];
    setLocal('mcs_admit_cards', updated);
    void syncAdmitCardToFirestore(card);
    pushServerSync({
      type: 'admitCards',
      classId: card.classId,
      notifyAdmitCard: card.published ? card : undefined,
      items: updated.filter((c) => c.classId === card.classId),
    });
    this.addAuditLog({
      action: 'ADMIT_CARD_SAVED',
      actor: card.updatedBy,
      table: 'admit_cards',
      recordId: card.id,
      details: `${card.published ? 'Published (Public)' : 'Saved as Private'} admit card "${card.examTitle}" for ${card.className}-${card.sectionName}.`,
      status: 'SUCCESS',
    });
  },
  toggleAdmitCardPublish(id: string, published: boolean): void {
    const updated = this.getAdmitCards().map((c) =>
      c.id === id ? { ...c, published, updatedAt: new Date().toISOString() } : c
    );
    setLocal('mcs_admit_cards', updated);
    const updatedCard = updated.find((c) => c.id === id);
    if (updatedCard) {
      void syncAdmitCardToFirestore(updatedCard);
      pushServerSync({
        type: 'admitCards',
        classId: updatedCard.classId,
        notifyAdmitCard: published ? updatedCard : undefined,
        items: updated.filter((c) => c.classId === updatedCard.classId),
      });
    }
    this.addAuditLog({
      action: published ? 'ADMIT_CARD_PUBLISHED' : 'ADMIT_CARD_UNPUBLISHED',
      actor: this.getActiveAdminSession().email,
      table: 'admit_cards',
      recordId: id,
      details: `Set admit card ${id} visibility to ${published ? 'Public' : 'Private'}.`,
      status: 'SUCCESS',
    });
  },
  deleteAdmitCard(id: string): void {
    const target = this.getAdmitCards().find((c) => c.id === id);
    setLocal(
      'mcs_admit_cards',
      this.getAdmitCards().filter((c) => c.id !== id)
    );
    void deleteAdmitCardFromFirestore(id);
    pushServerSync({ type: 'deleteAdmitCard', cardId: id, classId: target?.classId });
  },

  // Student Results / Report Cards (Public / Private)
  getResults(): StoredStudentResult[] {
    return getLocal<StoredStudentResult[]>('mcs_results', DEFAULT_RESULTS);
  },
  hydrateResults(remote: StoredStudentResult[]): void {
    if (!remote || remote.length === 0) return;
    setLocal('mcs_results', mergeByTimestamp(this.getResults(), remote));
  },
  hydrateAdmitCards(remote: StoredAdmitCard[]): void {
    if (!remote || remote.length === 0) return;
    setLocal('mcs_admit_cards', mergeByTimestamp(this.getAdmitCards(), remote));
  },
  getResultsForClass(classId: string): StoredStudentResult[] {
    return this.getResults().filter((r) => r.classId === classId);
  },
  getPublishedResultsForStudent(studentId: string): StoredStudentResult[] {
    const cleanId = studentId.trim().toUpperCase();
    return this.getResults().filter((r) => r.studentId.trim().toUpperCase() === cleanId && r.published);
  },
  upsertResult(result: StoredStudentResult): void {
    const current = this.getResults();
    const exists = current.some((r) => r.id === result.id);
    const saved = { ...result, updatedAt: new Date().toISOString() };
    const updated = exists
      ? current.map((r) => (r.id === saved.id ? saved : r))
      : [saved, ...current];
    setLocal('mcs_results', updated);
    void syncResultToFirestore(saved);
    pushServerSync({
      type: 'results',
      studentId: saved.studentId,
      notifyStudentResult: saved.published ? saved : undefined,
      items: updated.filter((r) => r.studentId === saved.studentId),
    });
    this.addAuditLog({
      action: 'STUDENT_RESULT_SAVED',
      actor: saved.updatedBy,
      table: 'results',
      recordId: saved.id,
      details: `Saved ${saved.termTitle} result for ${saved.studentId} (${saved.percentage}, ${saved.published ? 'Public' : 'Private'}).`,
      status: 'SUCCESS',
    });
  },
  toggleResultPublish(id: string, published: boolean): void {
    const updated = this.getResults().map((r) =>
      r.id === id ? { ...r, published, updatedAt: new Date().toISOString() } : r
    );
    setLocal('mcs_results', updated);
    const updatedRes = updated.find((r) => r.id === id);
    if (updatedRes) {
      void syncResultToFirestore(updatedRes);
      pushServerSync({
        type: 'results',
        studentId: updatedRes.studentId,
        notifyStudentResult: published ? updatedRes : undefined,
        items: updated.filter((r) => r.studentId === updatedRes.studentId),
      });
    }
  },
  toggleClassResultsPublish(classId: string, published: boolean, termTitle?: string): void {
    const updated = this.getResults().map((r) => {
      if (r.classId !== classId) return r;
      if (termTitle && r.termTitle !== termTitle) return r;
      return { ...r, published, updatedAt: new Date().toISOString() };
    });
    setLocal('mcs_results', updated);
    const affected = updated.filter(
      (r) => r.classId === classId && (!termTitle || r.termTitle === termTitle)
    );
    const affectedStudents = new Set<string>();
    affected.forEach((r) => {
      void syncResultToFirestore(r);
      affectedStudents.add(r.studentId);
    });
    affectedStudents.forEach((sid) => {
      pushServerSync({
        type: 'results',
        studentId: sid,
        items: updated.filter((r) => r.studentId === sid),
      });
    });
    if (published && affected.length > 0) {
      const cls = this.getClasses().find((c) => c.id === classId);
      const clsLabel = cls ? `${cls.className}-${cls.sectionName}` : '';
      pushServerSync({
        type: 'notifyClassResult',
        classId,
        className: clsLabel,
        termTitle: termTitle || affected[0]?.termTitle || 'Exam Results',
      });
    }
    this.addAuditLog({
      action: published ? 'CLASS_RESULTS_PUBLISHED' : 'CLASS_RESULTS_UNPUBLISHED',
      actor: this.getActiveAdminSession().email,
      table: 'results',
      recordId: classId,
      details: `Set ${termTitle || 'all'} results in class ${classId} to ${published ? 'Public' : 'Private'}.`,
      status: 'SUCCESS',
    });
  },
  deleteResult(id: string): void {
    const target = this.getResults().find((r) => r.id === id);
    setLocal(
      'mcs_results',
      this.getResults().filter((r) => r.id !== id)
    );
    void deleteResultFromFirestore(id);
    pushServerSync({ type: 'deleteResult', resultId: id, studentId: target?.studentId });
  },

  // CMS Gallery & Toppers (Image URL + Upload Support)
  getGallery(): StoredGalleryItem[] {
    return getLocal<StoredGalleryItem[]>('mcs_gallery', DEFAULT_GALLERY);
  },
  hydrateGallery(remote: StoredGalleryItem[]): void {
    if (!Array.isArray(remote)) return;
    setLocal('mcs_gallery', remote);
  },
  addGalleryItem(item: StoredGalleryItem): void {
    const saved = { ...item, createdAt: item.createdAt || new Date().toISOString() };
    const list = this.getGallery().filter((g) => g.id !== saved.id);
    setLocal('mcs_gallery', [saved, ...list]);
    void pushCmsFeed({ action: 'add_gallery', item: saved });
  },
  async addGalleryItemRemote(
    item: StoredGalleryItem
  ): Promise<{ ok: boolean; error?: string }> {
    const saved = { ...item, createdAt: item.createdAt || new Date().toISOString() };
    const list = this.getGallery().filter((g) => g.id !== saved.id);
    setLocal('mcs_gallery', [saved, ...list]);
    return pushCmsFeed({ action: 'add_gallery', item: saved });
  },
  deleteGalleryItem(id: string): void {
    setLocal(
      'mcs_gallery',
      this.getGallery().filter((g) => g.id !== id)
    );
    void pushCmsFeed({ action: 'delete_gallery', id });
  },
  async sendCustomPushRemote(opts: {
    title: string;
    message: string;
    link?: string;
    imageUrl?: string;
  }): Promise<{ ok: boolean; error?: string }> {
    return pushCmsFeed({
      action: 'send_custom_push',
      title: opts.title,
      message: opts.message,
      link: opts.link,
      imageUrl: opts.imageUrl,
    });
  },

  getToppers(): StoredTopper[] {
    return getLocal<StoredTopper[]>('mcs_toppers', DEFAULT_TOPPERS);
  },
  addTopper(topper: StoredTopper): void {
    const list = this.getToppers();
    setLocal('mcs_toppers', [topper, ...list]);
  },
  deleteTopper(id: string): void {
    setLocal(
      'mcs_toppers',
      this.getToppers().filter((t) => t.id !== id)
    );
  },

  // Homepage Academic Links & Downloads (SuperAdmin Editable)
  getAcademicLinks(): StoredQuickLink[] {
    return getLocal<StoredQuickLink[]>('mcs_academic_links', DEFAULT_ACADEMIC_LINKS);
  },
  saveAcademicLinks(links: StoredQuickLink[]): void {
    setLocal('mcs_academic_links', links);
    void syncCmsLinksToFirestore(links, this.getDownloads());
  },
  getDownloads(): StoredQuickLink[] {
    return getLocal<StoredQuickLink[]>('mcs_downloads', DEFAULT_DOWNLOADS);
  },
  saveDownloads(links: StoredQuickLink[]): void {
    setLocal('mcs_downloads', links);
    void syncCmsLinksToFirestore(this.getAcademicLinks(), links);
  },

  // Public /fees Fee Schedule Page Content (SuperAdmin Editable)
  getFeesContent(): StoredFeesPageContent {
    const saved = getLocal<StoredFeesPageContent>('mcs_fees_content', DEFAULT_FEES_CONTENT);
    return {
      ...DEFAULT_FEES_CONTENT,
      ...saved,
      rows: Array.isArray(saved.rows) ? saved.rows : DEFAULT_FEES_CONTENT.rows,
    };
  },
  saveFeesContent(content: StoredFeesPageContent): void {
    setLocal('mcs_fees_content', content);
    void syncFeesContentToFirestore(content);
    this.addAuditLog({
      action: 'FEES_PAGE_UPDATED',
      actor: this.getActiveAdminSession().email,
      table: 'cms_public',
      recordId: 'fees_content',
      details: `Updated public /fees schedule (${content.rows.length} grade rows).`,
      status: 'SUCCESS',
    });
  },

  // Institutional System Settings (SuperAdmin Editable)
  getSystemSettings(): StoredSystemSettings {
    return getLocal<StoredSystemSettings>('mcs_system_settings', DEFAULT_SYSTEM_SETTINGS);
  },
  saveSystemSettings(settings: StoredSystemSettings): void {
    setLocal('mcs_system_settings', settings);
    void syncSystemSettingsToFirestore(settings);
    this.addAuditLog({
      action: 'SYSTEM_SETTINGS_UPDATED',
      actor: this.getActiveAdminSession().email,
      table: 'cms_public',
      recordId: 'system_settings',
      details: `Updated institutional settings (Session: ${settings.activeSession}, Admissions Open: ${settings.admissionsOpen}, Helpline: ${settings.officialPhone}).`,
      status: 'SUCCESS',
    });
  },

  // Editable /about & /curriculum CMS Content
  getAboutContent(): StoredAboutContent {
    const saved = getLocal<StoredAboutContent>('mcs_about_content', DEFAULT_ABOUT_CONTENT);
    return {
      ...DEFAULT_ABOUT_CONTENT,
      ...saved,
      teachers: Array.isArray(saved.teachers) ? saved.teachers : [],
    };
  },
  saveAboutContent(content: StoredAboutContent): void {
    setLocal('mcs_about_content', content);
    this.addAuditLog({
      action: 'ABOUT_PAGE_UPDATED',
      actor: this.getActiveAdminSession().email,
      table: 'cms_pages',
      recordId: 'about',
      details: 'Updated About Us content, leadership messages, and facilities.',
      status: 'SUCCESS',
    });
  },
  resetAboutContent(): void {
    setLocal('mcs_about_content', DEFAULT_ABOUT_CONTENT);
  },

  getCurriculumContent(): StoredCurriculumContent {
    return getLocal<StoredCurriculumContent>('mcs_curriculum_content', DEFAULT_CURRICULUM_CONTENT);
  },
  saveCurriculumContent(content: StoredCurriculumContent): void {
    setLocal('mcs_curriculum_content', content);
    this.addAuditLog({
      action: 'CURRICULUM_PAGE_UPDATED',
      actor: this.getActiveAdminSession().email,
      table: 'cms_pages',
      recordId: 'curriculum',
      details: 'Updated Curriculum stages and subject lists.',
      status: 'SUCCESS',
    });
  },
  resetCurriculumContent(): void {
    setLocal('mcs_curriculum_content', DEFAULT_CURRICULUM_CONTENT);
  },

  // Maker-Checker SuperAdmin Approval Queue
  getApprovalRequests(): StoredApprovalRequest[] {
    const raw = getLocal<StoredApprovalRequest[]>('mcs_approvals', []);
    const now = Date.now();
    let changed = false;
    const normalized = raw.map((req) => {
      if (req.status === 'Pending' && req.expiresAt && new Date(req.expiresAt).getTime() < now) {
        changed = true;
        return { ...req, status: 'Expired' as const };
      }
      return req;
    });
    if (changed) {
      setLocal('mcs_approvals', normalized);
    }
    return normalized;
  },
  hydrateApprovals(remote: StoredApprovalRequest[]): void {
    if (!remote || remote.length === 0) return;
    const current = this.getApprovalRequests();
    const byId = new Map<string, StoredApprovalRequest>();
    current.forEach((r) => byId.set(r.id, r));
    remote.forEach((r) => byId.set(r.id, r));
    const merged = Array.from(byId.values()).sort(
      (a, b) => new Date(b.requestedAt).getTime() - new Date(a.requestedAt).getTime()
    );
    setLocal('mcs_approvals', merged);
  },
  submitApprovalRequest(
    input: Omit<StoredApprovalRequest, 'id' | 'requestedAt' | 'expiresAt' | 'status'>
  ): StoredApprovalRequest {
    const now = new Date();
    const expires = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    const req: StoredApprovalRequest = {
      ...input,
      id: `APR-${Date.now().toString().slice(-7)}-${Math.floor(100 + Math.random() * 900)}`,
      requestedAt: now.toISOString(),
      expiresAt: expires.toISOString(),
      status: 'Pending',
    };
    const current = this.getApprovalRequests();
    setLocal('mcs_approvals', [req, ...current]);
    void syncApprovalToFirestore(req);
    this.addAuditLog({
      action: 'APPROVAL_REQUEST_SUBMITTED',
      actor: input.requestedBy,
      table: 'pending_approvals',
      recordId: req.id,
      details: `[${req.actionType}] ${req.title} — ${req.beforeSummary} -> ${req.afterSummary} (Reason: ${req.reason})`,
      status: 'WARNING',
    });
    return req;
  },
  approveRequest(id: string, reviewerEmail: string): { ok: boolean; error?: string } {
    const current = this.getApprovalRequests();
    const req = current.find((r) => r.id === id);
    if (!req) return { ok: false, error: 'Approval request not found.' };
    if (req.status !== 'Pending') {
      return { ok: false, error: `Request is already ${req.status}.` };
    }

    const p = req.payload || {};
    switch (req.actionType) {
      case 'FEE_NEW_HIGH_VALUE':
        if (p.invoice) this.addInvoice(p.invoice);
        break;
      case 'FEE_PAYMENT_HIGH_VALUE':
      case 'FEE_INVOICE_EDIT':
      case 'FEE_PAID_ROLLBACK':
        if (p.invoiceId && p.updates) this.updateInvoice(p.invoiceId, p.updates);
        break;
      case 'FEE_INVOICE_DELETE':
        if (p.invoiceId) this.deleteInvoice(p.invoiceId);
        break;
      case 'RESULT_PUBLISHED_EDIT':
      case 'RESULT_STATUS_OVERRIDE':
        if (p.result) this.upsertResult(p.result);
        break;
      case 'RESULT_BULK_PUBLISH':
        if (p.result) {
          this.upsertResult(p.result);
        } else if (p.classId && p.termTitle) {
          this.toggleClassResultsPublish(p.classId, true, p.termTitle);
        }
        break;
      case 'ADMIT_CARD_PUBLISH':
        if (p.admitCard) {
          this.upsertAdmitCard({ ...p.admitCard, published: true });
        } else if (p.cardId) {
          this.toggleAdmitCardPublish(p.cardId, true);
        }
        break;
      case 'STUDENT_CRITICAL_EDIT':
      case 'STUDENT_PASSWORD_RESET':
        if (p.studentId && p.updates) this.updateStudent(p.studentId, p.updates);
        break;
      case 'STUDENT_DELETE':
        if (p.studentId) {
          const filtered = this.getStudents().filter((s) => s.studentId !== p.studentId);
          setLocal('mcs_students', filtered);
        }
        break;
      case 'STUDENT_BULK_IMPORT':
        if (Array.isArray(p.students) && p.students.length > 0) {
          this.upsertStudents(p.students);
        }
        if (Array.isArray(p.invoices) && p.invoices.length > 0) {
          p.invoices.forEach((inv: StoredFeeInvoice) => this.addInvoice(inv));
        }
        break;
      case 'ATTENDANCE_BACKDATED_EDIT':
        if (p.classId && p.date && Array.isArray(p.entries)) {
          this.saveClassAttendance(p.classId, p.date, p.entries, req.requestedBy);
        }
        break;
    }

    const updatedReq: StoredApprovalRequest = {
      ...req,
      status: 'Approved',
      reviewedBy: reviewerEmail,
      reviewedAt: new Date().toISOString(),
    };
    setLocal(
      'mcs_approvals',
      current.map((r) => (r.id === id ? updatedReq : r))
    );
    void syncApprovalToFirestore(updatedReq);
    this.addAuditLog({
      action: 'APPROVAL_REQUEST_APPROVED',
      actor: reviewerEmail,
      table: 'pending_approvals',
      recordId: id,
      details: `Approved & applied [${req.actionType}] requested by ${req.requestedBy}: ${req.title}.`,
      status: 'SUCCESS',
    });
    return { ok: true };
  },
  rejectRequest(id: string, reviewerEmail: string, reviewNote = 'Rejected by SuperAdmin'): void {
    const current = this.getApprovalRequests();
    const req = current.find((r) => r.id === id);
    if (!req || req.status !== 'Pending') return;
    const updatedReq: StoredApprovalRequest = {
      ...req,
      status: 'Rejected',
      reviewedBy: reviewerEmail,
      reviewedAt: new Date().toISOString(),
      reviewNote,
    };
    setLocal(
      'mcs_approvals',
      current.map((r) => (r.id === id ? updatedReq : r))
    );
    void syncApprovalToFirestore(updatedReq);
    this.addAuditLog({
      action: 'APPROVAL_REQUEST_REJECTED',
      actor: reviewerEmail,
      table: 'pending_approvals',
      recordId: id,
      details: `Rejected [${req.actionType}] requested by ${req.requestedBy}. Note: ${reviewNote}`,
      status: 'WARNING',
    });
  },

  exportFullBackup(): {
    version: number;
    school: string;
    exportedAt: string;
    exportedBy: string;
    data: Record<string, unknown>;
  } {
    const keys = [
      'mcs_applications',
      'mcs_news',
      'mcs_circulars',
      'mcs_invoices',
      'mcs_students',
      'mcs_classes',
      'mcs_admit_cards',
      'mcs_results',
      'mcs_timetable',
      'mcs_attendance',
      'mcs_counseling_notes',
      'mcs_announcements',
      'mcs_staff',
      'mcs_audit_logs',
      'mcs_toppers',
      'mcs_gallery',
      'mcs_about_content',
      'mcs_curriculum_content',
      'mcs_academic_links',
      'mcs_downloads',
      'mcs_approvals',
    ];
    const data: Record<string, unknown> = {};
    if (typeof window !== 'undefined') {
      for (const k of keys) {
        const raw = localStorage.getItem(k);
        if (raw !== null) {
          try {
            data[k] = JSON.parse(raw);
          } catch {
            data[k] = raw;
          }
        }
      }
    }
    const actor = this.getActiveAdminSession().email;
    this.addAuditLog({
      action: 'FULL_BACKUP_EXPORTED',
      actor,
      table: 'system_backup',
      recordId: new Date().toISOString().split('T')[0],
      details: `Exported full school backup (${Object.keys(data).length} collections).`,
      status: 'SUCCESS',
    });
    return {
      version: 1,
      school: 'Public School',
      exportedAt: new Date().toISOString(),
      exportedBy: actor,
      data,
    };
  },

  restoreFromBackup(jsonText: string): { ok: boolean; restoredKeys?: number; error?: string } {
    if (typeof window === 'undefined') return { ok: false, error: 'Not in browser' };
    try {
      const parsed = JSON.parse(jsonText);
      if (!parsed || typeof parsed !== 'object' || parsed.version !== 1 || !parsed.data) {
        return { ok: false, error: 'Invalid backup file format. Please select a valid Public School .json backup.' };
      }
      const allowedKeys = new Set([
        'mcs_applications',
        'mcs_news',
        'mcs_circulars',
        'mcs_invoices',
        'mcs_students',
        'mcs_classes',
        'mcs_admit_cards',
        'mcs_results',
        'mcs_timetable',
        'mcs_attendance',
        'mcs_counseling_notes',
        'mcs_announcements',
        'mcs_staff',
        'mcs_audit_logs',
        'mcs_toppers',
        'mcs_gallery',
        'mcs_about_content',
        'mcs_curriculum_content',
        'mcs_academic_links',
        'mcs_downloads',
        'mcs_approvals',
      ]);
      let count = 0;
      for (const [k, v] of Object.entries(parsed.data as Record<string, unknown>)) {
        if (!allowedKeys.has(k)) continue;
        localStorage.setItem(k, JSON.stringify(v));
        window.dispatchEvent(new Event(`mcs_store_${k}`));
        count++;
      }
      // Re-sync classes & students to live Firestore
      this.getClasses().forEach((c) => void syncClassToFirestore(c));
      this.getStudents().forEach((s) => void syncStudentToFirestore(s));
      this.addAuditLog({
        action: 'FULL_BACKUP_RESTORED',
        actor: this.getActiveAdminSession().email,
        table: 'system_backup',
        recordId: parsed.exportedAt || 'restore',
        details: `Restored ${count} school data collections from backup (exported ${parsed.exportedAt || 'unknown'}).`,
        status: 'WARNING',
      });
      return { ok: true, restoredKeys: count };
    } catch {
      return { ok: false, error: 'Could not parse JSON backup file.' };
    }
  },

  replaceStudentPortalData(
    studentId: string,
    data: {
      student?: StoredStudent | null;
      invoices?: StoredFeeInvoice[];
      results?: StoredStudentResult[];
      admitCards?: StoredAdmitCard[];
      attendance?: StoredAttendanceRecord[];
    },
    fallbackClassId?: string
  ): void {
    const cleanId = studentId.trim().toUpperCase();
    if (data.student) {
      const existing = this.getStudents().find((s) => s.studentId.toUpperCase() === cleanId);
      const mergedStudent: StoredStudent = {
        ...data.student,
        portalPassword:
          data.student.portalPassword && data.student.portalPassword.trim() !== ''
            ? data.student.portalPassword
            : existing?.portalPassword || '',
      };
      const students = this.getStudents().filter((s) => s.studentId.toUpperCase() !== cleanId);
      setLocal('mcs_students', [mergedStudent, ...students]);
    }
    if (Array.isArray(data.invoices)) {
      const others = this.getInvoices().filter((i) => i.studentId.toUpperCase() !== cleanId);
      setLocal('mcs_invoices', [...data.invoices, ...others]);
    }
    if (Array.isArray(data.results)) {
      const others = this.getResults().filter((r) => r.studentId.toUpperCase() !== cleanId);
      setLocal('mcs_results', [...data.results, ...others]);
    }
    const targetClassId = data.student?.classId || fallbackClassId;
    if (Array.isArray(data.admitCards) && targetClassId) {
      const others = this.getAdmitCards().filter((c) => c.classId !== targetClassId);
      setLocal('mcs_admit_cards', [...data.admitCards, ...others]);
    }
    if (Array.isArray(data.attendance)) {
      const others = this.getAttendance().filter((a) => a.studentId.toUpperCase() !== cleanId);
      setLocal('mcs_attendance', [...data.attendance, ...others]);
    }
  },

  clearAllOperationalData(): void {
    if (typeof window === 'undefined') return;
    const keys = [
      'mcs_applications',
      'mcs_news',
      'mcs_circulars',
      'mcs_invoices',
      'mcs_students',
      'mcs_classes',
      'mcs_admit_cards',
      'mcs_results',
      'mcs_timetable',
      'mcs_attendance',
      'mcs_counseling_notes',
      'mcs_announcements',
      'mcs_staff',
      'mcs_audit_logs',
      'mcs_toppers',
      'mcs_gallery',
      'mcs_approvals',
    ];
    for (const k of keys) {
      localStorage.removeItem(k);
      window.dispatchEvent(new Event(`mcs_store_${k}`));
    }
    localStorage.setItem('mcs_store_clean_v1', '1');
  },

  applyRoleScopedWorkspace(
    role: string,
    email: string,
    data?: {
      classes?: StoredClassSection[] | null;
      students?: StoredStudent[] | null;
      invoices?: StoredFeeInvoice[] | null;
      results?: StoredStudentResult[] | null;
      admitCards?: StoredAdmitCard[] | null;
      attendance?: any[] | null;
      applications?: StoredApplication[] | null;
      approvals?: StoredApprovalRequest[] | null;
    }
  ): void {
    if (typeof window === 'undefined') return;
    const ownerKey = `${role}:${(email || '').trim().toLowerCase()}`;
    const prevOwner = localStorage.getItem('mcs_workspace_owner') || '';
    const ownerChanged = prevOwner !== '' && prevOwner !== ownerKey;
    localStorage.setItem('mcs_workspace_owner', ownerKey);

    const operationalKeys = [
      'mcs_classes',
      'mcs_students',
      'mcs_invoices',
      'mcs_results',
      'mcs_admit_cards',
      'mcs_attendance',
      'mcs_applications',
      'mcs_approvals',
    ];
    if (ownerChanged) {
      operationalKeys.forEach((k) => setLocal(k, []));
    }

    if (!data) return;

    if (data.classes === null) setLocal('mcs_classes', []);
    else if (Array.isArray(data.classes) && data.classes.length > 0) this.hydrateClasses(data.classes);

    if (data.students === null) setLocal('mcs_students', []);
    else if (Array.isArray(data.students) && data.students.length > 0) this.upsertStudents(data.students, false);

    if (data.invoices === null) setLocal('mcs_invoices', []);
    else if (Array.isArray(data.invoices) && data.invoices.length > 0) this.hydrateInvoices(data.invoices);

    if (data.results === null) setLocal('mcs_results', []);
    else if (Array.isArray(data.results) && data.results.length > 0) this.hydrateResults(data.results);

    if (data.admitCards === null) setLocal('mcs_admit_cards', []);
    else if (Array.isArray(data.admitCards) && data.admitCards.length > 0) this.hydrateAdmitCards(data.admitCards);

    if (data.attendance === null) setLocal('mcs_attendance', []);
    else if (Array.isArray(data.attendance) && data.attendance.length > 0) {
      setLocal('mcs_attendance', data.attendance);
    }

    if (data.applications === null) setLocal('mcs_applications', []);
    else if (Array.isArray(data.applications) && data.applications.length > 0) {
      this.hydrateApplications(data.applications);
    }

    if (data.approvals === null) setLocal('mcs_approvals', []);
    else if (Array.isArray(data.approvals) && data.approvals.length > 0) {
      this.hydrateApprovals(data.approvals);
    }
  },
};
