'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  SchoolStore,
  StoredClassSection,
  StoredStudent,
  StoredStudentResult,
} from '@/lib/store/schoolData';
import { sanitizePublicActorLabel } from '@/lib/security/sanitizeActor';

export default function AcademicsPage() {
  const [student, setStudent] = useState<StoredStudent | null>(null);
  const [classFolder, setClassFolder] = useState<StoredClassSection | null>(null);
  const [publishedResults, setPublishedResults] = useState<StoredStudentResult[]>([]);
  const [selectedIndex, setSelectedIndex] = useState<number>(0);

  const loadData = () => {
    const active = SchoolStore.getActivePortalStudent();
    setStudent(active);
    if (active) {
      setClassFolder(SchoolStore.getClasses().find((c) => c.id === active.classId) || null);
      setPublishedResults(SchoolStore.getPublishedResultsForStudent(active.studentId));
    } else {
      setClassFolder(null);
      setPublishedResults([]);
    }
  };

  useEffect(() => {
    loadData();
    const evs = [
      'mcs_store_mcs_students',
      'mcs_store_mcs_results',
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
          Sign in with your unique Student ID and password to inspect published report cards.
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

  const current = publishedResults[selectedIndex] || publishedResults[0] || null;

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#6E6E73]">
            {student.firstName} {student.lastName} &bull; {student.studentId} &bull; {student.className}-{student.sectionName} &bull; Roll #{student.rollNo}
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-[#1D1D1F] mt-1">
            Report Cards &amp; Published Results
          </h1>
        </div>

        {publishedResults.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            {publishedResults.length > 1 && (
              <div className="p-1 bg-black/[0.045] rounded-full flex items-center">
                {publishedResults.map((res, idx) => (
                  <button
                    key={res.id}
                    type="button"
                    onClick={() => setSelectedIndex(idx)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all ${
                      idx === selectedIndex
                        ? 'bg-white text-[#1D1D1F] shadow-2xs'
                        : 'text-[#6E6E73]'
                    }`}
                  >
                    {res.termTitle.split('—')[0].trim()}
                  </button>
                ))}
              </div>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2 rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white text-xs font-semibold shadow-2xs"
            >
              Print Report
            </button>
          </div>
        )}
      </div>

      {!current ? (
        <div className="bg-white rounded-3xl p-10 border border-black/[0.06] shadow-[0_4px_20px_rgba(0,0,0,0.03)] text-center space-y-3">
          <div className="text-4xl">📊</div>
          <h2 className="text-lg font-semibold text-[#1D1D1F]">Results Not Published Yet</h2>
          <p className="text-xs sm:text-sm text-[#6E6E73] max-w-md mx-auto leading-relaxed">
            Your results have not been published yet by your teacher. Please wait until results are made Public, or contact your class teacher
            .
          </p>
        </div>
      ) : (
        <>
          {/* Overview Card */}
          <div className="bg-white rounded-3xl border border-black/[0.06] shadow-[0_4px_20px_rgba(0,0,0,0.03)] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="space-y-1">
              <span className="inline-flex px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-semibold">
                {current.resultStatus}
              </span>
              <h2 className="text-xl font-semibold text-[#1D1D1F] mt-1">{current.termTitle}</h2>
              <p className="text-xs text-[#6E6E73]">
                Guardian: {student.fatherName || student.guardianName} &bull; Verified by{' '}
                {sanitizePublicActorLabel(current.updatedBy, 'Academic Evaluation Cell')}
              </p>
            </div>

            <div className="flex items-center gap-6">
              <div className="text-right">
                <p className="text-[11px] font-medium text-[#6E6E73]">Total Marks</p>
                <p className="text-2xl font-semibold text-[#1D1D1F] tabular-nums">
                  {current.totalObtained}/{current.totalMax}
                </p>
              </div>
              <div className="w-px h-10 bg-black/[0.08]" />
              <div className="text-right">
                <p className="text-[11px] font-medium text-[#6E6E73]">Percentage</p>
                <p className="text-3xl font-semibold text-[#1D1D1F] tabular-nums">{current.percentage}</p>
              </div>
              <div className="w-px h-10 bg-black/[0.08]" />
              <div className="text-right">
                <p className="text-[11px] font-medium text-[#6E6E73]">Grade</p>
                <p className="text-3xl font-semibold text-[#0071E3]">{current.overallGrade}</p>
              </div>
            </div>
          </div>

          {/* Subject Marks Table */}
          <div className="bg-white rounded-3xl border border-black/[0.06] shadow-[0_4px_20px_rgba(0,0,0,0.03)] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F5F5F7] text-[#6E6E73] font-semibold uppercase tracking-wider text-[10px]">
                  <tr>
                    <th className="py-3.5 px-6">Subject</th>
                    <th className="py-3.5 px-4 text-center">Theory</th>
                    <th className="py-3.5 px-4 text-center">Practical</th>
                    <th className="py-3.5 px-4 text-center">Total / Max</th>
                    <th className="py-3.5 px-6 text-right">Grade</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.05]">
                  {current.subjects.map((sub, idx) => (
                    <tr key={`${sub.code}-${idx}`} className="hover:bg-[#F5F5F7]/50 transition-colors">
                      <td className="py-4 px-6">
                        <p className="font-semibold text-[#1D1D1F]">{sub.name}</p>
                        <p className="text-[11px] font-mono text-[#6E6E73]">{sub.code}</p>
                      </td>
                      <td className="py-4 px-4 text-center font-mono text-[#1D1D1F] tabular-nums">
                        {sub.theory}
                      </td>
                      <td className="py-4 px-4 text-center font-mono text-[#1D1D1F] tabular-nums">
                        {sub.practical}
                      </td>
                      <td className="py-4 px-4 text-center font-mono font-semibold text-[#1D1D1F] tabular-nums">
                        {sub.theory + sub.practical} / {sub.maxMarks}
                      </td>
                      <td className="py-4 px-6 text-right">
                        <span className="px-2.5 py-0.5 rounded-full bg-sky-50 text-[#0071E3] font-semibold text-[11px]">
                          {sub.grade}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {current.remarks && (
              <div className="p-5 bg-[#F5F5F7]/60 border-t border-black/[0.05] text-xs">
                <span className="font-semibold text-[#1D1D1F]">Class Teacher Remarks: </span>
                <span className="text-[#6E6E73]">{current.remarks}</span>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
