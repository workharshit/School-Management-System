import { describe, it, expect, beforeEach } from 'vitest';
import {
  SchoolStore,
  StoredApplication,
  StoredCircular,
  StoredNewsItem,
} from '../../src/lib/store/schoolData';

describe('SchoolStore Unit Tests (Zero Dummy Defaults)', () => {
  let mockStorage: Record<string, string> = {};

  beforeEach(() => {
    mockStorage = {};

    (global as any).window = {
      dispatchEvent: () => true,
      addEventListener: () => {},
      removeEventListener: () => {},
    };

    (global as any).localStorage = {
      getItem: (key: string) => mockStorage[key] || null,
      setItem: (key: string, val: string) => {
        mockStorage[key] = val;
      },
      removeItem: (key: string) => {
        delete mockStorage[key];
      },
      clear: () => {
        mockStorage = {};
      },
    };
  });

  describe('Clean Initial Defaults & Legacy Dummy Purge', () => {
    it('starts with empty transactional lists and strips legacy dummy IDs on first read', () => {
      expect(SchoolStore.getStudents()).toEqual([]);
      expect(SchoolStore.getInvoices()).toEqual([]);
      expect(SchoolStore.getClasses()).toEqual([]);
      expect(SchoolStore.getApplications()).toEqual([]);
      expect(SchoolStore.getStaff()).toEqual([]);
      expect(SchoolStore.getToppers()).toEqual([]);

      // Simulate browser holding legacy dummy student + 1 user-added student
      mockStorage = {};
      mockStorage['mcs_students'] = JSON.stringify([
        { studentId: 'MCS-2024-042', id: 'MCS-2024-042', firstName: 'Aarav', lastName: 'Sharma' },
        { studentId: 'MCS-2026-501', id: 'MCS-2026-501', firstName: 'Real', lastName: 'Student' },
      ]);
      const migrated = SchoolStore.getStudents();
      expect(migrated.length).toBe(1);
      expect(migrated[0].studentId).toBe('MCS-2026-501');
    });
  });

  describe('Applications Pipeline', () => {
    it('adds a new application and updates its status accurately', () => {
      const newApp: StoredApplication = {
        id: 'APP-TEST-999',
        studentName: 'Test Student',
        grade: 'Class 5',
        guardianName: 'Test Guardian',
        guardianPhone: '9999988888',
        guardianEmail: 'guardian@publicschool.example.org',
        parentName: 'Test Guardian',
        parentPhone: '9999988888',
        parentEmail: 'guardian@publicschool.example.org',
        dob: '2015-05-05',
        submissionDate: '2026-12-03',
        status: 'Pending',
      };

      SchoolStore.addApplication(newApp);
      expect(SchoolStore.getApplications()[0].id).toBe('APP-TEST-999');

      SchoolStore.updateApplicationStatus('APP-TEST-999', 'Interview Scheduled');
      expect(SchoolStore.getApplications()[0].status).toBe('Interview Scheduled');
    });
  });

  describe('News & Circulars Pipeline', () => {
    it('adds and deletes news and circular items', () => {
      const newsItem: StoredNewsItem = {
        id: 'NEWS-TEST-1',
        category: 'SPORTS',
        date: 'Dec 03, 2026',
        title: 'Annual Sports Meet',
        summary: 'Inter-house athletics schedule published.',
      };
      SchoolStore.addNews(newsItem);
      expect(SchoolStore.getNews().length).toBe(1);
      SchoolStore.deleteNews('NEWS-TEST-1');
      expect(SchoolStore.getNews().length).toBe(0);

      const circ: StoredCircular = {
        id: 'CIRC-TEST-1',
        title: 'Winter Timing Circular',
        date: 'Dec 03, 2026',
        isNew: true,
      };
      SchoolStore.addCircular(circ);
      expect(SchoolStore.getCirculars().length).toBe(1);
      SchoolStore.deleteCircular('CIRC-TEST-1');
      expect(SchoolStore.getCirculars().length).toBe(0);
    });
  });

  describe('Fee Ledger, Partial Payments & Month-wise Breakdown', () => {
    it('creates, updates, and settles month-wise tuition + bus + other fees', () => {
      SchoolStore.addStudent({
        id: 'MCS-2026-301',
        studentId: 'MCS-2026-301',
        firstName: 'Kiran',
        lastName: 'Das',
        dob: '2016-05-01',
        gender: 'Female',
        className: 'Class 1',
        sectionName: 'A',
        classId: 'class-1a-custom',
        rollNo: 1,
        fatherName: 'Alok Das',
        motherName: 'Mina Das',
        address: 'Campus City',
        guardianName: 'Alok Das',
        guardianPhone: '9800011122',
        guardianEmail: 'alok@publicschool.example.org',
        portalPassword: 'Test@123',
        attendanceRate: 100,
        feeStatus: 'Cleared',
        status: 'active',
      });

      SchoolStore.addInvoice({
        id: 'INV-OCT-301',
        studentId: 'MCS-2026-301',
        studentName: 'Kiran Das',
        grade: 'Class 1-A',
        term: 'October 2026 Fee',
        month: 'October 2026',
        tuitionFee: 3000,
        busCharges: 800,
        otherCharges: 200,
        otherChargesLabel: 'Lab',
        amount: 4000,
        paidAmount: 1000,
        dueDate: '2026-10-10',
        status: 'Partial',
      });

      let inv = SchoolStore.getStudentInvoices('MCS-2026-301')[0];
      expect(inv.status).toBe('Partial');
      expect(inv.amount - inv.paidAmount).toBe(3000);

      SchoolStore.updateInvoice('INV-OCT-301', {
        busCharges: 1000,
        amount: 4200,
        paidAmount: 2000,
      });
      inv = SchoolStore.getStudentInvoices('MCS-2026-301')[0];
      expect(inv.amount).toBe(4200);
      expect(inv.paidAmount).toBe(2000);
      expect(inv.status).toBe('Partial');

      SchoolStore.recordPayment('INV-OCT-301', 'UPI', 'RCP-1001');
      inv = SchoolStore.getStudentInvoices('MCS-2026-301')[0];
      expect(inv.status).toBe('Paid');
      expect(inv.paidAmount).toBe(4200);
      expect(inv.receiptNumber).toBe('RCP-1001');
    });
  });

  describe('Timetable Conflicts, Counseling & Staff Audit Logs', () => {
    it('detects timetable teacher/room conflicts and logs counseling & staff updates', () => {
      const first = SchoolStore.addTimetableEntry({
        id: 'tt-101',
        classId: 'class-6a',
        className: 'Class 6-A',
        weekday: 'Monday',
        period: 1,
        timeSlot: '08:30 - 09:15',
        subject: 'Math',
        teacher: 'Teacher A',
        room: 'Room 101',
      });
      expect(first.ok).toBe(true);

      const conflict = SchoolStore.addTimetableEntry({
        id: 'tt-102',
        classId: 'class-6b',
        className: 'Class 6-B',
        weekday: 'Monday',
        period: 1,
        timeSlot: '08:30 - 09:15',
        subject: 'Science',
        teacher: 'Teacher A',
        room: 'Room 102',
      });
      expect(conflict.ok).toBe(false);
      expect(conflict.conflict).toContain('Teacher conflict');

      SchoolStore.addStaffMember({
        id: 'STF-101',
        name: 'Teacher A',
        email: 'teachera@publicschool.example.org',
        department: 'Math',
        designation: 'TGT',
        role: 'teacher',
        mfaEnrolled: false,
        status: 'Active',
      });
      SchoolStore.updateStaffRole('STF-101', 'admin');
      SchoolStore.addCounselingNote({
        id: 'CN-101',
        studentId: 'MCS-2026-301',
        studentName: 'Kiran Das',
        counselorName: 'principal@publicschool.example.org',
        category: 'Academic',
        summary: 'Counseling follow-up',
        followUpDate: '2026-12-20',
        createdAt: '2026-12-03',
        confidential: true,
      });

      const logs = SchoolStore.getAuditLogs();
      expect(logs[0].action).toBe('COUNSELING_NOTE_ADDED');
      expect(logs[1].action).toBe('SET_USER_ROLE');
    });
  });

  describe('Class Folders, Year IDs, Teacher Email Scoping, Attendance, Admit Cards & Results', () => {
    it('generates unique MCS-<year>-XXX IDs and unpredictable random passwords', () => {
      const reserved = new Set<string>();
      const year = new Date().getFullYear();
      const id1 = SchoolStore.generateUniqueStudentId(reserved);
      reserved.add(id1.toUpperCase());
      const id2 = SchoolStore.generateUniqueStudentId(reserved);
      const id2027 = SchoolStore.generateUniqueStudentId(reserved, 2027);

      expect(id1).toMatch(new RegExp(`^MCS-${year}-\\d{6}$`));
      expect(id2).toMatch(new RegExp(`^MCS-${year}-\\d{6}$`));
      expect(id2027).toMatch(/^MCS-2027-\d{6}$/);
      expect(id1).not.toBe(id2);

      const pwd = SchoolStore.generateRandomPassword();
      expect(pwd.length).toBeGreaterThanOrEqual(8);
    });

    it('restricts teacher folder visibility strictly to assigned classTeacherEmail', () => {
      SchoolStore.addClass({
        id: 'class-7-a',
        className: 'Class 7',
        sectionName: 'A',
        classTeacher: 'Sunita Kumari',
        classTeacherEmail: 'sunita@publicschool.example.org',
        room: 'Room 201',
        capacity: 40,
        enrolledCount: 0,
      });
      SchoolStore.addClass({
        id: 'class-8-a',
        className: 'Class 8',
        sectionName: 'A',
        classTeacher: 'Rakesh Kumar',
        classTeacherEmail: 'rakesh@publicschool.example.org',
        room: 'Room 202',
        capacity: 40,
        enrolledCount: 0,
      });

      const sunitaFolders = SchoolStore.getClassesForUser('teacher', 'sunita@publicschool.example.org');
      expect(sunitaFolders.length).toBe(1);
      expect(sunitaFolders[0].id).toBe('class-7-a');

      const superFolders = SchoolStore.getClassesForUser('superadmin', 'superadmin@publicschool.example.org');
      expect(superFolders.length).toBe(2);
    });

    it('authenticates student, edits personal info, marks attendance, and toggles Public/Private Admit Card & Result', () => {
      const sId = SchoolStore.generateUniqueStudentId();
      const pwd = SchoolStore.generateRandomPassword();
      const stu = {
        id: sId,
        studentId: sId,
        firstName: 'Nisha',
        lastName: 'Kumari',
        dob: '2016-06-12',
        gender: 'Female',
        className: 'Class 7',
        sectionName: 'A',
        classId: 'class-7-a',
        rollNo: 4,
        fatherName: 'Manoj Kumar',
        motherName: 'Rekha Devi',
        address: '101 Main Street, Campus City',
        guardianName: 'Manoj Kumar',
        guardianPhone: '9876511100',
        guardianEmail: 'manoj@publicschool.example.org',
        portalPassword: pwd,
        attendanceRate: 100,
        feeStatus: 'Cleared' as const,
        status: 'active' as const,
      };
      SchoolStore.addStudent(stu);

      expect(SchoolStore.getActivePortalStudent()).toBeNull();
      expect(SchoolStore.authenticateStudent(sId, 'wrong').ok).toBe(false);
      expect(SchoolStore.authenticateStudent(sId, pwd).ok).toBe(true);
      expect(SchoolStore.getActivePortalStudent()?.studentId).toBe(sId);

      SchoolStore.updateStudent(sId, { address: '202 Station Road, Campus City' });
      expect(SchoolStore.getActivePortalStudent()?.address).toBe('202 Station Road, Campus City');

      SchoolStore.saveClassAttendance(
        'class-7-a',
        '2026-12-01',
        [{ studentId: sId, status: 'Present' }],
        'sunita@publicschool.example.org'
      );
      SchoolStore.saveClassAttendance(
        'class-7-a',
        '2026-12-02',
        [{ studentId: sId, status: 'Absent' }],
        'sunita@publicschool.example.org'
      );
      expect(SchoolStore.getStudents().find((s) => s.studentId === sId)?.attendanceRate).toBe(50);

      SchoolStore.upsertAdmitCard({
        id: 'AC-7A',
        classId: 'class-7-a',
        className: 'Class 7',
        sectionName: 'A',
        examTitle: 'Annual Exam',
        examSession: '2026-27',
        startDate: '2027-02-15',
        endDate: '2027-02-22',
        examCenter: 'Main Campus',
        reportingTime: '08:30 AM',
        instructions: 'Bring ID.',
        schedule: [{ date: '2027-02-15', subject: 'Math', time: '09:00 AM' }],
        published: false,
        updatedBy: 'sunita@publicschool.example.org',
        updatedAt: '2026-12-03',
      });
      expect(SchoolStore.getPublishedAdmitCardsForStudent(stu).length).toBe(0);
      SchoolStore.toggleAdmitCardPublish('AC-7A', true);
      expect(SchoolStore.getPublishedAdmitCardsForStudent(stu).length).toBe(1);

      SchoolStore.upsertResult({
        id: 'RES-7A',
        classId: 'class-7-a',
        studentId: sId,
        studentName: 'Nisha Kumari',
        rollNo: 4,
        termTitle: 'Final Term',
        subjects: [{ code: 'MAT', name: 'Math', theory: 75, practical: 20, maxMarks: 100, grade: 'A1' }],
        totalObtained: 95,
        totalMax: 100,
        percentage: '95.0%',
        overallGrade: 'A1',
        remarks: 'Excellent',
        resultStatus: 'Promoted',
        published: false,
        updatedBy: 'sunita@publicschool.example.org',
        updatedAt: '2026-12-03',
      });
      expect(SchoolStore.getPublishedResultsForStudent(sId).length).toBe(0);
      SchoolStore.toggleClassResultsPublish('class-7-a', true, 'Final Term');
      expect(SchoolStore.getPublishedResultsForStudent(sId).length).toBe(1);
    });

    it('updates Gallery, Toppers, About, and Curriculum CMS pages live', () => {
      SchoolStore.addGalleryItem({
        id: 'gal-1',
        title: 'Science Fair',
        category: 'academics',
        image: 'https://example.org/fair.jpg',
      });
      expect(SchoolStore.getGallery()[0].image).toBe('https://example.org/fair.jpg');

      SchoolStore.addTopper({
        id: 'top-1',
        name: 'Aditi Kumari',
        standard: 'Class X (CBSE)',
        score: '98.8%',
        badge: 'School Topper',
        photoUrl: 'https://example.org/aditi.jpg',
      });
      expect(SchoolStore.getToppers()[0].photoUrl).toBe('https://example.org/aditi.jpg');

      const about = SchoolStore.getAboutContent();
      SchoolStore.saveAboutContent({
        ...about,
        heroTitle: 'Updated About',
        teachers: [
          {
            id: 'tch-1',
            name: 'Sunita Kumari',
            photoUrl: 'https://example.org/sunita.jpg',
            designation: 'PGT Science',
            experience: '9 Years',
            classesTaught: 'Class 8, Class 9 & Class 10',
          },
        ],
      });
      expect(SchoolStore.getAboutContent().heroTitle).toBe('Updated About');
      expect(SchoolStore.getAboutContent().teachers?.[0].photoUrl).toBe('https://example.org/sunita.jpg');
      expect(SchoolStore.getAboutContent().teachers?.[0].classesTaught).toBe('Class 8, Class 9 & Class 10');

      const curr = SchoolStore.getCurriculumContent();
      SchoolStore.saveCurriculumContent({ ...curr, heroTitle: 'Updated Curriculum' });
      expect(SchoolStore.getCurriculumContent().heroTitle).toBe('Updated Curriculum');
    });

    it('normalizes invoice classId/studentId and preserves newer updatedAt during hydration', () => {
      SchoolStore.addStudent({
        id: 'stu-sync-1',
        studentId: 'MCS-2026-888',
        firstName: 'Ananya',
        lastName: 'Verma',
        dob: '2014-05-10',
        gender: 'Female',
        className: 'Class 6',
        sectionName: 'A',
        classId: 'class-6-a',
        rollNo: 4,
        guardianName: 'Rajesh Verma',
        guardianPhone: '9876543210',
        guardianEmail: 'rajesh.verma@example.com',
        portalPassword: 'Fixed@123',
        attendanceRate: 95,
        feeStatus: 'Cleared',
        status: 'active',
      });

      SchoolStore.addInvoice({
        id: 'INV-SYNC-1',
        studentId: 'mcs-2026-888',
        studentName: 'Ananya Verma',
        grade: '',
        term: 'December Fee',
        month: 'December 2026',
        amount: 4200,
        paidAmount: 0,
        dueDate: '2026-12-10',
        status: 'Pending',
      });

      const list = SchoolStore.getStudentInvoices('MCS-2026-888');
      expect(list.length).toBe(1);
      expect(list[0].studentId).toBe('MCS-2026-888');
      expect(list[0].classId).toBe('class-6-a');
      expect(list[0].grade).toBe('Class 6-A');
      expect(list[0].updatedAt).toBeTruthy();

      SchoolStore.recordPayment('INV-SYNC-1', 'UPI', 'RCP-8881');
      expect(SchoolStore.getStudentInvoices('MCS-2026-888')[0].status).toBe('Paid');

      // Older remote copy must NOT overwrite the fresher local payment
      SchoolStore.hydrateInvoices([
        {
          id: 'INV-SYNC-1',
          studentId: 'MCS-2026-888',
          studentName: 'Ananya Verma',
          classId: 'class-6-a',
          grade: 'Class 6-A',
          term: 'December Fee',
          amount: 4200,
          paidAmount: 0,
          dueDate: '2026-12-10',
          status: 'Pending',
          updatedAt: '2020-01-01T00:00:00.000Z',
        },
      ]);
      expect(SchoolStore.getStudentInvoices('MCS-2026-888')[0].status).toBe('Paid');
    });
  });
});
