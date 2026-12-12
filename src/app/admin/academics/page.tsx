'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  SchoolStore,
  StoredClassSection,
  StoredStudent,
  StoredStudentResult,
} from '@/lib/store/schoolData';

export default function AdminAcademicsPage() {
  const [classes, setClasses] = useState<StoredClassSection[]>([]);
  const [students, setStudents] = useState<StoredStudent[]>([]);
  const [results, setResults] = useState<StoredStudentResult[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [selectedDate, setSelectedDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [attendanceMap, setAttendanceMap] = useState<
    Record<string, 'Present' | 'Absent' | 'Holiday'>
  >({});
  const [saveAlert, setSaveAlert] = useState<string | null>(null);

  const syncAll = () => {
    const sess = SchoolStore.getActiveAdminSession();
    const scopedClasses = SchoolStore.getClassesForUser(sess.role, sess.email);
    setClasses(scopedClasses);
    setStudents(SchoolStore.getStudents());
    setResults(SchoolStore.getResults());
    setSelectedClassId((prev) =>
      prev && scopedClasses.some((c) => c.id === prev) ? prev : scopedClasses[0]?.id || ''
    );
  };

  useEffect(() => {
    syncAll();
    const evs = [
      'mcs_admin_session_change',
      'mcs_store_mcs_classes',
      'mcs_store_mcs_students',
      'mcs_store_mcs_results',
      'mcs_store_mcs_attendance',
    ];
    evs.forEach((ev) => window.addEventListener(ev, syncAll));
    return () => evs.forEach((ev) => window.removeEventListener(ev, syncAll));
  }, []);

  const folderStudents = selectedClassId
    ? students.filter((s) => s.classId === selectedClassId)
    : [];
  const folderResults = selectedClassId
    ? results.filter((r) => r.classId === selectedClassId)
    : [];

  useEffect(() => {
    if (!selectedClassId) return;
    const saved = SchoolStore.getAttendanceForClassDate(selectedClassId, selectedDate);
    const savedByStu = new Map(saved.map((rec) => [rec.studentId, rec.status]));
    const next: Record<string, 'Present' | 'Absent' | 'Holiday'> = {};
    folderStudents.forEach((s) => {
      next[s.studentId] = savedByStu.get(s.studentId) || 'Present';
    });
    setAttendanceMap(next);
  }, [selectedClassId, selectedDate, students.length]);

  const handleSaveAttendance = () => {
    if (!selectedClassId || folderStudents.length === 0) return;
    const sess = SchoolStore.getActiveAdminSession();
    const entries = folderStudents.map((s) => ({
      studentId: s.studentId,
      status: attendanceMap[s.studentId] || 'Present',
    }));
    SchoolStore.saveClassAttendance(selectedClassId, selectedDate, entries, sess.email);
    setSaveAlert(`Saved attendance for ${entries.length} students on ${selectedDate}.`);
    setTimeout(() => setSaveAlert(null), 3500);
    syncAll();
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-fadeIn">
      <div className="bg-white p-6 rounded-3xl border border-black/[0.06] shadow-[0_4px_20px_rgba(0,0,0,0.03)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[#1D1D1F] tracking-tight">
            Attendance &amp; Published Results Overview
          </h1>
          <p className="text-xs text-[#6E6E73] mt-1">
            Live student attendance and examination grades synced from Class Folders.
          </p>
        </div>
        <Link
          href="/admin/classes"
          className="px-5 py-2.5 rounded-full bg-[#0071E3] text-white text-xs font-semibold self-start sm:self-auto"
        >
          Manage in Class Folders &rarr;
        </Link>
      </div>

      {saveAlert && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-900 text-xs font-semibold">
          ✓ {saveAlert}
        </div>
      )}

      {classes.length === 0 ? (
        <div className="bg-white rounded-3xl p-10 text-center border border-black/[0.06] space-y-3">
          <p className="text-base font-semibold text-[#1D1D1F]">No Class Folders Created Yet</p>
          <p className="text-xs text-[#6E6E73]">
            Create a class folder and enroll students first to mark attendance and publish exam results.
          </p>
          <Link
            href="/admin/classes"
            className="inline-flex px-5 py-2 rounded-full bg-[#0071E3] text-white text-xs font-semibold"
          >
            Go to Class Folders
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Controls */}
          <div className="bg-white p-5 rounded-3xl border border-black/[0.06] flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="px-4 py-2 rounded-xl border border-black/10 bg-[#F5F5F7] text-xs font-semibold"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.className} — {c.sectionName}
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="px-3.5 py-2 rounded-xl border border-black/10 bg-[#F5F5F7] text-xs font-semibold"
              />
            </div>

            <button
              type="button"
              onClick={handleSaveAttendance}
              disabled={folderStudents.length === 0}
              className="px-5 py-2 rounded-full bg-[#0071E3] text-white text-xs font-semibold disabled:opacity-50"
            >
              Save Class Attendance
            </button>
          </div>

          {/* Live Roster Attendance */}
          <div className="bg-white p-6 rounded-3xl border border-black/[0.06] space-y-4">
            <h2 className="text-sm font-semibold text-[#1D1D1F]">
              Daily Roll Call ({folderStudents.length} students)
            </h2>
            {folderStudents.length === 0 ? (
              <p className="text-xs text-[#6E6E73]">No students enrolled in this class yet.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {folderStudents.map((stu) => {
                  const st = attendanceMap[stu.studentId] || 'Present';
                  return (
                    <div
                      key={stu.studentId}
                      className="p-4 rounded-2xl bg-[#F5F5F7] flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-xs font-semibold text-[#1D1D1F]">
                          {stu.firstName} {stu.lastName}
                        </p>
                        <p className="text-[11px] font-mono text-[#6E6E73]">
                          {stu.studentId} &bull; {stu.attendanceRate}%
                        </p>
                      </div>
                      <div className="flex gap-1">
                        {(['Present', 'Absent', 'Holiday'] as const).map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() =>
                              setAttendanceMap((prev) => ({ ...prev, [stu.studentId]: opt }))
                            }
                            className={`px-3 py-1.5 rounded-xl text-[11px] font-semibold ${
                              st === opt
                                ? opt === 'Present'
                                  ? 'bg-emerald-600 text-white'
                                  : opt === 'Absent'
                                  ? 'bg-rose-600 text-white'
                                  : 'bg-amber-500 text-white'
                                : 'bg-white text-[#6E6E73]'
                            }`}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Live Results Summary */}
          <div className="bg-white p-6 rounded-3xl border border-black/[0.06] space-y-3">
            <h2 className="text-sm font-semibold text-[#1D1D1F]">
              Recorded Results ({folderResults.length})
            </h2>
            {folderResults.length === 0 ? (
              <p className="text-xs text-[#6E6E73]">
                No exam marks recorded for this class yet. Add &amp; publish marks from Class Folders.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {folderResults.map((res) => (
                  <div key={res.id} className="p-4 rounded-2xl bg-[#F5F5F7] space-y-1 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#1D1D1F]">{res.studentName}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          res.published
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {res.published ? 'Public' : 'Private'}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#6E6E73]">{res.termTitle}</p>
                    <p className="font-semibold text-[#0071E3]">
                      {res.totalObtained}/{res.totalMax} ({res.percentage} &bull; {res.overallGrade})
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
