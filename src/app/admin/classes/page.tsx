'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  SchoolStore,
  StoredAdmitCard,
  StoredAdmitCardSchedule,
  StoredAttendanceRecord,
  StoredClassSection,
  StoredStudent,
  StoredStudentResult,
  StoredSubjectMark,
  StoredTimetableEntry,
} from '@/lib/store/schoolData';
import { syncClassToFirestore } from '@/lib/firebase/classesSync';
import { StudentFeeModal } from '@/components/admin/StudentFeeModal';
import { StudentEditModal } from '@/components/admin/StudentEditModal';

type FolderTab = 'students' | 'attendance' | 'admit_cards' | 'results' | 'timetable';

function computeGrade(obtained: number, maxMarks: number): string {
  if (maxMarks <= 0) return '—';
  const pct = (obtained / maxMarks) * 100;
  if (pct >= 91) return 'A1';
  if (pct >= 81) return 'A2';
  if (pct >= 71) return 'B1';
  if (pct >= 61) return 'B2';
  if (pct >= 51) return 'C1';
  if (pct >= 41) return 'C2';
  if (pct >= 33) return 'D';
  return 'E';
}

const DEFAULT_SUBJECT_TEMPLATES: StoredSubjectMark[] = [
  { code: 'ENG', name: 'English', theory: 70, practical: 18, maxMarks: 100, grade: 'A2' },
  { code: 'HIN', name: 'Hindi', theory: 68, practical: 18, maxMarks: 100, grade: 'A2' },
  { code: 'MAT', name: 'Mathematics', theory: 74, practical: 19, maxMarks: 100, grade: 'A1' },
  { code: 'SCI', name: 'Science / EVS', theory: 72, practical: 18, maxMarks: 100, grade: 'A2' },
  { code: 'SST', name: 'Social Studies', theory: 66, practical: 18, maxMarks: 100, grade: 'A2' },
];

export default function AdminClassesPage() {
  const [session, setSession] = useState<{ role: string; email: string }>({
    role: 'superadmin',
    email: 'superadmin@publicschool.example.org',
  });
  const [classes, setClasses] = useState<StoredClassSection[]>([]);
  const [students, setStudents] = useState<StoredStudent[]>([]);
  const [timetable, setTimetable] = useState<StoredTimetableEntry[]>([]);
  const [admitCards, setAdmitCards] = useState<StoredAdmitCard[]>([]);
  const [results, setResults] = useState<StoredStudentResult[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [activeTab, setActiveTab] = useState<FolderTab>('students');
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Create / Rename Class Folder
  const [showCreateClass, setShowCreateClass] = useState(false);
  const [renamingClass, setRenamingClass] = useState<StoredClassSection | null>(null);
  const [classForm, setClassForm] = useState({
    className: '',
    sectionName: 'A',
    classTeacher: '',
    classTeacherEmail: '',
    room: '',
    capacity: 40,
  });

  // 1-by-1 Enroll Modal
  const [showEnrollModal, setShowEnrollModal] = useState(false);
  const [createdCredential, setCreatedCredential] = useState<{
    studentId: string;
    password: string;
    name: string;
  } | null>(null);

  const [enrollForm, setEnrollForm] = useState({
    firstName: '',
    lastName: '',
    dob: '2016-04-15',
    gender: 'Male',
    rollNo: 1,
    fatherName: '',
    motherName: '',
    address: '',
    guardianPhone: '',
    guardianEmail: '',
    month: new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
    tuitionFee: 3500,
    busCharges: 900,
    otherCharges: 0,
    otherChargesLabel: 'Exam / Lab',
    paidAmount: 0,
  });

  // Fee & Personal Info Edit Modals
  const [feeStudent, setFeeStudent] = useState<StoredStudent | null>(null);
  const [editingStudentInfo, setEditingStudentInfo] = useState<StoredStudent | null>(null);

  // Attendance Tab State
  const [attendanceDate, setAttendanceDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [attendanceMap, setAttendanceMap] = useState<Record<string, 'Present' | 'Absent' | 'Holiday'>>({});

  // Admit Card Builder State
  const [editingAdmitId, setEditingAdmitId] = useState<string | null>(null);
  const [admitForm, setAdmitForm] = useState<{
    examTitle: string;
    examSession: string;
    startDate: string;
    endDate: string;
    examCenter: string;
    reportingTime: string;
    instructions: string;
    published: boolean;
    schedule: StoredAdmitCardSchedule[];
  }>({
    examTitle: 'Annual Examination 2027',
    examSession: 'Academic Session 2026–27',
    startDate: '2027-02-15',
    endDate: '2027-02-24',
    examCenter: 'Public School Main Campus',
    reportingTime: '08:30 AM',
    instructions: 'Bring school ID card and writing materials 20 minutes before reporting time.',
    published: false,
    schedule: [
      { date: '2027-02-15', subject: 'English', time: '09:00 AM – 12:00 PM' },
      { date: '2027-02-17', subject: 'Mathematics', time: '09:00 AM – 12:00 PM' },
      { date: '2027-02-20', subject: 'Science / EVS', time: '09:00 AM – 12:00 PM' },
    ],
  });

  // Result Builder State
  const [resultTerm, setResultTerm] = useState<string>('Term I Assessment — 2026–27');
  const [editingResultStudent, setEditingResultStudent] = useState<StoredStudent | null>(null);
  const [resultForm, setResultForm] = useState<{
    subjects: StoredSubjectMark[];
    remarks: string;
    resultStatus: 'Pass' | 'Promoted' | 'Needs Improvement';
    published: boolean;
  }>({
    subjects: DEFAULT_SUBJECT_TEMPLATES,
    remarks: 'Shows steady progress and disciplined conduct.',
    resultStatus: 'Promoted',
    published: false,
  });
  const [showBulkResultUpload, setShowBulkResultUpload] = useState(false);
  const [bulkResultCsv, setBulkResultCsv] = useState('');

  // Timetable State
  const [newSlot, setNewSlot] = useState({
    weekday: 'Monday' as StoredTimetableEntry['weekday'],
    period: 1,
    timeSlot: '08:30 - 09:15',
    subject: '',
    teacher: '',
    room: 'Room 101',
  });

  const syncData = () => {
    const activeSess = SchoolStore.getActiveAdminSession();
    setSession(activeSess);
    const scopedClasses = SchoolStore.getClassesForUser(activeSess.role, activeSess.email);
    setClasses(scopedClasses);
    setStudents(SchoolStore.getStudents());
    setTimetable(SchoolStore.getTimetable());
    setAdmitCards(SchoolStore.getAdmitCards());
    setResults(SchoolStore.getResults());

    setSelectedClassId((prev) => {
      if (prev && scopedClasses.some((c) => c.id === prev)) return prev;
      return scopedClasses[0]?.id || '';
    });
  };

  useEffect(() => {
    syncData();
    const evs = [
      'mcs_admin_session_change',
      'mcs_store_mcs_classes',
      'mcs_store_mcs_students',
      'mcs_store_mcs_timetable',
      'mcs_store_mcs_invoices',
      'mcs_store_mcs_attendance',
      'mcs_store_mcs_admit_cards',
      'mcs_store_mcs_results',
    ];
    evs.forEach((ev) => window.addEventListener(ev, syncData));
    return () => evs.forEach((ev) => window.removeEventListener(ev, syncData));
  }, []);

  const activeFolder = classes.find((c) => c.id === selectedClassId) || classes[0] || null;
  const folderStudents = activeFolder
    ? students.filter((s) => s.classId === activeFolder.id)
    : [];
  const folderTimetable = activeFolder
    ? timetable.filter((t) => t.classId === activeFolder.id)
    : [];
  const folderAdmitCards = activeFolder
    ? admitCards.filter((a) => a.classId === activeFolder.id)
    : [];
  const folderResults = activeFolder
    ? results.filter((r) => r.classId === activeFolder.id)
    : [];

  // Load saved attendance for activeFolder + attendanceDate
  useEffect(() => {
    if (!activeFolder) return;
    const saved = SchoolStore.getAttendanceForClassDate(activeFolder.id, attendanceDate);
    const nextMap: Record<string, 'Present' | 'Absent' | 'Holiday'> = {};
    const savedByStudent = new Map<string, StoredAttendanceRecord>(
      saved.map((rec) => [rec.studentId, rec])
    );
    folderStudents.forEach((s) => {
      nextMap[s.studentId] = savedByStudent.get(s.studentId)?.status || 'Present';
    });
    setAttendanceMap(nextMap);
  }, [selectedClassId, attendanceDate, students.length]);

  const showToast = (type: 'ok' | 'err', text: string) => {
    setStatusMsg({ type, text });
    setTimeout(() => setStatusMsg(null), 5000);
  };

  const canManageFolders = session.role !== 'teacher';

  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!classForm.className.trim()) return;
    const id = `class-${classForm.className
      .trim()
      .toLowerCase()
      .replace(/\s+/g, '-')}-${classForm.sectionName.trim().toLowerCase()}`;
    const newClass: StoredClassSection = {
      id,
      className: classForm.className.trim(),
      sectionName: classForm.sectionName.trim().toUpperCase(),
      classTeacher: classForm.classTeacher.trim() || 'Class Teacher',
      classTeacherEmail: classForm.classTeacherEmail.trim().toLowerCase(),
      room: classForm.room.trim() || 'Room TBD',
      capacity: Number(classForm.capacity) || 40,
      enrolledCount: 0,
    };
    SchoolStore.addClass(newClass);
    const syncRes = await syncClassToFirestore(newClass);
    let serverSynced = syncRes.ok;
    if (!serverSynced) {
      const apiRes = await fetch('/api/store/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'class', classData: newClass }),
      })
        .then((r) => r.ok)
        .catch(() => false);
      serverSynced = apiRes;
    }
    setSelectedClassId(id);
    setShowCreateClass(false);
    setClassForm({
      className: '',
      sectionName: 'A',
      classTeacher: '',
      classTeacherEmail: '',
      room: '',
      capacity: 40,
    });
    if (serverSynced) {
      showToast('ok', 'Class folder created and synced to live Firestore.');
    } else {
      showToast('err', `Saved locally, but Firestore sync failed: ${syncRes.error}`);
    }
    syncData();
  };

  const handleRenameClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renamingClass || !classForm.className.trim()) return;
    SchoolStore.renameClass(
      renamingClass.id,
      classForm.className.trim(),
      classForm.sectionName.trim().toUpperCase(),
      classForm.classTeacher.trim(),
      classForm.room.trim(),
      classForm.classTeacherEmail.trim().toLowerCase()
    );
    const updatedClsPayload = {
      ...renamingClass,
      className: classForm.className.trim(),
      sectionName: classForm.sectionName.trim().toUpperCase(),
      classTeacher: classForm.classTeacher.trim(),
      room: classForm.room.trim(),
      classTeacherEmail: classForm.classTeacherEmail.trim().toLowerCase(),
    };
    const syncRes = await syncClassToFirestore(updatedClsPayload);
    let serverSynced = syncRes.ok;
    if (!serverSynced) {
      serverSynced = await fetch('/api/store/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'class', classData: updatedClsPayload }),
      })
        .then((r) => r.ok)
        .catch(() => false);
    }
    setRenamingClass(null);
    if (serverSynced) {
      showToast('ok', `Updated folder "${classForm.className}-${classForm.sectionName.toUpperCase()}" & synced to Firestore.`);
    } else {
      showToast('err', `Updated locally, but Firestore sync failed: ${syncRes.error}`);
    }
    syncData();
  };

  const handleDeleteClass = (cls: StoredClassSection) => {
    if (
      !window.confirm(
        `Delete class folder "${cls.className} - ${cls.sectionName}"? Existing student records will keep their IDs.`
      )
    ) {
      return;
    }
    SchoolStore.deleteClass(cls.id);
    showToast('ok', `Deleted class folder "${cls.className} - ${cls.sectionName}".`);
    syncData();
  };

  const handleEnrollOneByOne = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeFolder) return;
    const candidateId = SchoolStore.generateUniqueStudentId();
    const portalPassword = SchoolStore.generateRandomPassword();
    const fullName = `${enrollForm.firstName.trim()} ${enrollForm.lastName.trim()}`;

    const totalInitial =
      (Number(enrollForm.tuitionFee) || 0) +
      (Number(enrollForm.busCharges) || 0) +
      (Number(enrollForm.otherCharges) || 0);
    const paidNow = Math.min(totalInitial, Math.max(0, Number(enrollForm.paidAmount) || 0));

    const initialInvoice =
      totalInitial > 0
        ? {
            id: `INV-${candidateId}-${Math.floor(100 + Math.random() * 899)}`,
            studentId: candidateId,
            studentName: fullName,
            classId: activeFolder.id,
            grade: `${activeFolder.className}-${activeFolder.sectionName}`,
            term: `${enrollForm.month} Fee`,
            month: enrollForm.month,
            tuitionFee: Number(enrollForm.tuitionFee) || 0,
            busCharges: Number(enrollForm.busCharges) || 0,
            otherCharges: Number(enrollForm.otherCharges) || 0,
            otherChargesLabel: enrollForm.otherChargesLabel || 'Misc',
            amount: totalInitial,
            paidAmount: paidNow,
            dueDate: new Date(Date.now() + 10 * 86400000).toISOString().split('T')[0],
            status: (paidNow >= totalInitial ? 'Paid' : paidNow > 0 ? 'Partial' : 'Pending') as
              | 'Paid'
              | 'Partial'
              | 'Pending',
            paymentMode: paidNow > 0 ? 'Admission Desk' : undefined,
            receiptNumber: paidNow > 0 ? `RCP-${Math.floor(1000 + Math.random() * 8999)}` : undefined,
          }
        : null;

    const enrolled = await SchoolStore.enrollStudentAtomic(
      {
        id: candidateId,
        studentId: candidateId,
        firstName: enrollForm.firstName.trim(),
        lastName: enrollForm.lastName.trim(),
        dob: enrollForm.dob,
        gender: enrollForm.gender,
        className: activeFolder.className,
        sectionName: activeFolder.sectionName,
        classId: activeFolder.id,
        rollNo: Number(enrollForm.rollNo) || folderStudents.length + 1,
        fatherName: enrollForm.fatherName.trim(),
        motherName: enrollForm.motherName.trim(),
        address: enrollForm.address.trim(),
        guardianName: enrollForm.fatherName.trim(),
        guardianPhone: enrollForm.guardianPhone.trim(),
        guardianEmail: enrollForm.guardianEmail.trim(),
        portalPassword,
        attendanceRate: 100,
        feeStatus: initialInvoice
          ? initialInvoice.status === 'Paid'
            ? 'Cleared'
            : 'Pending'
          : 'Cleared',
        status: 'active',
      },
      initialInvoice
    );

    setCreatedCredential({ studentId: enrolled.studentId, password: portalPassword, name: fullName });
    setShowEnrollModal(false);
    setEnrollForm({
      firstName: '',
      lastName: '',
      dob: '2016-04-15',
      gender: 'Male',
      rollNo: folderStudents.length + 2,
      fatherName: '',
      motherName: '',
      address: '',
      guardianPhone: '',
      guardianEmail: '',
      month: new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
      tuitionFee: 3500,
      busCharges: 900,
      otherCharges: 0,
      otherChargesLabel: 'Exam / Lab',
      paidAmount: 0,
    });
    syncData();
  };

  // Attendance Handlers
  const handleMarkAll = (status: 'Present' | 'Absent' | 'Holiday') => {
    const next: Record<string, 'Present' | 'Absent' | 'Holiday'> = {};
    folderStudents.forEach((s) => {
      next[s.studentId] = status;
    });
    setAttendanceMap(next);
  };

  const handleSaveAttendance = () => {
    if (!activeFolder || folderStudents.length === 0) return;
    const entries = folderStudents.map((s) => ({
      studentId: s.studentId,
      status: attendanceMap[s.studentId] || 'Present',
    }));

    SchoolStore.saveClassAttendance(activeFolder.id, attendanceDate, entries, session.email);
    showToast('ok', `Saved attendance for ${entries.length} students on ${attendanceDate}. Portal attendance rates updated.`);
    syncData();
  };

  // Admit Card Handlers
  const handleSaveAdmitCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeFolder) return;
    const id = editingAdmitId || `AC-${activeFolder.id}-${Date.now()}`;
    const cardPayload = {
      id,
      classId: activeFolder.id,
      className: activeFolder.className,
      sectionName: activeFolder.sectionName,
      examTitle: admitForm.examTitle.trim(),
      examSession: admitForm.examSession.trim(),
      startDate: admitForm.startDate,
      endDate: admitForm.endDate,
      examCenter: admitForm.examCenter.trim(),
      reportingTime: admitForm.reportingTime.trim(),
      instructions: admitForm.instructions.trim(),
      schedule: admitForm.schedule.filter((row) => row.subject.trim()),
      published: admitForm.published,
      updatedBy: session.email,
      updatedAt: new Date().toISOString().split('T')[0],
    };
    SchoolStore.upsertAdmitCard(cardPayload);

    setEditingAdmitId(null);
    showToast(
      'ok',
      admitForm.published
        ? `Admit card "${admitForm.examTitle}" is now PUBLIC for all ${folderStudents.length} students in ${activeFolder.className}-${activeFolder.sectionName}.`
        : `Admit card "${admitForm.examTitle}" saved as PRIVATE draft.`
    );
    syncData();
  };

  // Result Handlers
  const openStudentResultEditor = (stu: StoredStudent) => {
    const existing = folderResults.find(
      (r) => r.studentId === stu.studentId && r.termTitle === resultTerm
    );
    setEditingResultStudent(stu);
    if (existing) {
      setResultForm({
        subjects: existing.subjects.map((sub) => ({ ...sub })),
        remarks: existing.remarks,
        resultStatus: existing.resultStatus,
        published: existing.published,
      });
    } else {
      setResultForm({
        subjects: DEFAULT_SUBJECT_TEMPLATES.map((sub) => ({ ...sub })),
        remarks: 'Steady academic performance and good classroom conduct.',
        resultStatus: 'Promoted',
        published: false,
      });
    }
  };

  const handleSaveStudentResult = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeFolder || !editingResultStudent) return;
    const subjectsWithGrade = resultForm.subjects.map((sub) => {
      const obtained = Number(sub.theory) + Number(sub.practical);
      return {
        ...sub,
        theory: Number(sub.theory) || 0,
        practical: Number(sub.practical) || 0,
        maxMarks: Number(sub.maxMarks) || 100,
        grade: computeGrade(obtained, Number(sub.maxMarks) || 100),
      };
    });
    const totalObtained = subjectsWithGrade.reduce((s, r) => s + r.theory + r.practical, 0);
    const totalMax = subjectsWithGrade.reduce((s, r) => s + r.maxMarks, 0);
    const pctNum = totalMax > 0 ? (totalObtained / totalMax) * 100 : 0;

    const resultObj = {
      id: `RES-${editingResultStudent.studentId}-${resultTerm.replace(/[^a-zA-Z0-9]/g, '').slice(0, 12)}`,
      classId: activeFolder.id,
      studentId: editingResultStudent.studentId,
      studentName: `${editingResultStudent.firstName} ${editingResultStudent.lastName}`,
      rollNo: editingResultStudent.rollNo,
      termTitle: resultTerm,
      subjects: subjectsWithGrade,
      totalObtained,
      totalMax,
      percentage: `${pctNum.toFixed(1)}%`,
      overallGrade: computeGrade(totalObtained, totalMax),
      remarks: resultForm.remarks.trim(),
      resultStatus: resultForm.resultStatus,
      published: resultForm.published,
      updatedBy: session.email,
      updatedAt: new Date().toISOString().split('T')[0],
    };

    SchoolStore.upsertResult(resultObj);
    setEditingResultStudent(null);
    showToast(
      'ok',
      `Saved ${resultTerm} marks for ${editingResultStudent.firstName} (${resultForm.published ? 'PUBLIC' : 'PRIVATE'}).`
    );
    syncData();
  };

  const SAMPLE_RESULT_CSV = [
    'studentId,rollNo,studentName,subjectCode,subjectName,theory,practical,maxMarks,remarks,resultStatus,published',
    'MCS-2026-001,1,Aarav Kumar,ENG,English Core,78,18,100,Excellent progress,Promoted,true',
    'MCS-2026-001,1,Aarav Kumar,MAT,Mathematics,82,15,100,Excellent progress,Promoted,true',
    'MCS-2026-001,1,Aarav Kumar,SCI,Science,75,19,100,Excellent progress,Promoted,true',
    'MCS-2026-002,2,Priya Sharma,ENG,English Core,71,16,100,Good classroom conduct,Promoted,false',
    'MCS-2026-002,2,Priya Sharma,MAT,Mathematics,68,14,100,Good classroom conduct,Promoted,false',
  ].join('\n');

  const handleDownloadSampleResultCsv = () => {
    const rows =
      folderStudents.length > 0
        ? [
            'studentId,rollNo,studentName,subjectCode,subjectName,theory,practical,maxMarks,remarks,resultStatus,published',
            ...folderStudents.flatMap((stu) => [
              `${stu.studentId},${stu.rollNo},${stu.firstName} ${stu.lastName},ENG,English Core,75,18,100,Good progress,Promoted,false`,
              `${stu.studentId},${stu.rollNo},${stu.firstName} ${stu.lastName},MAT,Mathematics,80,16,100,Good progress,Promoted,false`,
            ]),
          ].join('\n')
        : SAMPLE_RESULT_CSV;
    const blob = new Blob([rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeFolder?.className || 'class'}-${activeFolder?.sectionName || 'A'}-results-template.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleBulkResultImport = (csvText: string) => {
    if (!activeFolder) return;
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) {
      showToast('err', 'CSV must include the header row and at least one student mark row.');
      return;
    }

    const headers = lines[0].split(',').map((h) => h.trim());
    const idx = (name: string) => headers.findIndex((h) => h.toLowerCase() === name.toLowerCase());
    const iStudentId = idx('studentId');
    const iRollNo = idx('rollNo');
    const iStudentName = idx('studentName');
    const iCode = idx('subjectCode');
    const iSubject = idx('subjectName');
    const iTheory = idx('theory');
    const iPractical = idx('practical');
    const iMax = idx('maxMarks');
    const iRemarks = idx('remarks');
    const iStatus = idx('resultStatus');
    const iPublished = idx('published');

    if (iSubject === -1 || iTheory === -1) {
      showToast('err', 'CSV header must include at least: studentId (or rollNo), subjectName, theory.');
      return;
    }

    const grouped = new Map<
      string,
      {
        studentId: string;
        rollNo: number;
        studentName: string;
        subjects: StoredSubjectMark[];
        remarks: string;
        resultStatus: 'Pass' | 'Promoted' | 'Needs Improvement';
        published: boolean;
      }
    >();

    for (let r = 1; r < lines.length; r++) {
      const cols = lines[r].split(',').map((c) => c.trim());
      const rawId = iStudentId >= 0 ? cols[iStudentId] || '' : '';
      const rawRoll = iRollNo >= 0 ? cols[iRollNo] || '' : '';
      const matchedStu =
        folderStudents.find((s) => s.studentId.toLowerCase() === rawId.toLowerCase()) ||
        folderStudents.find((s) => rawRoll && String(s.rollNo).toLowerCase() === rawRoll.toLowerCase());

      const stuId = matchedStu?.studentId || rawId || `ROLL-${rawRoll || r}`;
      const stuName =
        matchedStu
          ? `${matchedStu.firstName} ${matchedStu.lastName}`
          : (iStudentName >= 0 ? cols[iStudentName] : '') || stuId;
      const rollNo = matchedStu?.rollNo ?? (Number(rawRoll) || r);

      const theory = Number(cols[iTheory]) || 0;
      const practical = iPractical >= 0 ? Number(cols[iPractical]) || 0 : 0;
      const maxMarks = iMax >= 0 ? Number(cols[iMax]) || 100 : 100;
      const subName = cols[iSubject] || 'Subject';
      const subCode = (iCode >= 0 ? cols[iCode] : '') || subName.slice(0, 3).toUpperCase();

      const existingGroup = grouped.get(stuId) || {
        studentId: stuId,
        rollNo,
        studentName: stuName,
        subjects: [] as StoredSubjectMark[],
        remarks:
          (iRemarks >= 0 ? cols[iRemarks] : '') ||
          'Steady academic performance and good classroom conduct.',
        resultStatus:
          cols[iStatus] === 'Pass' || cols[iStatus] === 'Needs Improvement'
            ? (cols[iStatus] as 'Pass' | 'Needs Improvement')
            : 'Promoted',
        published: iPublished >= 0 ? cols[iPublished]?.toLowerCase() === 'true' : false,
      };

      existingGroup.subjects.push({
        code: subCode,
        name: subName,
        theory,
        practical,
        maxMarks,
        grade: computeGrade(theory + practical, maxMarks),
      });
      grouped.set(stuId, existingGroup);
    }

    let importedCount = 0;
    grouped.forEach((grp) => {
      const totalObtained = grp.subjects.reduce((s, x) => s + x.theory + x.practical, 0);
      const totalMax = grp.subjects.reduce((s, x) => s + x.maxMarks, 0);
      const pctNum = totalMax > 0 ? (totalObtained / totalMax) * 100 : 0;

      SchoolStore.upsertResult({
        id: `RES-${grp.studentId}-${resultTerm.replace(/[^a-zA-Z0-9]/g, '').slice(0, 12)}`,
        classId: activeFolder.id,
        studentId: grp.studentId,
        studentName: grp.studentName,
        rollNo: grp.rollNo,
        termTitle: resultTerm,
        subjects: grp.subjects,
        totalObtained,
        totalMax,
        percentage: `${pctNum.toFixed(1)}%`,
        overallGrade: computeGrade(totalObtained, totalMax),
        remarks: grp.remarks,
        resultStatus: grp.resultStatus,
        published: grp.published,
        updatedBy: session.email,
        updatedAt: new Date().toISOString().split('T')[0],
      });
      importedCount++;
    });

    setShowBulkResultUpload(false);
    setBulkResultCsv('');
    showToast('ok', `Bulk imported "${resultTerm}" results for ${importedCount} student(s).`);
    syncData();
  };

  const handleAddSlot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeFolder || !newSlot.subject.trim()) return;
    const res = SchoolStore.addTimetableEntry({
      id: `tt-${Date.now()}`,
      classId: activeFolder.id,
      className: `${activeFolder.className}-${activeFolder.sectionName}`,
      weekday: newSlot.weekday,
      period: Number(newSlot.period),
      timeSlot: newSlot.timeSlot,
      subject: newSlot.subject.trim(),
      teacher: newSlot.teacher,
      room: newSlot.room.trim() || activeFolder.room,
    });
    if (!res.ok) {
      showToast('err', res.conflict || 'Scheduling conflict.');
      return;
    }
    setNewSlot({ ...newSlot, subject: '' });
    showToast('ok', 'Added timetable slot.');
    syncData();
  };

  const getStudentFeeStats = (studentId: string) => {
    const invs = SchoolStore.getStudentInvoices(studentId);
    const billed = invs.reduce((sum, i) => sum + i.amount, 0);
    const paid = invs.reduce((sum, i) => sum + (i.paidAmount || 0), 0);
    return { billed, paid, due: Math.max(0, billed - paid), count: invs.length };
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-black/[0.06] text-[11px] font-medium text-[#6E6E73] mb-2">
            <span>{session.role === 'teacher' ? '👩‍🏫 Class Teacher View' : '👑 SuperAdmin View'}</span>
            <span>&bull;</span>
            <span className="font-mono text-[#1D1D1F]">{session.email}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#1D1D1F]">
            {session.role === 'teacher' ? 'My Assigned Class Folders' : 'Class Folders & Academics'}
          </h1>
          <p className="text-xs sm:text-sm text-[#6E6E73] mt-1">
            {session.role === 'teacher'
              ? 'Manage your assigned class students, monthly fees, attendance, admit cards, and results.'
              : 'Create class folders with Class Teacher email assignments, enroll students, and manage academics.'}
          </p>
        </div>

        {canManageFolders && (
          <button
            type="button"
            onClick={() => {
              setClassForm({
                className: '',
                sectionName: 'A',
                classTeacher: '',
                classTeacherEmail: '',
                room: '',
                capacity: 40,
              });
              setShowCreateClass(true);
            }}
            className="px-5 py-2.5 rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white text-xs font-semibold shadow-xs transition-all self-start sm:self-auto"
          >
            + New Class Folder
          </button>
        )}
      </div>

      {/* Status Toast */}
      {statusMsg && (
        <div
          className={`p-4 rounded-2xl border text-xs font-semibold ${
            statusMsg.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          {statusMsg.type === 'ok' ? '✓' : '⚠️'} {statusMsg.text}
        </div>
      )}

      {/* Newly Generated Student Credential Card */}
      {createdCredential && (
        <div className="p-5 rounded-3xl bg-white border-2 border-emerald-400 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider">
              ✓ Student Enrolled — Unique Portal Login Issued
            </p>
            <p className="text-sm font-semibold text-[#1D1D1F]">{createdCredential.name}</p>
            <div className="flex flex-wrap items-center gap-3 text-xs pt-1">
              <span className="px-3 py-1 rounded-full bg-[#F5F5F7] font-mono font-bold text-[#1D1D1F]">
                ID: {createdCredential.studentId}
              </span>
              <span className="px-3 py-1 rounded-full bg-[#F5F5F7] font-mono font-bold text-[#1D1D1F]">
                Password: {createdCredential.password}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(
                  `Student: ${createdCredential.name}\nStudent ID: ${createdCredential.studentId}\nPassword: ${createdCredential.password}\nPortal: ${window.location.origin}/login`
                );
                showToast('ok', `Copied credentials for ${createdCredential.studentId}.`);
              }}
              className="px-4 py-2 rounded-full bg-[#0071E3] text-white text-xs font-semibold"
            >
              Copy Credentials
            </button>
            <button
              type="button"
              onClick={() => setCreatedCredential(null)}
              className="px-3 py-2 rounded-full bg-[#F5F5F7] text-[#6E6E73] text-xs font-semibold"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Empty Assigned State for Teachers */}
      {classes.length === 0 ? (
        <div className="bg-white rounded-3xl p-8 sm:p-12 border border-black/[0.06] shadow-[0_4px_20px_rgba(0,0,0,0.03)] text-center space-y-3">
          <div className="text-4xl">📁</div>
          <h2 className="text-lg font-semibold text-[#1D1D1F]">No Class Folder Assigned Yet</h2>
          <p className="text-xs sm:text-sm text-[#6E6E73] max-w-md mx-auto">
            No class folder is currently linked to <span className="font-mono font-semibold text-[#1D1D1F]">{session.email}</span>. Ask your SuperAdmin to add your email ID as the Class Teacher on a class folder.
          </p>
        </div>
      ) : (
        <>
          {/* Class Folders Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {classes.map((cls) => {
              const isSelected = activeFolder?.id === cls.id;
              const count = students.filter((s) => s.classId === cls.id).length;
              return (
                <div
                  key={cls.id}
                  onClick={() => setSelectedClassId(cls.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === 'Enter' && setSelectedClassId(cls.id)}
                  className={`cursor-pointer p-5 rounded-3xl border transition-all flex flex-col justify-between gap-4 ${
                    isSelected
                      ? 'bg-[#1D1D1F] text-white border-[#1D1D1F] shadow-[0_12px_30px_rgba(0,0,0,0.12)]'
                      : 'bg-white text-[#1D1D1F] border-black/[0.06] hover:border-black/20 shadow-[0_4px_20px_rgba(0,0,0,0.03)]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span
                        className={`text-[10px] font-semibold uppercase tracking-wider block ${
                          isSelected ? 'text-sky-400' : 'text-[#0071E3]'
                        }`}
                      >
                        📁 Class Folder
                      </span>
                      <h3 className="text-lg font-semibold mt-0.5 truncate">
                        {cls.className} — {cls.sectionName}
                      </h3>
                      <p className={`text-[11px] truncate mt-0.5 ${isSelected ? 'text-white/70' : 'text-[#6E6E73]'}`}>
                        {cls.classTeacher || 'Unassigned'} &bull; {cls.room}
                      </p>
                      {cls.classTeacherEmail && (
                        <p className={`text-[10px] font-mono truncate mt-0.5 ${isSelected ? 'text-white/55' : 'text-[#86868B]'}`}>
                          {cls.classTeacherEmail}
                        </p>
                      )}
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0 ${
                        isSelected ? 'bg-white/15 text-white' : 'bg-[#F5F5F7] text-[#1D1D1F]'
                      }`}
                    >
                      {count}
                    </span>
                  </div>

                  {canManageFolders && (
                    <div
                      className={`flex items-center gap-2 pt-3 border-t ${
                        isSelected ? 'border-white/10' : 'border-black/[0.05]'
                      }`}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setRenamingClass(cls);
                          setClassForm({
                            className: cls.className,
                            sectionName: cls.sectionName,
                            classTeacher: cls.classTeacher,
                            classTeacherEmail: cls.classTeacherEmail || '',
                            room: cls.room,
                            capacity: cls.capacity,
                          });
                        }}
                        className={`flex-1 py-1.5 rounded-full text-[11px] font-medium transition-colors ${
                          isSelected
                            ? 'bg-white/15 hover:bg-white/25 text-white'
                            : 'bg-[#F5F5F7] hover:bg-black/[0.08] text-[#1D1D1F]'
                        }`}
                      >
                        Edit / Assign
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteClass(cls)}
                        className={`px-3 py-1.5 rounded-full text-[11px] font-medium transition-colors ${
                          isSelected
                            ? 'bg-rose-500/20 text-rose-200 hover:bg-rose-500/35'
                            : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                        }`}
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Open Class Folder Workspace */}
          {activeFolder && (
            <div className="bg-white rounded-[28px] border border-black/[0.06] shadow-[0_8px_30px_rgba(0,0,0,0.04)] overflow-hidden">
              {/* Folder Header + Horizontal Scrollable Segmented Tabs for Mobile */}
              <div className="p-5 sm:p-7 border-b border-black/[0.05] space-y-5">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <h2 className="text-xl sm:text-2xl font-semibold text-[#1D1D1F] tracking-tight">
                      {activeFolder.className} — Section {activeFolder.sectionName}
                    </h2>
                    <p className="text-xs text-[#6E6E73] mt-0.5">
                      Class Teacher: <strong className="text-[#1D1D1F]">{activeFolder.classTeacher}</strong>
                      {activeFolder.classTeacherEmail ? ` (${activeFolder.classTeacherEmail})` : ''} &bull; {activeFolder.room}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowEnrollModal(true)}
                      className="px-4 py-2 rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white text-xs font-semibold shadow-2xs"
                    >
                      + Add Student 1-by-1
                    </button>
                    <Link
                      href={`/admin/students/import?className=${encodeURIComponent(activeFolder.className)}&sectionName=${encodeURIComponent(activeFolder.sectionName)}`}
                      className="px-4 py-2 rounded-full bg-[#F5F5F7] hover:bg-black/[0.08] text-[#1D1D1F] text-xs font-semibold"
                    >
                      📥 Bulk Upload CSV
                    </Link>
                  </div>
                </div>

                {/* Apple Segmented Tabs (Mobile Scrollable) */}
                <div className="flex items-center gap-1 p-1 bg-[#F5F5F7] rounded-2xl overflow-x-auto no-scrollbar">
                  {[
                    { id: 'students', label: `Students & Fees (${folderStudents.length})` },
                    { id: 'attendance', label: 'Attendance' },
                    { id: 'admit_cards', label: `Admit Cards (${folderAdmitCards.length})` },
                    { id: 'results', label: `Results (${folderResults.length})` },
                    { id: 'timetable', label: 'Timetable' },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id as FolderTab)}
                      className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                        activeTab === tab.id
                          ? 'bg-white text-[#1D1D1F] shadow-2xs'
                          : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* TAB 1: STUDENTS & FEES */}
              {activeTab === 'students' && (
                <div className="p-5 sm:p-7">
                  {folderStudents.length === 0 ? (
                    <div className="py-12 text-center space-y-3">
                      <p className="text-sm text-[#6E6E73]">
                        No students enrolled in {activeFolder.className} — {activeFolder.sectionName} yet.
                      </p>
                      <button
                        type="button"
                        onClick={() => setShowEnrollModal(true)}
                        className="px-4 py-2 rounded-full bg-[#0071E3] text-white text-xs font-semibold"
                      >
                        + Enroll First Student
                      </button>
                    </div>
                  ) : (
                    <>
                      {/* Mobile Card List (< md) */}
                      <div className="md:hidden space-y-3">
                        {folderStudents.map((stu) => {
                          const fee = getStudentFeeStats(stu.studentId);
                          return (
                            <div
                              key={stu.studentId}
                              className="p-4 rounded-2xl bg-[#F5F5F7]/70 border border-black/[0.05] space-y-3"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <p className="text-sm font-semibold text-[#1D1D1F]">
                                    {stu.firstName} {stu.lastName}
                                  </p>
                                  <p className="text-[11px] font-mono text-[#0071E3] font-semibold">
                                    {stu.studentId} &bull; Roll #{stu.rollNo}
                                  </p>
                                </div>
                                <code className="px-2 py-0.5 rounded-lg bg-white border border-black/[0.06] font-mono text-[11px] font-semibold">
                                  {session.role === 'superadmin' || session.role === 'admin' ? stu.portalPassword || 'Mcs@2026' : '••••••••'}
                                </code>
                              </div>

                              <div className="text-xs text-[#6E6E73] space-y-1">
                                <p>
                                  Father: <span className="text-[#1D1D1F] font-medium">{stu.fatherName || stu.guardianName}</span>
                                  {stu.motherName ? ` • Mother: ${stu.motherName}` : ''}
                                </p>
                                <p>Mobile: {stu.guardianPhone} &bull; Attendance: {stu.attendanceRate}%</p>
                              </div>

                              <div className="flex items-center justify-between pt-2 border-t border-black/[0.06]">
                                <div className="text-xs tabular-nums">
                                  <span className="text-emerald-600 font-semibold">Paid ₹{fee.paid.toLocaleString('en-IN')}</span>
                                  <span className={`ml-2 font-semibold ${fee.due > 0 ? 'text-rose-600' : 'text-[#6E6E73]'}`}>
                                    Due ₹{fee.due.toLocaleString('en-IN')}
                                  </span>
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setEditingStudentInfo(stu)}
                                    className="px-3 py-1.5 rounded-full bg-white border border-black/[0.08] text-xs font-semibold text-[#1D1D1F]"
                                  >
                                    Edit Info
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setFeeStudent(stu)}
                                    className="px-3 py-1.5 rounded-full bg-[#0071E3] text-xs font-semibold text-white"
                                  >
                                    Fees
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Desktop Table (>= md) */}
                      <div className="hidden md:block overflow-x-auto -mx-5 sm:-mx-7">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-[#F5F5F7] text-[#6E6E73] font-semibold uppercase tracking-wider text-[10px]">
                            <tr>
                              <th className="py-3 px-6">Student ID &amp; Roll</th>
                              <th className="py-3 px-4">Student &amp; Password</th>
                              <th className="py-3 px-4">Parents &amp; Address</th>
                              <th className="py-3 px-4">Attendance</th>
                              <th className="py-3 px-4">Fee Summary</th>
                              <th className="py-3 px-6 text-right">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-black/[0.05]">
                            {folderStudents.map((stu) => {
                              const fee = getStudentFeeStats(stu.studentId);
                              return (
                                <tr key={stu.studentId} className="hover:bg-[#F5F5F7]/50 transition-colors">
                                  <td className="py-3.5 px-6">
                                    <p className="font-mono font-semibold text-[#0071E3]">{stu.studentId}</p>
                                    <p className="text-[11px] text-[#6E6E73]">Roll #{stu.rollNo}</p>
                                  </td>
                                  <td className="py-3.5 px-4">
                                    <p className="font-semibold text-[#1D1D1F]">
                                      {stu.firstName} {stu.lastName}
                                    </p>
                                    <p className="text-[11px] text-[#6E6E73] mt-0.5">
                                      Pwd:{' '}
                                      <code className="px-1.5 py-0.5 rounded bg-[#F5F5F7] font-mono text-[#1D1D1F]">
                                        {session.role === 'superadmin' || session.role === 'admin' ? stu.portalPassword || 'Mcs@2026' : '••••••••'}
                                      </code>
                                    </p>
                                  </td>
                                  <td className="py-3.5 px-4 max-w-xs">
                                    <p className="font-medium text-[#1D1D1F]">
                                      F: {stu.fatherName || stu.guardianName}
                                      {stu.motherName ? ` / M: ${stu.motherName}` : ''}
                                    </p>
                                    <p className="text-[11px] text-[#6E6E73] truncate">
                                      {stu.guardianPhone} &bull; {stu.address || 'Campus City'}
                                    </p>
                                  </td>
                                  <td className="py-3.5 px-4 font-mono font-semibold text-[#1D1D1F] tabular-nums">
                                    {stu.attendanceRate}%
                                  </td>
                                  <td className="py-3.5 px-4 tabular-nums">
                                    <p className="text-emerald-600 font-semibold">
                                      Paid: ₹{fee.paid.toLocaleString('en-IN')}
                                    </p>
                                    <p className={`text-[11px] font-semibold ${fee.due > 0 ? 'text-rose-600' : 'text-[#6E6E73]'}`}>
                                      Due: ₹{fee.due.toLocaleString('en-IN')}
                                    </p>
                                  </td>
                                  <td className="py-3.5 px-6 text-right space-x-1.5">
                                    <button
                                      type="button"
                                      onClick={() => setEditingStudentInfo(stu)}
                                      className="px-3 py-1.5 rounded-full bg-[#F5F5F7] hover:bg-black/[0.09] text-[#1D1D1F] font-semibold text-[11px]"
                                    >
                                      Edit Info
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setFeeStudent(stu)}
                                      className="px-3 py-1.5 rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white font-semibold text-[11px]"
                                    >
                                      Edit Fees
                                    </button>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* TAB 2: DAILY ATTENDANCE REGISTER */}
              {activeTab === 'attendance' && (
                <div className="p-5 sm:p-7 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="text-xs font-semibold text-[#1D1D1F]">Date:</label>
                      <input
                        type="date"
                        value={attendanceDate}
                        onChange={(e) => setAttendanceDate(e.target.value)}
                        className="px-3.5 py-2 rounded-xl border border-black/10 bg-[#F5F5F7] text-xs font-semibold"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleMarkAll('Present')}
                        className="px-3.5 py-2 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-semibold"
                      >
                        Mark All Present
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMarkAll('Holiday')}
                        className="px-3.5 py-2 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-xs font-semibold"
                      >
                        Mark Holiday
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveAttendance}
                        disabled={folderStudents.length === 0}
                        className="px-5 py-2 rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white text-xs font-semibold shadow-2xs disabled:opacity-50"
                      >
                        Save Attendance
                      </button>
                    </div>
                  </div>

                  {folderStudents.length === 0 ? (
                    <p className="text-sm text-[#6E6E73] py-8 text-center">
                      Add students to mark attendance for this class.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {folderStudents.map((stu) => {
                        const currentStatus = attendanceMap[stu.studentId] || 'Present';
                        return (
                          <div
                            key={stu.studentId}
                            className="p-4 rounded-2xl bg-[#F5F5F7]/80 border border-black/[0.05] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <div>
                              <p className="text-sm font-semibold text-[#1D1D1F]">
                                {stu.firstName} {stu.lastName}
                              </p>
                              <p className="text-[11px] text-[#6E6E73] font-mono">
                                {stu.studentId} &bull; Roll #{stu.rollNo} &bull; Overall {stu.attendanceRate}%
                              </p>
                            </div>
                            <div className="grid grid-cols-3 gap-1.5 shrink-0">
                              {(['Present', 'Absent', 'Holiday'] as const).map((st) => (
                                <button
                                  key={st}
                                  type="button"
                                  onClick={() =>
                                    setAttendanceMap((prev) => ({ ...prev, [stu.studentId]: st }))
                                  }
                                  className={`px-3 py-1.5 rounded-xl text-[11px] font-semibold transition-all ${
                                    currentStatus === st
                                      ? st === 'Present'
                                        ? 'bg-emerald-600 text-white'
                                        : st === 'Absent'
                                        ? 'bg-rose-600 text-white'
                                        : 'bg-amber-500 text-white'
                                      : 'bg-white text-[#6E6E73] border border-black/[0.06]'
                                  }`}
                                >
                                  {st}
                                </button>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: ADMIT CARDS (PUBLIC / PRIVATE) */}
              {activeTab === 'admit_cards' && (
                <div className="p-5 sm:p-7 space-y-6">
                  {/* Existing Class Admit Cards */}
                  {folderAdmitCards.length > 0 && (
                    <div className="space-y-3">
                      <h3 className="text-sm font-semibold text-[#1D1D1F]">
                        Class Admit Cards ({folderAdmitCards.length})
                      </h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {folderAdmitCards.map((card) => (
                          <div
                            key={card.id}
                            className="p-5 rounded-2xl bg-[#F5F5F7]/80 border border-black/[0.06] space-y-3"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <span
                                  className={`inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                                    card.published
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : 'bg-slate-200 text-slate-700'
                                  }`}
                                >
                                  {card.published ? '🌐 Public in Student Portal' : '🔒 Private Draft'}
                                </span>
                                <h4 className="text-base font-semibold text-[#1D1D1F] mt-1">
                                  {card.examTitle}
                                </h4>
                                <p className="text-xs text-[#6E6E73]">
                                  {card.startDate} to {card.endDate} &bull; {card.schedule.length} papers
                                </p>
                              </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-black/[0.06]">
                              <button
                                type="button"
                                onClick={() => {
                                  SchoolStore.toggleAdmitCardPublish(card.id, !card.published);
                                  showToast(
                                    'ok',
                                    !card.published
                                      ? `Admit card "${card.examTitle}" is now PUBLIC for all students in this class.`
                                      : `Admit card "${card.examTitle}" set to PRIVATE.`
                                  );
                                  syncData();
                                }}
                                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold ${
                                  card.published
                                    ? 'bg-amber-100 text-amber-900'
                                    : 'bg-emerald-600 text-white'
                                }`}
                              >
                                {card.published ? 'Make Private' : 'Publish Public'}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingAdmitId(card.id);
                                  setAdmitForm({
                                    examTitle: card.examTitle,
                                    examSession: card.examSession,
                                    startDate: card.startDate,
                                    endDate: card.endDate,
                                    examCenter: card.examCenter,
                                    reportingTime: card.reportingTime,
                                    instructions: card.instructions,
                                    published: card.published,
                                    schedule: card.schedule,
                                  });
                                }}
                                className="px-3.5 py-1.5 rounded-full bg-white border border-black/[0.08] text-xs font-semibold"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  SchoolStore.deleteAdmitCard(card.id);
                                  syncData();
                                }}
                                className="px-3 py-1.5 rounded-full bg-rose-50 text-rose-700 text-xs font-semibold"
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Create / Update Admit Card Form */}
                  <form onSubmit={handleSaveAdmitCard} className="p-5 rounded-3xl bg-[#F5F5F7]/70 border border-black/[0.06] space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-[#1D1D1F]">
                        {editingAdmitId ? 'Edit Exam Admit Card' : 'Create Exam Admit Card for Class'}
                      </h3>
                      <label className="inline-flex items-center gap-2 cursor-pointer px-3.5 py-1.5 rounded-full bg-white border border-black/[0.08] text-xs font-semibold">
                        <input
                          type="checkbox"
                          checked={admitForm.published}
                          onChange={(e) => setAdmitForm({ ...admitForm, published: e.target.checked })}
                        />
                        <span>{admitForm.published ? '🌐 Public (Show in Student Portal)' : '🔒 Private Draft'}</span>
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-[#6E6E73] mb-1">Exam Name *</label>
                        <input
                          required
                          value={admitForm.examTitle}
                          onChange={(e) => setAdmitForm({ ...admitForm, examTitle: e.target.value })}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-white text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#6E6E73] mb-1">Start Date</label>
                        <input
                          type="date"
                          value={admitForm.startDate}
                          onChange={(e) => setAdmitForm({ ...admitForm, startDate: e.target.value })}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-white text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#6E6E73] mb-1">End Date</label>
                        <input
                          type="date"
                          value={admitForm.endDate}
                          onChange={(e) => setAdmitForm({ ...admitForm, endDate: e.target.value })}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-white text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#6E6E73] mb-1">Exam Center / Hall</label>
                        <input
                          value={admitForm.examCenter}
                          onChange={(e) => setAdmitForm({ ...admitForm, examCenter: e.target.value })}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-white text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#6E6E73] mb-1">Reporting Time</label>
                        <input
                          value={admitForm.reportingTime}
                          onChange={(e) => setAdmitForm({ ...admitForm, reportingTime: e.target.value })}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-white text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#6E6E73] mb-1">Instructions</label>
                        <input
                          value={admitForm.instructions}
                          onChange={(e) => setAdmitForm({ ...admitForm, instructions: e.target.value })}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-white text-xs"
                        />
                      </div>
                    </div>

                    {/* Subject Schedule */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-[#6E6E73]">Exam Datesheet</span>
                        <button
                          type="button"
                          onClick={() =>
                            setAdmitForm({
                              ...admitForm,
                              schedule: [
                                ...admitForm.schedule,
                                { date: admitForm.startDate, subject: '', time: '09:00 AM – 12:00 PM' },
                              ],
                            })
                          }
                          className="text-xs font-semibold text-[#0071E3] hover:underline"
                        >
                          + Add Subject Paper
                        </button>
                      </div>
                      {admitForm.schedule.map((row, idx) => (
                        <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                          <input
                            type="date"
                            value={row.date}
                            onChange={(e) => {
                              const next = [...admitForm.schedule];
                              next[idx] = { ...next[idx], date: e.target.value };
                              setAdmitForm({ ...admitForm, schedule: next });
                            }}
                            className="sm:col-span-3 px-3 py-2 rounded-xl border border-black/10 bg-white text-xs"
                          />
                          <input
                            placeholder="Subject (e.g. Mathematics)"
                            value={row.subject}
                            onChange={(e) => {
                              const next = [...admitForm.schedule];
                              next[idx] = { ...next[idx], subject: e.target.value };
                              setAdmitForm({ ...admitForm, schedule: next });
                            }}
                            className="sm:col-span-5 px-3 py-2 rounded-xl border border-black/10 bg-white text-xs"
                          />
                          <input
                            placeholder="09:00 AM – 12:00 PM"
                            value={row.time}
                            onChange={(e) => {
                              const next = [...admitForm.schedule];
                              next[idx] = { ...next[idx], time: e.target.value };
                              setAdmitForm({ ...admitForm, schedule: next });
                            }}
                            className="sm:col-span-3 px-3 py-2 rounded-xl border border-black/10 bg-white text-xs"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setAdmitForm({
                                ...admitForm,
                                schedule: admitForm.schedule.filter((_, i) => i !== idx),
                              })
                            }
                            className="sm:col-span-1 px-2 py-2 rounded-xl bg-rose-50 text-rose-600 text-xs font-bold"
                          >
                            ✕
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="flex justify-end gap-2">
                      {editingAdmitId && (
                        <button
                          type="button"
                          onClick={() => setEditingAdmitId(null)}
                          className="px-4 py-2 rounded-full bg-white text-xs font-semibold text-[#6E6E73]"
                        >
                          Cancel Edit
                        </button>
                      )}
                      <button
                        type="submit"
                        className="px-5 py-2.5 rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white text-xs font-semibold"
                      >
                        {editingAdmitId ? 'Update Admit Card' : 'Save Admit Card'}
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* TAB 4: RESULTS (PUBLIC / PRIVATE) */}
              {activeTab === 'results' && (
                <div className="p-5 sm:p-7 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="text-xs font-semibold text-[#1D1D1F]">Term:</label>
                      <input
                        value={resultTerm}
                        onChange={(e) => setResultTerm(e.target.value)}
                        className="px-3.5 py-2 rounded-xl border border-black/10 bg-[#F5F5F7] text-xs font-semibold min-w-[220px]"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {folderStudents.length > 0 && (
                        <button
                          type="button"
                          onClick={() => openStudentResultEditor(folderStudents[0])}
                          className="px-4 py-2 rounded-full bg-[#0071E3] text-white text-xs font-semibold"
                        >
                          + Add Result (One by One)
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowBulkResultUpload(!showBulkResultUpload)}
                        className="px-4 py-2 rounded-full bg-[#1D1D1F] text-white text-xs font-semibold"
                      >
                        📄 Bulk Upload Results (CSV)
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadSampleResultCsv}
                        className="px-4 py-2 rounded-full bg-[#F5F5F7] border border-black/10 text-[#1D1D1F] text-xs font-semibold"
                      >
                        ⬇️ Download Example CSV
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          SchoolStore.toggleClassResultsPublish(activeFolder.id, true, resultTerm);
                          showToast('ok', `Published all "${resultTerm}" results to Student Portal.`);
                          syncData();
                        }}
                        className="px-4 py-2 rounded-full bg-emerald-600 text-white text-xs font-semibold"
                      >
                        🌐 Publish All (Public)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          SchoolStore.toggleClassResultsPublish(activeFolder.id, false, resultTerm);
                          showToast('ok', `Set all "${resultTerm}" results to Private.`);
                          syncData();
                        }}
                        className="px-4 py-2 rounded-full bg-slate-200 text-slate-800 text-xs font-semibold"
                      >
                        🔒 Set All Private
                      </button>
                    </div>
                  </div>

                  {showBulkResultUpload && (
                    <div className="p-5 rounded-2xl bg-[#F5F5F7] border border-black/[0.08] space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <h4 className="text-sm font-semibold text-[#1D1D1F]">
                            Bulk Upload Results via CSV ({resultTerm})
                          </h4>
                          <p className="text-xs text-[#6E6E73]">
                            Upload a <code>.csv</code> file or paste rows below. Multiple subjects per student are grouped automatically by <code>studentId</code> (or <code>rollNo</code>).
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={handleDownloadSampleResultCsv}
                          className="px-3.5 py-1.5 rounded-full bg-white border border-black/10 text-xs font-semibold text-[#0071E3] shrink-0"
                        >
                          ⬇️ Download Example CSV
                        </button>
                      </div>

                      <div className="p-3 rounded-xl bg-white border border-black/[0.06] overflow-x-auto">
                        <p className="text-[11px] font-semibold text-[#6E6E73] mb-1">
                          Example CSV Format:
                        </p>
                        <pre className="text-[11px] font-mono text-[#1D1D1F] whitespace-pre leading-relaxed">
                          {SAMPLE_RESULT_CSV}
                        </pre>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <label className="px-4 py-2 rounded-full bg-white border border-black/10 text-xs font-semibold text-[#1D1D1F] cursor-pointer hover:bg-black/[0.03]">
                          Choose .csv File
                          <input
                            type="file"
                            accept=".csv,text/csv"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              const reader = new FileReader();
                              reader.onload = () => {
                                setBulkResultCsv(String(reader.result || ''));
                              };
                              reader.readAsText(file);
                            }}
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => setBulkResultCsv(SAMPLE_RESULT_CSV)}
                          className="text-xs font-semibold text-[#0071E3] hover:underline"
                        >
                          Load Example into Box
                        </button>
                      </div>

                      <textarea
                        rows={5}
                        value={bulkResultCsv}
                        onChange={(e) => setBulkResultCsv(e.target.value)}
                        placeholder="Paste CSV rows here..."
                        className="w-full p-3 rounded-xl border border-black/10 bg-white font-mono text-xs outline-none"
                      />

                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setShowBulkResultUpload(false)}
                          className="px-4 py-2 rounded-full bg-white border border-black/10 text-xs font-semibold text-[#6E6E73]"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => handleBulkResultImport(bulkResultCsv)}
                          className="px-5 py-2 rounded-full bg-[#0071E3] text-white text-xs font-semibold"
                        >
                          Import Bulk Results
                        </button>
                      </div>
                    </div>
                  )}

                  {folderStudents.length === 0 ? (
                    <div className="py-8 text-center space-y-3">
                      <p className="text-sm text-[#6E6E73]">
                        No students in this folder yet. Add students in the <strong>Students</strong> tab first to enter marks one by one, or use <strong>Bulk Upload Results (CSV)</strong> above.
                      </p>
                      <button
                        type="button"
                        onClick={() => setActiveTab('students')}
                        className="px-4 py-2 rounded-full bg-[#0071E3] text-white text-xs font-semibold"
                      >
                        + Go to Students Tab
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {folderStudents.map((stu) => {
                        const res = folderResults.find(
                          (r) => r.studentId === stu.studentId && r.termTitle === resultTerm
                        );
                        return (
                          <div
                            key={stu.studentId}
                            className="p-4 rounded-2xl bg-[#F5F5F7]/80 border border-black/[0.05] flex flex-col justify-between gap-3"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <p className="text-sm font-semibold text-[#1D1D1F]">
                                  {stu.firstName} {stu.lastName}
                                </p>
                                <p className="text-[11px] font-mono text-[#6E6E73]">
                                  {stu.studentId} &bull; Roll #{stu.rollNo}
                                </p>
                              </div>
                              {res ? (
                                <span
                                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                                    res.published
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : 'bg-slate-200 text-slate-700'
                                  }`}
                                >
                                  {res.published ? '🌐 Public' : '🔒 Private'}
                                </span>
                              ) : (
                                <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 text-[10px] font-semibold">
                                  Marks Pending
                                </span>
                              )}
                            </div>

                            {res && (
                              <p className="text-xs text-[#1D1D1F] font-medium">
                                Score: <strong>{res.totalObtained}/{res.totalMax}</strong> ({res.percentage} &bull; Grade {res.overallGrade})
                              </p>
                            )}

                            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-black/[0.05]">
                              <button
                                type="button"
                                onClick={() => openStudentResultEditor(stu)}
                                className="px-3.5 py-1.5 rounded-full bg-[#0071E3] text-white text-xs font-semibold"
                              >
                                {res ? 'Edit Marks' : '+ Enter Marks'}
                              </button>
                              {res && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    SchoolStore.toggleResultPublish(res.id, !res.published);
                                    syncData();
                                  }}
                                  className="px-3.5 py-1.5 rounded-full bg-white border border-black/[0.08] text-xs font-semibold"
                                >
                                  {res.published ? 'Make Private' : 'Publish Public'}
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 5: TIMETABLE */}
              {activeTab === 'timetable' && (
                <div className="p-5 sm:p-7 space-y-6">
                  <form onSubmit={handleAddSlot} className="grid grid-cols-1 sm:grid-cols-6 gap-2.5 p-4 rounded-2xl bg-[#F5F5F7]">
                    <select
                      value={newSlot.weekday}
                      onChange={(e) => setNewSlot({ ...newSlot, weekday: e.target.value as any })}
                      className="px-3 py-2 rounded-xl border border-black/10 bg-white text-xs font-medium"
                    >
                      {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((d) => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={1}
                      max={8}
                      value={newSlot.period}
                      onChange={(e) => setNewSlot({ ...newSlot, period: Number(e.target.value) })}
                      placeholder="Period"
                      className="px-3 py-2 rounded-xl border border-black/10 bg-white text-xs"
                    />
                    <input
                      value={newSlot.timeSlot}
                      onChange={(e) => setNewSlot({ ...newSlot, timeSlot: e.target.value })}
                      placeholder="08:30 - 09:15"
                      className="px-3 py-2 rounded-xl border border-black/10 bg-white text-xs"
                    />
                    <input
                      required
                      value={newSlot.subject}
                      onChange={(e) => setNewSlot({ ...newSlot, subject: e.target.value })}
                      placeholder="Subject"
                      className="px-3 py-2 rounded-xl border border-black/10 bg-white text-xs"
                    />
                    <input
                      value={newSlot.teacher}
                      onChange={(e) => setNewSlot({ ...newSlot, teacher: e.target.value })}
                      placeholder="Teacher Name"
                      className="px-3 py-2 rounded-xl border border-black/10 bg-white text-xs"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-[#0071E3] text-white text-xs font-semibold"
                    >
                      + Add Period
                    </button>
                  </form>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {folderTimetable.length === 0 ? (
                      <p className="text-xs text-[#6E6E73] col-span-full py-4">No timetable slots yet.</p>
                    ) : (
                      folderTimetable.map((slot) => (
                        <div key={slot.id} className="p-4 rounded-2xl bg-[#F5F5F7]/80 border border-black/[0.05] flex items-center justify-between gap-3">
                          <div>
                            <p className="text-xs font-semibold text-[#1D1D1F]">{slot.subject}</p>
                            <p className="text-[11px] text-[#6E6E73]">
                              {slot.weekday} • P{slot.period} ({slot.timeSlot})
                            </p>
                            <p className="text-[11px] text-[#6E6E73]">{slot.teacher} &bull; {slot.room}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              SchoolStore.deleteTimetableEntry(slot.id);
                              syncData();
                            }}
                            className="text-rose-600 text-xs font-semibold px-2 py-1"
                          >
                            ✕
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* CREATE / EDIT CLASS FOLDER MODAL (WITH CLASS TEACHER EMAIL ID) */}
      {(showCreateClass || renamingClass) && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-black/[0.06] pb-3">
              <h2 className="text-lg font-semibold text-[#1D1D1F]">
                {renamingClass ? 'Edit Class Folder & Teacher' : 'Create Class Folder'}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setShowCreateClass(false);
                  setRenamingClass(null);
                }}
                className="w-8 h-8 rounded-full bg-[#F5F5F7] text-[#6E6E73] text-sm font-semibold"
              >
                ✕
              </button>
            </div>
            <form onSubmit={renamingClass ? handleRenameClass : handleCreateClass} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#6E6E73] mb-1">Class Name *</label>
                  <input
                    required
                    placeholder="e.g. Class 6"
                    value={classForm.className}
                    onChange={(e) => setClassForm({ ...classForm, className: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#6E6E73] mb-1">Section *</label>
                  <input
                    required
                    placeholder="A"
                    value={classForm.sectionName}
                    onChange={(e) => setClassForm({ ...classForm, sectionName: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7]"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-[#6E6E73] mb-1">Class Teacher Name *</label>
                <input
                  required
                  placeholder="e.g. Priyanka Sen"
                  value={classForm.classTeacher}
                  onChange={(e) => setClassForm({ ...classForm, classTeacher: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#6E6E73] mb-1">Class Teacher Email ID *</label>
                <input
                  required
                  type="email"
                  placeholder="teacher@publicschool.example.org"
                  value={classForm.classTeacherEmail}
                  onChange={(e) => setClassForm({ ...classForm, classTeacherEmail: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7] font-mono"
                />
                <p className="text-[11px] text-[#6E6E73] mt-1">
                  Teacher signing in with this email will see only their assigned folder(s).
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#6E6E73] mb-1">Room</label>
                  <input
                    placeholder="Room 202"
                    value={classForm.room}
                    onChange={(e) => setClassForm({ ...classForm, room: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#6E6E73] mb-1">Capacity</label>
                  <input
                    type="number"
                    value={classForm.capacity}
                    onChange={(e) => setClassForm({ ...classForm, capacity: Number(e.target.value) })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7]"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-black/[0.06]">
                <button
                  type="button"
                  onClick={() => {
                    setShowCreateClass(false);
                    setRenamingClass(null);
                  }}
                  className="px-4 py-2 rounded-full bg-[#F5F5F7] font-semibold"
                >
                  Cancel
                </button>
                <button type="submit" className="px-5 py-2 rounded-full bg-[#0071E3] text-white font-semibold">
                  {renamingClass ? 'Save Folder' : 'Create Folder'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 1-BY-1 STUDENT ADMISSION MODAL */}
      {showEnrollModal && activeFolder && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl space-y-4 my-8 max-h-[92vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-black/[0.06] pb-3">
              <div>
                <h2 className="text-lg font-semibold text-[#1D1D1F]">
                  Enroll Student — {activeFolder.className} ({activeFolder.sectionName})
                </h2>
                <p className="text-xs text-[#6E6E73]">
                  Auto-generates unique <code className="font-mono font-semibold">MCS-{new Date().getFullYear()}-XXX</code> ID &amp; random password.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowEnrollModal(false)}
                className="w-8 h-8 rounded-full bg-[#F5F5F7] text-[#6E6E73] text-sm font-semibold"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleEnrollOneByOne} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-[#6E6E73] mb-1">First Name *</label>
                  <input required value={enrollForm.firstName} onChange={(e) => setEnrollForm({ ...enrollForm, firstName: e.target.value })} className="w-full px-3 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7]" />
                </div>
                <div>
                  <label className="block font-semibold text-[#6E6E73] mb-1">Last Name *</label>
                  <input required value={enrollForm.lastName} onChange={(e) => setEnrollForm({ ...enrollForm, lastName: e.target.value })} className="w-full px-3 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7]" />
                </div>
                <div>
                  <label className="block font-semibold text-[#6E6E73] mb-1">Roll No.</label>
                  <input type="number" min={1} value={enrollForm.rollNo} onChange={(e) => setEnrollForm({ ...enrollForm, rollNo: Number(e.target.value) })} className="w-full px-3 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7]" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#6E6E73] mb-1">Father&apos;s Name *</label>
                  <input required value={enrollForm.fatherName} onChange={(e) => setEnrollForm({ ...enrollForm, fatherName: e.target.value })} className="w-full px-3 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7]" />
                </div>
                <div>
                  <label className="block font-semibold text-[#6E6E73] mb-1">Mother&apos;s Name *</label>
                  <input required value={enrollForm.motherName} onChange={(e) => setEnrollForm({ ...enrollForm, motherName: e.target.value })} className="w-full px-3 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7]" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-[#6E6E73] mb-1">Mobile *</label>
                  <input required value={enrollForm.guardianPhone} onChange={(e) => setEnrollForm({ ...enrollForm, guardianPhone: e.target.value })} className="w-full px-3 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7]" />
                </div>
                <div>
                  <label className="block font-semibold text-[#6E6E73] mb-1">DOB</label>
                  <input type="date" value={enrollForm.dob} onChange={(e) => setEnrollForm({ ...enrollForm, dob: e.target.value })} className="w-full px-3 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7]" />
                </div>
                <div>
                  <label className="block font-semibold text-[#6E6E73] mb-1">Gender</label>
                  <select value={enrollForm.gender} onChange={(e) => setEnrollForm({ ...enrollForm, gender: e.target.value })} className="w-full px-3 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7]">
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-semibold text-[#6E6E73] mb-1">Residential Address *</label>
                <input required value={enrollForm.address} onChange={(e) => setEnrollForm({ ...enrollForm, address: e.target.value })} className="w-full px-3 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7]" />
              </div>
              <div className="p-4 rounded-2xl bg-[#F5F5F7] grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#6E6E73] mb-1">Tuition (₹)</label>
                  <input type="number" min={0} value={enrollForm.tuitionFee} onChange={(e) => setEnrollForm({ ...enrollForm, tuitionFee: Number(e.target.value) })} className="w-full px-3 py-2 rounded-xl border border-black/10 bg-white" />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#6E6E73] mb-1">Bus Fee (₹)</label>
                  <input type="number" min={0} value={enrollForm.busCharges} onChange={(e) => setEnrollForm({ ...enrollForm, busCharges: Number(e.target.value) })} className="w-full px-3 py-2 rounded-xl border border-black/10 bg-white" />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#6E6E73] mb-1">Other (₹)</label>
                  <input type="number" min={0} value={enrollForm.otherCharges} onChange={(e) => setEnrollForm({ ...enrollForm, otherCharges: Number(e.target.value) })} className="w-full px-3 py-2 rounded-xl border border-black/10 bg-white" />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-emerald-700 mb-1">Paid Now (₹)</label>
                  <input type="number" min={0} value={enrollForm.paidAmount} onChange={(e) => setEnrollForm({ ...enrollForm, paidAmount: Number(e.target.value) })} className="w-full px-3 py-2 rounded-xl border border-emerald-300 bg-white font-semibold" />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowEnrollModal(false)} className="px-4 py-2 rounded-full bg-[#F5F5F7] font-semibold">
                  Cancel
                </button>
                <button type="submit" className="px-6 py-2.5 rounded-full bg-[#0071E3] text-white font-semibold">
                  Done — Generate ID &amp; Password
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* STUDENT RESULT / MARKS MODAL */}
      {editingResultStudent && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl space-y-4 my-8 max-h-[92vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-black/[0.06] pb-3">
              <div>
                <h2 className="text-lg font-semibold text-[#1D1D1F]">
                  Marks &amp; Result — {editingResultStudent.firstName} {editingResultStudent.lastName}
                </h2>
                <p className="text-xs text-[#6E6E73]">
                  {resultTerm} &bull; {editingResultStudent.studentId}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingResultStudent(null)}
                className="w-8 h-8 rounded-full bg-[#F5F5F7] text-[#6E6E73] text-sm font-semibold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveStudentResult} className="space-y-4 text-xs">
              <div className="space-y-2">
                {resultForm.subjects.map((sub, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center bg-[#F5F5F7] p-2.5 rounded-2xl">
                    <input
                      value={sub.name}
                      onChange={(e) => {
                        const next = [...resultForm.subjects];
                        next[idx] = { ...next[idx], name: e.target.value };
                        setResultForm({ ...resultForm, subjects: next });
                      }}
                      placeholder="Subject"
                      className="col-span-5 px-2.5 py-2 rounded-xl bg-white border border-black/10 font-medium"
                    />
                    <input
                      type="number"
                      min={0}
                      value={sub.theory}
                      onChange={(e) => {
                        const next = [...resultForm.subjects];
                        next[idx] = { ...next[idx], theory: Number(e.target.value) };
                        setResultForm({ ...resultForm, subjects: next });
                      }}
                      placeholder="Theory"
                      className="col-span-2 px-2 py-2 rounded-xl bg-white border border-black/10 text-center"
                    />
                    <input
                      type="number"
                      min={0}
                      value={sub.practical}
                      onChange={(e) => {
                        const next = [...resultForm.subjects];
                        next[idx] = { ...next[idx], practical: Number(e.target.value) };
                        setResultForm({ ...resultForm, subjects: next });
                      }}
                      placeholder="Prac"
                      className="col-span-2 px-2 py-2 rounded-xl bg-white border border-black/10 text-center"
                    />
                    <input
                      type="number"
                      min={1}
                      value={sub.maxMarks}
                      onChange={(e) => {
                        const next = [...resultForm.subjects];
                        next[idx] = { ...next[idx], maxMarks: Number(e.target.value) };
                        setResultForm({ ...resultForm, subjects: next });
                      }}
                      placeholder="Max"
                      className="col-span-2 px-2 py-2 rounded-xl bg-white border border-black/10 text-center"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setResultForm({
                          ...resultForm,
                          subjects: resultForm.subjects.filter((_, i) => i !== idx),
                        })
                      }
                      className="col-span-1 text-rose-600 font-bold text-center"
                    >
                      ✕
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    setResultForm({
                      ...resultForm,
                      subjects: [
                        ...resultForm.subjects,
                        { code: 'SUB', name: 'New Subject', theory: 0, practical: 0, maxMarks: 100, grade: 'D' },
                      ],
                    })
                  }
                  className="text-xs font-semibold text-[#0071E3] hover:underline"
                >
                  + Add Subject
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#6E6E73] mb-1">Result Status</label>
                  <select
                    value={resultForm.resultStatus}
                    onChange={(e) => setResultForm({ ...resultForm, resultStatus: e.target.value as any })}
                    className="w-full px-3 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7]"
                  >
                    <option value="Promoted">Promoted</option>
                    <option value="Pass">Pass</option>
                    <option value="Needs Improvement">Needs Improvement</option>
                  </select>
                </div>
                <div className="flex items-end">
                  <label className="w-full flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#F5F5F7] cursor-pointer font-semibold">
                    <input
                      type="checkbox"
                      checked={resultForm.published}
                      onChange={(e) => setResultForm({ ...resultForm, published: e.target.checked })}
                    />
                    <span>{resultForm.published ? '🌐 Public in Student Portal' : '🔒 Private Draft'}</span>
                  </label>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[#6E6E73] mb-1">Teacher Remarks</label>
                <input
                  value={resultForm.remarks}
                  onChange={(e) => setResultForm({ ...resultForm, remarks: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-black/10 bg-[#F5F5F7]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setEditingResultStudent(null)} className="px-4 py-2 rounded-full bg-[#F5F5F7] font-semibold">
                  Cancel
                </button>
                <button type="submit" className="px-5 py-2.5 rounded-full bg-[#0071E3] text-white font-semibold">
                  Save Result
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* FEE EDITOR MODAL */}
      {feeStudent && (
        <StudentFeeModal student={feeStudent} onClose={() => setFeeStudent(null)} />
      )}

      {/* PERSONAL INFO EDITOR MODAL */}
      {editingStudentInfo && (
        <StudentEditModal
          student={editingStudentInfo}
          onClose={() => setEditingStudentInfo(null)}
          onSaved={() => {
            showToast('ok', `Updated personal details for ${editingStudentInfo.firstName}.`);
            syncData();
          }}
        />
      )}
    </div>
  );
}
