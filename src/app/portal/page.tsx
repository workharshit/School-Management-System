'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  SchoolStore,
  StoredAdmitCard,
  StoredAnnouncement,
  StoredCircular,
  StoredClassSection,
  StoredFeeInvoice,
  StoredStudent,
  StoredStudentResult,
  StoredTimetableEntry,
} from '@/lib/store/schoolData';

export default function StudentPortalDashboard() {
  const [student, setStudent] = useState<StoredStudent | null>(null);
  const [classFolder, setClassFolder] = useState<StoredClassSection | null>(null);
  const [invoices, setInvoices] = useState<StoredFeeInvoice[]>([]);
  const [timetable, setTimetable] = useState<StoredTimetableEntry[]>([]);
  const [admitCards, setAdmitCards] = useState<StoredAdmitCard[]>([]);
  const [publishedResults, setPublishedResults] = useState<StoredStudentResult[]>([]);
  const [announcements, setAnnouncements] = useState<StoredAnnouncement[]>([]);
  const [circulars, setCirculars] = useState<StoredCircular[]>([]);
  const [showPassword, setShowPassword] = useState(false);

  const loadAll = () => {
    const active = SchoolStore.getActivePortalStudent();
    setStudent(active);

    if (active) {
      const matchedClass =
        SchoolStore.getClasses().find((c) => c.id === active.classId) || null;
      setClassFolder(matchedClass);
      setInvoices(SchoolStore.getStudentInvoices(active.studentId));
      setAdmitCards(SchoolStore.getPublishedAdmitCardsForStudent(active));
      setPublishedResults(SchoolStore.getPublishedResultsForStudent(active.studentId));
      const allSlots = SchoolStore.getTimetable();
      const classSlots = allSlots.filter(
        (t) =>
          t.classId === active.classId ||
          t.className.toLowerCase() ===
            `${active.className}-${active.sectionName}`.toLowerCase()
      );
      setTimetable(classSlots.slice(0, 6));
    } else {
      setClassFolder(null);
      setInvoices([]);
      setAdmitCards([]);
      setPublishedResults([]);
      setTimetable([]);
    }

    setAnnouncements(
      SchoolStore.getAnnouncements()
        .filter((a) => ['all', 'students', 'guardians'].includes(a.targetAudience))
        .slice(0, 3)
    );
    setCirculars(SchoolStore.getCirculars().slice(0, 4));
  };

  useEffect(() => {
    loadAll();
    const events = [
      'mcs_store_mcs_students',
      'mcs_store_mcs_invoices',
      'mcs_store_mcs_timetable',
      'mcs_store_mcs_announcements',
      'mcs_store_mcs_circulars',
      'mcs_store_mcs_admit_cards',
      'mcs_store_mcs_results',
      'mcs_portal_session_change',
    ];
    events.forEach((ev) => window.addEventListener(ev, loadAll));
    return () => events.forEach((ev) => window.removeEventListener(ev, loadAll));
  }, []);

  if (!student) {
    return (
      <div className="bg-white rounded-3xl p-8 sm:p-12 text-center border border-black/[0.06] shadow-[0_8px_30px_rgba(0,0,0,0.04)] max-w-lg mx-auto my-12 space-y-4">
        <div className="w-12 h-12 rounded-full bg-[#F5F5F7] mx-auto flex items-center justify-center text-2xl">
          🔒
        </div>
        <h1 className="text-xl font-semibold text-[#1D1D1F]">
          Student Login Required
        </h1>
        <p className="text-xs sm:text-sm text-[#6E6E73] leading-relaxed">
          Student records, admit cards, report cards, and fee ledgers are private. Sign in with your unique{' '}
          <code className="font-mono font-semibold text-[#1D1D1F]">Student ID</code> and password to view your portal.
        </p>
        <Link
          href="/login"
          className="inline-flex px-6 py-2.5 rounded-full bg-[#0071E3] text-white text-sm font-semibold hover:bg-[#0077ED] transition-colors"
        >
          Sign In with Student ID &rarr;
        </Link>
      </div>
    );
  }

  const fullName = `${student.firstName} ${student.lastName}`;
  const totalBilled = invoices.reduce((sum, i) => sum + i.amount, 0);
  const totalPaid = invoices.reduce((sum, i) => sum + (i.paidAmount || 0), 0);
  const totalDue = Math.max(0, totalBilled - totalPaid);
  const unpaidInvoices = invoices.filter((i) => i.amount - (i.paidAmount || 0) > 0);

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Hero Student Identity Banner */}
      <section className="relative overflow-hidden rounded-[28px] bg-white border border-black/[0.06] shadow-[0_8px_30px_rgba(0,0,0,0.04)] p-6 sm:p-9">
        <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-sky-100/70 blur-3xl pointer-events-none" />
        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#F5F5F7] text-[11px] font-medium text-[#6E6E73]">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <span>Private Student Session &bull; Session 2026–27</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[#1D1D1F]">
              Welcome back, {student.firstName}
            </h1>
            <p className="text-sm text-[#6E6E73] max-w-xl">
              {student.className} &bull; Section {student.sectionName} &bull; Roll No. {student.rollNo} &bull; Student ID{' '}
              <span className="font-mono font-semibold text-[#1D1D1F]">{student.studentId}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/portal/admit-card"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#1D1D1F] hover:bg-black text-white text-xs font-semibold shadow-2xs transition-all"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0m-5 8a2 2 0 100-4 2 2 0 000 4zm0 0c1.306 0 2.417.835 2.83 2M9 14a3.001 3.001 0 00-2.83 2M15 11h3m-3 4h2" />
              </svg>
              <span>Admit Cards ({admitCards.length})</span>
            </Link>
            <Link
              href="/portal/academics"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#F5F5F7] hover:bg-black/[0.08] text-[#1D1D1F] text-xs font-semibold transition-all"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
              <span>Results ({publishedResults.length})</span>
            </Link>
            <Link
              href="/portal/fees"
              className="px-5 py-2.5 rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white text-xs font-semibold shadow-2xs transition-all"
            >
              {totalDue > 0
                ? `Fee Due ₹${totalDue.toLocaleString('en-IN')}`
                : 'Fee Ledger'}
            </Link>
          </div>
        </div>
      </section>

      {/* Exam Admit Card & Results Publication Status */}
      {admitCards.length > 0 ? (
        <div className="p-5 rounded-3xl bg-white border border-sky-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-0.5">
            <span className="inline-flex px-2.5 py-0.5 rounded-full bg-sky-100 text-[#0071E3] text-[10px] font-semibold">
              🌐 Public Admit Card Released
            </span>
            <p className="text-sm font-semibold text-[#1D1D1F] pt-1">
              {admitCards[0].examTitle} ({admitCards[0].startDate} – {admitCards[0].endDate})
            </p>
            <p className="text-xs text-[#6E6E73]">
              Center: {admitCards[0].examCenter} &bull; Reporting: {admitCards[0].reportingTime}
            </p>
          </div>
          <Link
            href="/portal/admit-card"
            className="px-5 py-2.5 rounded-full bg-[#0071E3] text-white text-xs font-semibold shrink-0 self-start sm:self-auto"
          >
            Download Admit Card &rarr;
          </Link>
        </div>
      ) : null}

      {(admitCards.length === 0 || publishedResults.length === 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {admitCards.length === 0 && (
            <div className="p-5 rounded-3xl bg-white border border-black/[0.06] shadow-[0_4px_20px_rgba(0,0,0,0.03)] space-y-1.5">
              <span className="inline-flex px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 text-[10px] font-semibold">
                🪪 Admit Card Pending
              </span>
              <p className="text-sm font-semibold text-[#1D1D1F]">
                Admit Card Not Published Yet
              </p>
              <p className="text-xs text-[#6E6E73] leading-relaxed">
                Your class admit card has not been published yet. Please wait or contact your class teacher
                .
              </p>
            </div>
          )}

          {publishedResults.length === 0 && (
            <div className="p-5 rounded-3xl bg-white border border-black/[0.06] shadow-[0_4px_20px_rgba(0,0,0,0.03)] space-y-1.5">
              <span className="inline-flex px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 text-[10px] font-semibold">
                📊 Results Pending
              </span>
              <p className="text-sm font-semibold text-[#1D1D1F]">
                Results Not Published Yet
              </p>
              <p className="text-xs text-[#6E6E73] leading-relaxed">
                Results have not been published yet for your class. Please wait or contact your class teacher
                .
              </p>
            </div>
          )}
        </div>
      )}

      {/* Apple-style Tabular KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-3xl p-6 border border-black/[0.06] shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
          <p className="text-xs font-medium text-[#6E6E73]">Attendance Rate</p>
          <p className="text-3xl font-semibold tracking-tight text-[#1D1D1F] mt-2 tabular-nums">
            {student.attendanceRate}%
          </p>
          <p className="text-xs text-emerald-600 font-medium mt-1.5">Live teacher register</p>
        </div>

        <div className="bg-white rounded-3xl p-6 border border-black/[0.06] shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
          <p className="text-xs font-medium text-[#6E6E73]">Total Fees Billed</p>
          <p className="text-3xl font-semibold tracking-tight text-[#1D1D1F] mt-2 tabular-nums">
            ₹{totalBilled.toLocaleString('en-IN')}
          </p>
          <p className="text-xs text-[#6E6E73] mt-1.5">
            {invoices.length} monthly {invoices.length === 1 ? 'record' : 'records'}
          </p>
        </div>

        <div className="bg-white rounded-3xl p-6 border border-black/[0.06] shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
          <p className="text-xs font-medium text-[#6E6E73]">Fee Paid Till Date</p>
          <p className="text-3xl font-semibold tracking-tight text-emerald-600 mt-2 tabular-nums">
            ₹{totalPaid.toLocaleString('en-IN')}
          </p>
          <p className="text-xs text-[#6E6E73] mt-1.5">Tuition, bus &amp; extras</p>
        </div>

        <div className="bg-white rounded-3xl p-6 border border-black/[0.06] shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
          <p className="text-xs font-medium text-[#6E6E73]">Balance Remaining</p>
          <p
            className={`text-3xl font-semibold tracking-tight mt-2 tabular-nums ${
              totalDue > 0 ? 'text-rose-600' : 'text-emerald-600'
            }`}
          >
            ₹{totalDue.toLocaleString('en-IN')}
          </p>
          <p className="text-xs text-[#6E6E73] mt-1.5">
            {totalDue > 0
              ? `${unpaidInvoices.length} unpaid/partial ${unpaidInvoices.length === 1 ? 'month' : 'months'}`
              : 'All dues cleared'}
          </p>
        </div>
      </section>

      {/* Main 3-Column Bento Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white rounded-3xl border border-black/[0.06] shadow-[0_4px_20px_rgba(0,0,0,0.03)] p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-[#1D1D1F]">
                Student &amp; Family Details
              </h2>
              <p className="text-xs text-[#6E6E73]">Official school admission record</p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-sky-50 text-[#0071E3] font-mono text-[11px] font-semibold">
              {student.studentId}
            </span>
          </div>

          <dl className="divide-y divide-black/[0.05] text-xs">
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[#6E6E73]">Full Name</dt>
              <dd className="font-semibold text-[#1D1D1F] text-right">{fullName}</dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[#6E6E73]">Class &amp; Roll No.</dt>
              <dd className="font-semibold text-[#1D1D1F] text-right">
                {student.className} — Sec {student.sectionName} (Roll #{student.rollNo})
              </dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[#6E6E73]">Date of Birth &amp; Gender</dt>
              <dd className="font-medium text-[#1D1D1F] text-right">
                {student.dob} &bull; {student.gender}
              </dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[#6E6E73]">Father&apos;s Name</dt>
              <dd className="font-semibold text-[#1D1D1F] text-right">
                {student.fatherName || student.guardianName || '—'}
              </dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[#6E6E73]">Mother&apos;s Name</dt>
              <dd className="font-semibold text-[#1D1D1F] text-right">
                {student.motherName || '—'}
              </dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[#6E6E73]">Registered Mobile</dt>
              <dd className="font-mono font-semibold text-[#1D1D1F] text-right">
                {student.guardianPhone || '—'}
              </dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[#6E6E73]">Guardian Email</dt>
              <dd className="font-medium text-[#1D1D1F] text-right truncate max-w-[200px]">
                {student.guardianEmail || '—'}
              </dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[#6E6E73] shrink-0">Residential Address</dt>
              <dd className="font-medium text-[#1D1D1F] text-right leading-relaxed">
                {student.address || 'Campus City'}
              </dd>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-4">
              <dt className="text-[#6E6E73]">Portal Password</dt>
              <dd className="flex items-center gap-2">
                <code className="font-mono text-[11px] bg-[#F5F5F7] px-2 py-0.5 rounded text-[#1D1D1F]">
                  {showPassword ? student.portalPassword || '••••••' : '••••••••'}
                </code>
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="text-[11px] font-medium text-[#0071E3] hover:underline"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </dd>
            </div>
          </dl>
        </div>

        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white rounded-3xl border border-black/[0.06] shadow-[0_4px_20px_rgba(0,0,0,0.03)] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-[#1D1D1F]">
                  Monthly Fee, Bus &amp; Other Charges
                </h2>
                <p className="text-xs text-[#6E6E73]">
                  Live ledger synced directly with your class teacher &amp; accounts
                </p>
              </div>
              <Link href="/portal/fees" className="text-xs font-semibold text-[#0071E3] hover:underline">
                Full Ledger &rarr;
              </Link>
            </div>

            {invoices.length === 0 ? (
              <div className="p-6 rounded-2xl bg-[#F5F5F7] text-center text-xs text-[#6E6E73]">
                No fee invoices have been assigned yet.
              </div>
            ) : (
              <div className="space-y-3">
                {invoices.slice(0, 3).map((inv) => {
                  const due = Math.max(0, inv.amount - (inv.paidAmount || 0));
                  return (
                    <div
                      key={inv.id}
                      className="p-4 rounded-2xl bg-[#F5F5F7]/80 border border-black/[0.04] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-[#1D1D1F]">
                            {inv.month || inv.term}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              inv.status === 'Paid'
                                ? 'bg-emerald-100 text-emerald-800'
                                : inv.status === 'Partial'
                                ? 'bg-amber-100 text-amber-800'
                                : inv.status === 'Overdue'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-sky-100 text-sky-800'
                            }`}
                          >
                            {inv.status}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#6E6E73]">
                          Tuition ₹{(inv.tuitionFee ?? inv.amount).toLocaleString('en-IN')}
                          {inv.busCharges ? ` • Bus ₹${inv.busCharges.toLocaleString('en-IN')}` : ''}
                          {inv.otherCharges
                            ? ` • ${inv.otherChargesLabel || 'Other'} ₹${inv.otherCharges.toLocaleString('en-IN')}`
                            : ''}
                        </p>
                      </div>

                      <div className="text-left sm:text-right shrink-0">
                        <p className="text-sm font-semibold text-[#1D1D1F] tabular-nums">
                          Total ₹{inv.amount.toLocaleString('en-IN')}
                        </p>
                        <p className="text-[11px] font-medium tabular-nums">
                          <span className="text-emerald-600">
                            Paid ₹{(inv.paidAmount || 0).toLocaleString('en-IN')}
                          </span>
                          {due > 0 && (
                            <span className="text-rose-600 ml-2">
                              Due ₹{due.toLocaleString('en-IN')}
                            </span>
                          )}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bg-white rounded-3xl border border-black/[0.06] shadow-[0_4px_20px_rgba(0,0,0,0.03)] p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#1D1D1F]">
              Class Schedule ({student.className}-{student.sectionName})
            </h2>
            {timetable.length === 0 ? (
              <div className="p-5 rounded-2xl bg-[#F5F5F7] text-xs text-[#6E6E73]">
                Regular school hours: 8:00 AM – 2:00 PM.
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 gap-3">
                {timetable.map((slot) => (
                  <div
                    key={slot.id}
                    className="p-3.5 rounded-2xl bg-[#F5F5F7]/80 border border-black/[0.04] flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-xs font-semibold text-[#1D1D1F]">{slot.subject}</p>
                      <p className="text-[11px] text-[#6E6E73] mt-0.5">
                        {slot.teacher} &bull; {slot.room}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-[10px] font-semibold text-[#0071E3] block">
                        {slot.weekday} P{slot.period}
                      </span>
                      <span className="text-[10px] text-[#6E6E73]">{slot.timeSlot}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Announcements & Official Circulars */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-3xl border border-black/[0.06] shadow-[0_4px_20px_rgba(0,0,0,0.03)] p-6 space-y-4">
          <h2 className="text-base font-semibold text-[#1D1D1F]">School Announcements</h2>
          <div className="space-y-3">
            {announcements.map((item) => (
              <div key={item.id} className="p-4 rounded-2xl bg-[#F5F5F7]/80 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[#1D1D1F]">{item.title}</p>
                  <span className="text-[10px] text-[#6E6E73] shrink-0">{item.sentAt}</span>
                </div>
                <p className="text-xs text-[#6E6E73] leading-relaxed">{item.message}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-3xl border border-black/[0.06] shadow-[0_4px_20px_rgba(0,0,0,0.03)] p-6 space-y-4">
          <h2 className="text-base font-semibold text-[#1D1D1F]">Official Circulars</h2>
          <div className="divide-y divide-black/[0.05]">
            {circulars.map((circ) => (
              <div key={circ.id} className="py-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-[#1D1D1F]">{circ.title}</p>
                  <p className="text-[11px] text-[#6E6E73]">{circ.date}</p>
                </div>
                {circ.isNew && (
                  <span className="px-2 py-0.5 rounded-full bg-sky-100 text-[#0071E3] text-[10px] font-semibold">
                    New
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
