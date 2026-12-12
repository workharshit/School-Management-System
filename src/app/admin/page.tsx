'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  SchoolStore,
  StoredApplication,
  StoredAuditEntry,
  StoredClassSection,
  StoredFeeInvoice,
  StoredStaffMember,
  StoredStudent,
} from '@/lib/store/schoolData';
import {
  canViewFinance,
  formatAdminRoleLabel,
  getDefaultAdminHome,
  isAdminRouteAllowed,
} from '@/lib/security/roles';

export default function AdminDashboardPage() {
  const [session, setSession] = useState<{ role: string; email: string }>({
    role: 'superadmin',
    email: 'superadmin@publicschool.example.org',
  });
  const [classes, setClasses] = useState<StoredClassSection[]>([]);
  const [students, setStudents] = useState<StoredStudent[]>([]);
  const [staff, setStaff] = useState<StoredStaffMember[]>([]);
  const [applications, setApplications] = useState<StoredApplication[]>([]);
  const [invoices, setInvoices] = useState<StoredFeeInvoice[]>([]);
  const [auditLogs, setAuditLogs] = useState<StoredAuditEntry[]>([]);

  const loadAll = () => {
    const activeSess = SchoolStore.getActiveAdminSession();
    setSession(activeSess);
    const scopedClasses = SchoolStore.getClassesForUser(activeSess.role, activeSess.email);
    setClasses(scopedClasses);

    const allStudents = SchoolStore.getStudents();
    if (activeSess.role === 'teacher') {
      const classIds = new Set(scopedClasses.map((c) => c.id));
      const scopedStudents = allStudents.filter((s) => classIds.has(s.classId));
      const studentIds = new Set(scopedStudents.map((s) => s.studentId));
      setStudents(scopedStudents);
      setInvoices(SchoolStore.getInvoices().filter((i) => studentIds.has(i.studentId)));
    } else {
      setStudents(allStudents);
      setInvoices(SchoolStore.getInvoices());
    }

    setStaff(SchoolStore.getStaff());
    setApplications(SchoolStore.getApplications());
    setAuditLogs(SchoolStore.getAuditLogs());
  };

  useEffect(() => {
    loadAll();
    const events = [
      'mcs_admin_session_change',
      'mcs_store_mcs_classes',
      'mcs_store_mcs_students',
      'mcs_store_mcs_staff',
      'mcs_store_mcs_applications',
      'mcs_store_mcs_invoices',
      'mcs_store_mcs_audit_logs',
    ];
    events.forEach((ev) => window.addEventListener(ev, loadAll));
    return () => events.forEach((ev) => window.removeEventListener(ev, loadAll));
  }, []);

  const totalBilled = invoices.reduce((sum, i) => sum + i.amount, 0);
  const totalCollected = invoices.reduce((sum, i) => sum + i.paidAmount, 0);
  const totalDue = Math.max(0, totalBilled - totalCollected);
  const pendingAdmissions = applications.filter(
    (a) => a.status === 'Pending' || a.status === 'Under Review'
  ).length;

  const isTeacher = session.role === 'teacher';
  const showFinanceKpi = canViewFinance(session.role);
  const showAdmissionsKpi = isAdminRouteAllowed(session.role, '/admin/admissions');
  const showAuditPreview = isAdminRouteAllowed(session.role, '/admin/audit');
  const primaryHome = getDefaultAdminHome(session.role);

  const allModuleCards = [
    { title: 'Class Folders & Teachers', desc: 'Manage sections, attendance, admit cards & results', href: '/admin/classes', icon: '📁' },
    { title: 'Students Directory', desc: 'Search rosters, view credentials & student profiles', href: '/admin/students', icon: '🎓' },
    { title: 'Bulk CSV Import', desc: 'Dry-run validation & auto MCS ID/password generation', href: '/admin/students/import', icon: '📥' },
    { title: 'Admissions Queue', desc: 'Review inquiries, interviews & admission decisions', href: '/admin/admissions', icon: '📋' },
    { title: 'Exam & Academics', desc: 'Publish examination marks, results & admit cards', href: '/admin/academics', icon: '📝' },
    {
      title: session.role === 'admin' ? 'Finance & Invoices (View)' : 'Finance & Invoices',
      desc:
        session.role === 'admin'
          ? 'View fee collections, pending arrears & receipt records'
          : 'Month-wise fee ledger, bus charges & receipts',
      href: '/admin/fees',
      icon: '💳',
    },
    { title: 'Website & App CMS', desc: 'Edit notices, campus feed, gallery & Android push notifications', href: '/admin/cms', icon: '📰' },
    { title: 'Admin & Staff Accounts', desc: 'Create role-locked admin & teacher accounts', href: '/admin/staff', icon: '👨‍🏫' },
    { title: 'Reports & Export', desc: 'Download institutional reports & exports', href: '/admin/reports', icon: '📈' },
    { title: 'Audit Logs', desc: 'Security and activity history', href: '/admin/audit', icon: '🛡️' },
  ];

  const moduleCards = allModuleCards.filter((mod) => isAdminRouteAllowed(session.role, mod.href));

  return (
    <div className="space-y-8 max-w-7xl mx-auto animate-fadeIn">
      {/* Apple-style Hero Header */}
      <section className="rounded-[28px] bg-white border border-black/[0.06] shadow-[0_8px_30px_rgba(0,0,0,0.04)] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#F5F5F7] text-[11px] font-medium text-[#6E6E73] mb-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span>{formatAdminRoleLabel(session.role)} Workspace</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-semibold text-[#1D1D1F] tracking-tight">
            {isTeacher
              ? `Assigned Classes (${classes.length})`
              : `${formatAdminRoleLabel(session.role)} Overview`}
          </h1>
          <p className="text-xs sm:text-sm text-[#6E6E73] mt-1">
            Signed in as <span className="font-mono font-semibold text-[#1D1D1F]">{session.email}</span>
          </p>
        </div>

        {primaryHome !== '/admin' && (
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href={primaryHome}
              className="px-5 py-2.5 rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white text-xs font-semibold shadow-2xs transition-all"
            >
              Open Primary Workspace &rarr;
            </Link>
          </div>
        )}
      </section>

      {/* KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {isAdminRouteAllowed(session.role, '/admin/classes') && (
          <div className="bg-white rounded-3xl p-5 sm:p-6 border border-black/[0.06] shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
            <p className="text-xs font-medium text-[#6E6E73]">
              {isTeacher ? 'My Class Folders' : 'Class Folders'}
            </p>
            <p className="text-3xl font-semibold text-[#1D1D1F] mt-2 tabular-nums">
              {classes.length}
            </p>
            <p className="text-[11px] text-[#6E6E73] mt-1">Active sections</p>
          </div>
        )}

        {isAdminRouteAllowed(session.role, '/admin/students') && (
          <div className="bg-white rounded-3xl p-5 sm:p-6 border border-black/[0.06] shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
            <p className="text-xs font-medium text-[#6E6E73]">
              {isTeacher ? 'Students in My Classes' : 'Total Students'}
            </p>
            <p className="text-3xl font-semibold text-[#1D1D1F] mt-2 tabular-nums">
              {students.length}
            </p>
            <p className="text-[11px] text-[#6E6E73] mt-1">With unique MCS IDs</p>
          </div>
        )}

        {showFinanceKpi && (
          <div className="bg-white rounded-3xl p-5 sm:p-6 border border-black/[0.06] shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
            <p className="text-xs font-medium text-[#6E6E73]">Fees Collected</p>
            <p className="text-3xl font-semibold text-emerald-600 mt-2 tabular-nums">
              ₹{totalCollected.toLocaleString('en-IN')}
            </p>
            <p className="text-[11px] text-[#6E6E73] mt-1">
              Due: ₹{totalDue.toLocaleString('en-IN')}
            </p>
          </div>
        )}

        {(showAdmissionsKpi || isTeacher) && (
          <div className="bg-white rounded-3xl p-5 sm:p-6 border border-black/[0.06] shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
            <p className="text-xs font-medium text-[#6E6E73]">
              {isTeacher ? 'Published Admit Cards' : 'Pending Admissions'}
            </p>
            <p className="text-3xl font-semibold text-[#0071E3] mt-2 tabular-nums">
              {isTeacher
                ? SchoolStore.getAdmitCards().filter(
                    (a) => a.published && classes.some((c) => c.id === a.classId)
                  ).length
                : pendingAdmissions}
            </p>
            <p className="text-[11px] text-[#6E6E73] mt-1">
              {isTeacher
                ? 'Visible in student portal'
                : session.role === 'superadmin'
                  ? `${staff.length} staff active`
                  : 'Applications awaiting review'}
            </p>
          </div>
        )}
      </section>

      {/* Modules Bento Grid */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-[#1D1D1F] px-1">Quick Workspace</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {moduleCards.map((mod) => (
            <Link
              key={mod.href + mod.title}
              href={mod.href}
              className="group bg-white rounded-3xl p-5 border border-black/[0.06] shadow-[0_4px_20px_rgba(0,0,0,0.03)] hover:border-[#0071E3]/40 hover:shadow-md transition-all flex flex-col justify-between gap-3"
            >
              <div>
                <span className="text-2xl block mb-2.5">{mod.icon}</span>
                <h3 className="text-sm font-semibold text-[#1D1D1F] group-hover:text-[#0071E3] transition-colors">
                  {mod.title}
                </h3>
                <p className="text-xs text-[#6E6E73] mt-1 leading-relaxed">{mod.desc}</p>
              </div>
              <span className="text-[11px] font-semibold text-[#0071E3]">Open &rarr;</span>
            </Link>
          ))}
        </div>
      </section>

      {/* Recent Activity (Visible to SuperAdmin / Support Admin) */}
      {showAuditPreview && auditLogs.length > 0 && (
        <section className="bg-white rounded-3xl border border-black/[0.06] shadow-[0_4px_20px_rgba(0,0,0,0.03)] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#1D1D1F]">Recent Activity</h2>
            <Link href="/admin/audit" className="text-xs font-semibold text-[#0071E3] hover:underline">
              View All &rarr;
            </Link>
          </div>
          <div className="divide-y divide-black/[0.05]">
            {auditLogs.slice(0, 4).map((log) => (
              <div key={log.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
                <div>
                  <span className="font-mono font-semibold text-[#1D1D1F] mr-2">{log.action}</span>
                  <span className="text-[#6E6E73]">{log.details}</span>
                </div>
                <span className="text-[11px] font-mono text-[#86868B] shrink-0">{log.timestamp}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
