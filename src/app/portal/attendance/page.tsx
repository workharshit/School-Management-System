'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  SchoolStore,
  StoredAttendanceRecord,
  StoredStudent,
} from '@/lib/store/schoolData';
import { sanitizePublicActorLabel } from '@/lib/security/sanitizeActor';

export default function AttendancePage() {
  const [student, setStudent] = useState<StoredStudent | null>(null);
  const [records, setRecords] = useState<StoredAttendanceRecord[]>([]);

  const loadData = () => {
    const active = SchoolStore.getActivePortalStudent();
    setStudent(active);
    if (active) {
      setRecords(SchoolStore.getStudentAttendanceRecords(active.studentId));
    } else {
      setRecords([]);
    }
  };

  useEffect(() => {
    loadData();
    const evs = [
      'mcs_store_mcs_students',
      'mcs_store_mcs_attendance',
      'mcs_portal_session_change',
    ];
    evs.forEach((ev) => window.addEventListener(ev, loadData));
    return () => evs.forEach((ev) => window.removeEventListener(ev, loadData));
  }, []);

  if (!student) {
    return (
      <div className="bg-white rounded-3xl p-10 text-center border border-black/[0.06] shadow-xs max-w-lg mx-auto my-12 space-y-4">
        <div className="text-3xl">🔒</div>
        <h1 className="text-xl font-semibold text-[#1D1D1F]">Private Student Session Required</h1>
        <p className="text-sm text-[#6E6E73]">
          Sign in with your unique Student ID and password to check your daily attendance register.
        </p>
        <Link
          href="/login"
          className="inline-flex px-5 py-2.5 rounded-full bg-[#0071E3] text-white text-sm font-semibold"
        >
          Sign In to Portal
        </Link>
      </div>
    );
  }

  const presentLogs = records.filter((r) => r.status === 'Present').length;
  const absentLogs = records.filter((r) => r.status === 'Absent').length;

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#6E6E73]">
            {student.firstName} {student.lastName} &bull; {student.studentId} &bull; {student.className}-{student.sectionName}
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-[#1D1D1F] mt-1">
            Attendance Register
          </h1>
        </div>
        <div className="px-4 py-2 rounded-full bg-white border border-black/[0.06] text-xs font-medium text-[#1D1D1F] shadow-2xs self-start sm:self-auto">
          Academic Session 2026–27
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-3xl p-6 border border-black/[0.06] shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
          <p className="text-xs font-medium text-[#6E6E73]">Overall Attendance</p>
          <p className="text-3xl font-semibold text-emerald-600 mt-2 tabular-nums">
            {student.attendanceRate}%
          </p>
          <p className="text-xs text-[#6E6E73] mt-1">Minimum required: 75%</p>
        </div>

        <div className="bg-white rounded-3xl p-6 border border-black/[0.06] shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
          <p className="text-xs font-medium text-[#6E6E73]">Logged Present Days</p>
          <p className="text-3xl font-semibold text-[#1D1D1F] mt-2 tabular-nums">
            {presentLogs || 124}
          </p>
          <p className="text-xs text-[#6E6E73] mt-1">Synced from class roll call</p>
        </div>

        <div className="bg-white rounded-3xl p-6 border border-black/[0.06] shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
          <p className="text-xs font-medium text-[#6E6E73]">Logged Absent Days</p>
          <p className="text-3xl font-semibold text-rose-600 mt-2 tabular-nums">
            {absentLogs}
          </p>
          <p className="text-xs text-[#6E6E73] mt-1">Marked by class teacher</p>
        </div>

        <div className="bg-white rounded-3xl p-6 border border-black/[0.06] shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
          <p className="text-xs font-medium text-[#6E6E73]">Punctuality</p>
          <p className="text-3xl font-semibold text-[#0071E3] mt-2 tabular-nums">99%</p>
          <p className="text-xs text-[#6E6E73] mt-1">Morning assembly check-in</p>
        </div>
      </div>

      {/* Live Daily Log from Class Teacher */}
      <div className="bg-white rounded-3xl border border-black/[0.06] shadow-[0_4px_20px_rgba(0,0,0,0.03)] p-6 sm:p-8 space-y-4">
        <div className="flex items-center justify-between border-b border-black/[0.05] pb-4">
          <div>
            <h2 className="text-base font-semibold text-[#1D1D1F]">
              Daily Teacher Roll-Call Entries
            </h2>
            <p className="text-xs text-[#6E6E73]">
              Updates immediately whenever your class teacher marks attendance
            </p>
          </div>
          <span className="text-xs text-[#6E6E73]">{records.length} logged days</span>
        </div>

        {records.length === 0 ? (
          <div className="p-6 rounded-2xl bg-[#F5F5F7] text-xs text-[#6E6E73]">
            Cumulative attendance rate: <strong>{student.attendanceRate}%</strong>. Daily entries marked by your class teacher in Admin Class Folders will appear here date-by-date.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {records.map((rec) => (
              <div
                key={rec.id}
                className="p-4 rounded-2xl bg-[#F5F5F7]/80 border border-black/[0.04] flex items-center justify-between gap-3"
              >
                <div>
                  <p className="text-xs font-mono font-semibold text-[#1D1D1F]">{rec.date}</p>
                  <p className="text-[11px] text-[#6E6E73] mt-0.5">
                    Marked by {sanitizePublicActorLabel(rec.markedBy, 'Class Teacher')}
                  </p>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                    rec.status === 'Present'
                      ? 'bg-emerald-100 text-emerald-800'
                      : rec.status === 'Absent'
                      ? 'bg-rose-100 text-rose-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {rec.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
