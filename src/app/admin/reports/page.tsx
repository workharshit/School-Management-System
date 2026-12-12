'use client';

import React, { useEffect, useState } from 'react';
import { SchoolStore } from '@/lib/store/schoolData';

export default function AdminReportsPage() {
  const [downloadNotice, setDownloadNotice] = useState<string | null>(null);
  const [counts, setCounts] = useState({
    applications: 0,
    invoices: 0,
    students: 0,
    staff: 0,
  });

  const refreshCounts = () => {
    setCounts({
      applications: SchoolStore.getApplications().length,
      invoices: SchoolStore.getInvoices().length,
      students: SchoolStore.getStudents().length,
      staff: SchoolStore.getStaff().length,
    });
  };

  useEffect(() => {
    refreshCounts();
    const evs = [
      'mcs_store_mcs_applications',
      'mcs_store_mcs_invoices',
      'mcs_store_mcs_students',
      'mcs_store_mcs_staff',
    ];
    evs.forEach((ev) => window.addEventListener(ev, refreshCounts));
    return () => evs.forEach((ev) => window.removeEventListener(ev, refreshCounts));
  }, []);

  const downloadCSV = (filename: string, csvContent: string) => {
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setDownloadNotice(`Downloaded ${filename}`);
    setTimeout(() => setDownloadNotice(null), 3500);
  };

  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;

  const handleExportAdmissions = () => {
    const apps = SchoolStore.getApplications();
    const header = 'ApplicationID,StudentName,ClassApplied,GuardianName,GuardianPhone,SubmissionDate,Status';
    const rows = apps.map((a) =>
      [a.id, a.studentName, a.grade, a.guardianName, a.guardianPhone, a.submissionDate, a.status]
        .map(esc)
        .join(',')
    );
    downloadCSV('MCS_Admissions_Report.csv', [header, ...rows].join('\n'));
  };

  const handleExportFees = () => {
    const invs = SchoolStore.getInvoices();
    const header =
      'InvoiceID,StudentID,StudentName,Class,Month,Tuition,Bus,Other,TotalBilled,PaidAmount,DueDate,Status,PaymentMode';
    const rows = invs.map((i) =>
      [
        i.id,
        i.studentId,
        i.studentName,
        i.grade,
        i.month || i.term,
        i.tuitionFee ?? i.amount,
        i.busCharges ?? 0,
        i.otherCharges ?? 0,
        i.amount,
        i.paidAmount,
        i.dueDate,
        i.status,
        i.paymentMode || 'N/A',
      ]
        .map(esc)
        .join(',')
    );
    downloadCSV('MCS_Fee_Collection_Report.csv', [header, ...rows].join('\n'));
  };

  const handleExportStudents = () => {
    const stus = SchoolStore.getStudents();
    const header =
      'StudentID,RollNo,FirstName,LastName,Class,Section,FatherName,MotherName,Mobile,AttendanceRate,FeeStatus';
    const rows = stus.map((s) =>
      [
        s.studentId,
        s.rollNo,
        s.firstName,
        s.lastName,
        s.className,
        s.sectionName,
        s.fatherName || s.guardianName,
        s.motherName || '',
        s.guardianPhone,
        `${s.attendanceRate}%`,
        s.feeStatus,
      ]
        .map(esc)
        .join(',')
    );
    downloadCSV('MCS_Student_Roster.csv', [header, ...rows].join('\n'));
  };

  const handleExportStaff = () => {
    const list = SchoolStore.getStaff();
    const header = 'StaffID,FullName,Email,Department,Designation,Role,Status';
    const rows = list.map((s) =>
      [s.id, s.name, s.email, s.department, s.designation, s.role, s.status].map(esc).join(',')
    );
    downloadCSV('MCS_Faculty_Directory.csv', [header, ...rows].join('\n'));
  };

  const reports = [
    {
      title: 'Admissions Queue Report',
      description: `Live export of ${counts.applications} admission inquiries and statuses.`,
      tag: 'Admissions Office',
      action: handleExportAdmissions,
      filename: 'MCS_Admissions_Report.csv',
    },
    {
      title: 'Fee Collection & Month-wise Ledger',
      description: `Live export of ${counts.invoices} invoices including tuition, bus, and remaining dues.`,
      tag: 'Accounts & Bursar',
      action: handleExportFees,
      filename: 'MCS_Fee_Collection_Report.csv',
    },
    {
      title: 'Student Enrollment Roster',
      description: `Live export of ${counts.students} enrolled students, guardians, and attendance rates.`,
      tag: 'Academic Records',
      action: handleExportStudents,
      filename: 'MCS_Student_Roster.csv',
    },
    {
      title: 'Faculty & Personnel Directory',
      description: `Live export of ${counts.staff} faculty and staff accounts.`,
      tag: 'Administration',
      action: handleExportStaff,
      filename: 'MCS_Faculty_Directory.csv',
    },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-fadeIn">
      <div className="bg-white p-6 rounded-3xl border border-black/[0.06] shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
        <h1 className="text-2xl font-semibold text-[#1D1D1F] tracking-tight">
          Reports &amp; Live CSV Exports
        </h1>
        <p className="text-xs text-[#6E6E73] mt-1">
          Download standardized CSV exports directly from your current school records.
        </p>
      </div>

      {downloadNotice && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-900 text-xs font-semibold">
          ✓ {downloadNotice}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {reports.map((rep, idx) => (
          <div
            key={idx}
            className="bg-white rounded-3xl border border-black/[0.06] p-6 shadow-[0_4px_20px_rgba(0,0,0,0.03)] flex flex-col justify-between gap-4"
          >
            <div className="space-y-1.5">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#0071E3] bg-sky-50 px-2.5 py-0.5 rounded-full">
                {rep.tag}
              </span>
              <h2 className="text-base font-semibold text-[#1D1D1F] pt-1">{rep.title}</h2>
              <p className="text-xs text-[#6E6E73]">{rep.description}</p>
            </div>
            <button
              type="button"
              onClick={rep.action}
              className="px-5 py-2.5 rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white text-xs font-semibold self-start"
            >
              ⬇ Export {rep.filename}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
