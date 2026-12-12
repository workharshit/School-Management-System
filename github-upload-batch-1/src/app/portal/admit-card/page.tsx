'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  SchoolStore,
  StoredAdmitCard,
  StoredClassSection,
  StoredStudent,
} from '@/lib/store/schoolData';
import { sanitizePublicActorLabel } from '@/lib/security/sanitizeActor';

export default function StudentAdmitCardPage() {
  const [student, setStudent] = useState<StoredStudent | null>(null);
  const [classFolder, setClassFolder] = useState<StoredClassSection | null>(null);
  const [admitCards, setAdmitCards] = useState<StoredAdmitCard[]>([]);

  const loadData = () => {
    const active = SchoolStore.getActivePortalStudent();
    setStudent(active);
    if (active) {
      setClassFolder(SchoolStore.getClasses().find((c) => c.id === active.classId) || null);
      setAdmitCards(SchoolStore.getPublishedAdmitCardsForStudent(active));
    } else {
      setClassFolder(null);
      setAdmitCards([]);
    }
  };

  useEffect(() => {
    loadData();
    const evs = [
      'mcs_portal_session_change',
      'mcs_store_mcs_students',
      'mcs_store_mcs_admit_cards',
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
          Sign in with your unique Student ID and private password to download your examination admit card.
        </p>
        <Link
          href="/login"
          className="inline-flex px-5 py-2.5 rounded-full bg-[#0071E3] text-white text-sm font-semibold hover:bg-[#0077ED]"
        >
          Sign In to View Admit Card
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#6E6E73]">
            {student.firstName} {student.lastName} &bull; {student.studentId} &bull; {student.className}-{student.sectionName}
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-[#1D1D1F] mt-1">
            Examination Admit Cards
          </h1>
        </div>
        {admitCards.length > 0 && (
          <button
            type="button"
            onClick={() => window.print()}
            className="px-5 py-2.5 rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white text-xs font-semibold shadow-2xs self-start sm:self-auto"
          >
            Print Admit Card
          </button>
        )}
      </div>

      {admitCards.length === 0 ? (
        <div className="bg-white rounded-3xl p-10 border border-black/[0.06] shadow-[0_4px_20px_rgba(0,0,0,0.03)] text-center space-y-3">
          <div className="text-4xl">🪪</div>
          <h2 className="text-lg font-semibold text-[#1D1D1F]">Admit Card Not Published Yet</h2>
          <p className="text-xs sm:text-sm text-[#6E6E73] max-w-md mx-auto leading-relaxed">
            The admit card for <strong>{student.className} — Section {student.sectionName}</strong> has not been published yet. Please wait for your teacher to publish it, or contact your class teacher
            .
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {admitCards.map((card) => (
            <div
              key={card.id}
              className="bg-white rounded-[28px] border border-black/[0.08] shadow-[0_12px_36px_rgba(0,0,0,0.05)] overflow-hidden"
            >
              {/* Official Card Top Banner */}
              <div
                className="p-6 sm:p-8 bg-[#1D1D1F] bg-gradient-to-r from-[#1D1D1F] to-[#2C2C2E] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}
              >
                <div className="flex items-center gap-4">
                  <div className="relative w-14 h-14 rounded-2xl overflow-hidden bg-white p-1 shrink-0">
                    <Image
                      src="/images/logo.png"
                      alt="Public School"
                      fill
                      sizes="56px"
                      className="object-contain p-0.5"
                    />
                  </div>
                  <div>
                    <p className="text-[11px] uppercase tracking-widest text-sky-400 font-semibold">
                      Official Hall Ticket / Admit Card
                    </p>
                    <h2 className="text-xl sm:text-2xl font-semibold tracking-tight mt-0.5">
                      Public School
                    </h2>
                    <p className="text-xs text-white/75">
                      {card.examTitle} &bull; {card.examSession}
                    </p>
                  </div>
                </div>
                <div className="text-left sm:text-right">
                  <span className="inline-flex px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-[11px] font-semibold border border-emerald-400/30">
                    ✓ Verified Candidate
                  </span>
                  <p className="text-xs font-mono text-white/80 mt-1.5">
                    Roll No: #{student.rollNo}
                  </p>
                </div>
              </div>

              {/* Candidate Details */}
              <div className="p-6 sm:p-8 space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 p-5 rounded-2xl bg-[#F5F5F7]">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6E6E73]">Student Name</p>
                    <p className="text-sm font-semibold text-[#1D1D1F] mt-0.5">
                      {student.firstName} {student.lastName}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6E6E73]">Student ID</p>
                    <p className="text-sm font-mono font-semibold text-[#0071E3] mt-0.5">{student.studentId}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6E6E73]">Class &amp; Roll No.</p>
                    <p className="text-sm font-semibold text-[#1D1D1F] mt-0.5">
                      {student.className} — {student.sectionName} (Roll #{student.rollNo})
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6E6E73]">Date of Birth</p>
                    <p className="text-sm font-mono font-medium text-[#1D1D1F] mt-0.5">{student.dob}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6E6E73]">Father&apos;s Name</p>
                    <p className="text-xs font-semibold text-[#1D1D1F] mt-0.5">
                      {student.fatherName || student.guardianName}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6E6E73]">Mother&apos;s Name</p>
                    <p className="text-xs font-semibold text-[#1D1D1F] mt-0.5">
                      {student.motherName || '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6E6E73]">Reporting Time</p>
                    <p className="text-xs font-semibold text-[#1D1D1F] mt-0.5">{card.reportingTime}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6E6E73]">Examination Center</p>
                    <p className="text-xs font-semibold text-[#1D1D1F] mt-0.5">{card.examCenter}</p>
                  </div>
                </div>

                {/* Datesheet Table */}
                <div>
                  <h3 className="text-sm font-semibold text-[#1D1D1F] mb-3">
                    Examination Datesheet ({card.startDate} to {card.endDate})
                  </h3>
                  <div className="overflow-x-auto rounded-2xl border border-black/[0.06]">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#F5F5F7] text-[#6E6E73] font-semibold uppercase tracking-wider text-[10px]">
                        <tr>
                          <th className="py-3 px-4">Date</th>
                          <th className="py-3 px-4">Subject</th>
                          <th className="py-3 px-4 text-right">Timing</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-black/[0.05]">
                        {card.schedule.map((row, idx) => (
                          <tr key={idx}>
                            <td className="py-3 px-4 font-mono font-medium text-[#1D1D1F]">{row.date}</td>
                            <td className="py-3 px-4 font-semibold text-[#1D1D1F]">{row.subject}</td>
                            <td className="py-3 px-4 text-right font-mono text-[#6E6E73]">{row.time}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Instructions & Signature */}
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-3 border-t border-black/[0.06] text-xs">
                  <div className="max-w-xl space-y-1">
                    <p className="font-semibold text-[#1D1D1F]">Important Instructions</p>
                    <p className="text-[#6E6E73] leading-relaxed">{card.instructions}</p>
                  </div>
                  <div className="text-left sm:text-right shrink-0">
                    <p className="font-semibold text-[#1D1D1F]">Controller of Examinations</p>
                    <p className="text-[11px] text-[#6E6E73]">
                      Published by {sanitizePublicActorLabel(card.updatedBy, 'Examination Cell')}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
