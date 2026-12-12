'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { auth } from '@/lib/firebase/config';
import {
  fetchClassesFromFirestore,
  syncClassToFirestore,
  fetchStudentsFromFirestore,
  syncStudentToFirestore,
  fetchApprovalsFromFirestore,
  syncApprovalToFirestore,
  fetchApplicationsFromFirestore,
  fetchInvoicesFromFirestore,
  syncInvoiceToFirestore,
  fetchResultsFromFirestore,
  fetchAdmitCardsFromFirestore,
} from '@/lib/firebase/classesSync';
import { SchoolStore, StoredClassSection } from '@/lib/store/schoolData';
import {
  StaffRole,
  STAFF_ROLES_LIST,
  formatAdminRoleLabel,
  isAdminRouteAllowed,
} from '@/lib/security/roles';

type AdminRole = StaffRole;

interface NavItem {
  href: string;
  label: string;
  icon: string;
  section: string;
  roles: AdminRole[];
}

const ALL_STAFF_ROLES: AdminRole[] = STAFF_ROLES_LIST;

const adminNavItems: NavItem[] = [
  { href: '/admin', label: 'Dashboard', icon: '📊', section: 'Overview', roles: ALL_STAFF_ROLES },
  {
    href: '/admin/approvals',
    label: 'Approvals',
    icon: '✅',
    section: 'Overview',
    roles: ['superadmin'],
  },
  {
    href: '/admin/classes',
    label: 'Class Folders',
    icon: '📁',
    section: 'Academics',
    roles: ['superadmin', 'admin', 'teacher', 'registrar'],
  },
  {
    href: '/admin/students',
    label: 'Students Directory',
    icon: '🎓',
    section: 'Students & Admissions',
    roles: ['superadmin', 'admin', 'teacher', 'accountant', 'it_support', 'registrar', 'counsellor'],
  },
  {
    href: '/admin/students/import',
    label: 'Bulk Student Import',
    icon: '📥',
    section: 'Students & Admissions',
    roles: ['superadmin', 'admin', 'registrar'],
  },
  {
    href: '/admin/admissions',
    label: 'Admissions Queue',
    icon: '📋',
    section: 'Students & Admissions',
    roles: ['superadmin', 'admin', 'it_support', 'admissions_officer'],
  },
  {
    href: '/admin/academics',
    label: 'Exam & Academics',
    icon: '📝',
    section: 'Academics',
    roles: ['superadmin', 'admin', 'teacher'],
  },
  {
    href: '/admin/fees',
    label: 'Finance & Fees',
    icon: '💳',
    section: 'Finance & Governance',
    roles: ['superadmin', 'admin', 'accountant'],
  },
  {
    href: '/admin/cms',
    label: 'Website & App CMS',
    icon: '📰',
    section: 'Governance & CMS',
    roles: ['superadmin', 'app_admin'],
  },
  {
    href: '/admin/tests',
    label: 'Practice Tests',
    icon: '📝',
    section: 'Academics',
    roles: ['superadmin', 'admin', 'app_admin'],
  },
  {
    href: '/admin/staff',
    label: 'Admin & Staff Accounts',
    icon: '👨‍🏫',
    section: 'Governance & CMS',
    roles: ['superadmin'],
  },
  {
    href: '/admin/audit',
    label: 'Audit Logs',
    icon: '🛡️',
    section: 'Security & Reports',
    roles: ['superadmin', 'it_support'],
  },
  {
    href: '/admin/reports',
    label: 'Reports & Export',
    icon: '📈',
    section: 'Security & Reports',
    roles: ['superadmin', 'admin', 'accountant', 'registrar'],
  },
  {
    href: '/admin/settings',
    label: 'System Settings',
    icon: '⚙️',
    section: 'Security & Reports',
    roles: ['superadmin'],
  },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '/admin';
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [userEmail, setUserEmail] = useState<string>('superadmin@publicschool.example.org');
  const [activeRole, setActiveRole] = useState<AdminRole>('superadmin');
  const [isLocalhost, setIsLocalhost] = useState<boolean>(true);
  const [authBlockedReason, setAuthBlockedReason] = useState<string | null>(null);

  const [classes, setClasses] = useState<StoredClassSection[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [showNotifs, setShowNotifs] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [overdueCount, setOverdueCount] = useState(0);
  const [pendingApprovalsCount, setPendingApprovalsCount] = useState(0);

  const syncLayoutStore = () => {
    const apps = SchoolStore.getApplications();
    const invs = SchoolStore.getInvoices();
    const sess = SchoolStore.getActiveAdminSession();
    const apprs = SchoolStore.getApprovalRequests();
    setPendingCount(apps.filter((a) => a.status === 'Pending' || a.status === 'Under Review').length);
    setOverdueCount(invs.filter((i) => i.status === 'Overdue').length);
    setPendingApprovalsCount(
      sess.role === 'superadmin'
        ? apprs.filter((a) => a.status === 'Pending').length
        : apprs.filter(
            (a) =>
              a.status === 'Pending' &&
              a.requestedBy.trim().toLowerCase() === (sess.email || '').trim().toLowerCase()
          ).length
    );
    setClasses(SchoolStore.getClasses());

    if (ALL_STAFF_ROLES.includes(sess.role as AdminRole)) {
      setActiveRole(sess.role as AdminRole);
    }
    if (sess.email) {
      setUserEmail(sess.email);
    }
  };

  useEffect(() => {
    const local =
      typeof window !== 'undefined' &&
      (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
    setIsLocalhost(local);

    syncLayoutStore();
    const evs = [
      'mcs_store_mcs_applications',
      'mcs_store_mcs_invoices',
      'mcs_store_mcs_classes',
      'mcs_store_mcs_approvals',
      'mcs_admin_session_change',
    ];
    evs.forEach((ev) => window.addEventListener(ev, syncLayoutStore));

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      try {
        const sessRes = await fetch('/api/auth/session');
        if (sessRes.ok) {
          const sessData = await sessRes.json();
          if (sessData.ok && ALL_STAFF_ROLES.includes(sessData.role)) {
            setActiveRole(sessData.role as AdminRole);
            if (sessData.email) setUserEmail(sessData.email);
            SchoolStore.setActiveAdminSession(sessData.role, sessData.email);
            setAuthBlockedReason(null);

            // Hydrate strictly this role's permitted data from Server Admin API (isolates per role)
            fetch(`/api/staff/workspace?_t=${Date.now()}`, { cache: 'no-store' })
              .then((r) => (r.ok ? r.json() : null))
              .then((ws) => {
                if (ws?.ok) {
                  SchoolStore.applyRoleScopedWorkspace(sessData.role, sessData.email || '', ws.data);
                }
              })
              .catch(() => {});

            // Push current SuperAdmin snapshot to server sync cache for Student Portal consistency
            if (sessData.role === 'superadmin') {
              void fetch('/api/store/sync', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  type: 'bulkSnapshot',
                  students: SchoolStore.getStudents(),
                  invoices: SchoolStore.getInvoices(),
                  results: SchoolStore.getResults(),
                  admitCards: SchoolStore.getAdmitCards(),
                }),
              }).catch(() => {});
            }

            // Sync class & student assignments with live Firestore
            if (user && sessData.role === 'superadmin') {
              SchoolStore.getClasses().forEach((c) => {
                void syncClassToFirestore(c);
              });
              SchoolStore.getStudents().forEach((s) => {
                void syncStudentToFirestore(s);
              });
              // One-time backfill for legacy local invoices created without updatedAt/classId
              const studentsMap = new Map(
                SchoolStore.getStudents().map((s) => [s.studentId.trim().toUpperCase(), s])
              );
              const legacyInvoices = SchoolStore.getInvoices().filter(
                (inv) => !inv.updatedAt || !inv.classId
              );
              legacyInvoices.forEach((inv) => {
                const matchedStu = studentsMap.get(inv.studentId.trim().toUpperCase());
                const patched = {
                  ...inv,
                  studentId: inv.studentId.trim().toUpperCase(),
                  classId: inv.classId || matchedStu?.classId || '',
                  updatedAt: inv.updatedAt || new Date().toISOString(),
                };
                SchoolStore.hydrateInvoices([patched]);
                void syncInvoiceToFirestore(patched);
              });
            }
            const r = sessData.role;
            if (r !== 'app_admin' && r !== 'counsellor') {
              fetchClassesFromFirestore(r, sessData.email || '').then((remote) => {
                if (remote.length > 0) {
                  SchoolStore.hydrateClasses(remote);
                }
                const classIds =
                  remote.length > 0
                    ? remote.map((c) => c.id)
                    : SchoolStore.getClassesForUser(r, sessData.email || '').map((c) => c.id);
                if (['superadmin', 'admin', 'accountant', 'it_support', 'registrar', 'teacher'].includes(r)) {
                  fetchStudentsFromFirestore(r, classIds).then((remoteStudents) => {
                    if (remoteStudents.length > 0) {
                      SchoolStore.upsertStudents(remoteStudents, false);
                    }
                  });
                }
                if (['superadmin', 'accountant', 'admin', 'teacher'].includes(r)) {
                  fetchInvoicesFromFirestore(r, classIds).then((remoteInvoices) => {
                    if (remoteInvoices.length > 0) {
                      SchoolStore.hydrateInvoices(remoteInvoices);
                    }
                  });
                }
                if (['superadmin', 'admin', 'teacher'].includes(r)) {
                  fetchResultsFromFirestore(r, classIds).then((remoteResults) => {
                    if (remoteResults.length > 0) {
                      SchoolStore.hydrateResults(remoteResults);
                    }
                  });
                  fetchAdmitCardsFromFirestore(r, classIds).then((remoteCards) => {
                    if (remoteCards.length > 0) {
                      SchoolStore.hydrateAdmitCards(remoteCards);
                    }
                  });
                }
              });
            }
            if (r === 'teacher') {
              SchoolStore.getApprovalRequests()
                .filter((a) => a.status === 'Pending')
                .forEach((a) => void syncApprovalToFirestore(a));
            }
            if (['superadmin', 'teacher', 'accountant'].includes(r)) {
              fetchApprovalsFromFirestore(r, sessData.email || '').then((remoteApprovals) => {
                if (remoteApprovals.length > 0) {
                  SchoolStore.hydrateApprovals(remoteApprovals);
                }
              });
            }
            if (
              sessData.role === 'superadmin' ||
              sessData.role === 'admin' ||
              sessData.role === 'it_support' ||
              sessData.role === 'admissions_officer'
            ) {
              fetchApplicationsFromFirestore().then((remoteApps) => {
                if (remoteApps.length > 0) {
                  SchoolStore.hydrateApplications(remoteApps);
                }
              });
            }
            return;
          }
        }
      } catch {
        // Fall through to Firebase client token check
      }

      if (user) {
        const emailLower = (user.email || '').toLowerCase();
        if (emailLower) setUserEmail(emailLower);
        try {
          const tokenResult = await user.getIdTokenResult();
          const claimRole = tokenResult.claims.role as AdminRole | undefined;

          if (claimRole && ALL_STAFF_ROLES.includes(claimRole)) {
            setActiveRole(claimRole);
            if (emailLower) {
              SchoolStore.setActiveAdminSession(claimRole, emailLower);
            }
            setAuthBlockedReason(null);
            const adminTier = ['superadmin', 'admin', 'accountant', 'it_support'];
            const enrolled = (user as any).multiFactor?.enrolledFactors || [];
            if (
              process.env.NEXT_PUBLIC_REQUIRE_MFA === 'true' &&
              adminTier.includes(claimRole) &&
              enrolled.length === 0
            ) {
              setAuthBlockedReason('Mandatory MFA enrollment is required for admin-tier accounts.');
            }
          } else if (!local) {
            setAuthBlockedReason('Your account does not hold an administrative staff role.');
          }
        } catch (err) {
          console.error(err);
        }
      } else if (!local) {
        setAuthBlockedReason('Authentication required to access the Admin Command Center.');
      }
    });

    return () => {
      unsubscribe();
      evs.forEach((ev) => window.removeEventListener(ev, syncLayoutStore));
    };
  }, []);

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/session', { method: 'DELETE' }).catch(() => {});
      await signOut(auth);
      if (typeof window !== 'undefined') {
        localStorage.removeItem('mcs_dev_role');
        localStorage.removeItem('mcs_admin_email');
      }
      router.push('/login?mode=staff');
    } catch (err) {
      console.error(err);
    }
  };

  const visibleNavItems = useMemo(
    () => adminNavItems.filter((item) => item.roles.includes(activeRole)),
    [activeRole]
  );

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const results: { label: string; sub: string; href: string; tag: string }[] = [];

    for (const item of visibleNavItems) {
      if (item.label.toLowerCase().includes(q)) {
        results.push({ label: item.label, sub: item.section, href: item.href, tag: 'Module' });
      }
    }
    if (isAdminRouteAllowed(activeRole, '/admin/students')) {
      const allowedClassIds = new Set(
        SchoolStore.getClassesForUser(activeRole, userEmail).map((c) => c.id)
      );
      for (const s of SchoolStore.getStudents()) {
        if (activeRole === 'teacher' && !allowedClassIds.has(s.classId)) continue;
        const full = `${s.firstName} ${s.lastName} ${s.studentId}`.toLowerCase();
        if (full.includes(q)) {
          results.push({
            label: `${s.firstName} ${s.lastName} (${s.studentId})`,
            sub: `${s.className}-${s.sectionName} • Roll #${s.rollNo}`,
            href: activeRole === 'teacher' ? '/admin/classes' : '/admin/students',
            tag: 'Student',
          });
        }
      }
    }
    return results.slice(0, 7);
  }, [searchQuery, visibleNavItems, activeRole, userEmail]);

  if (authBlockedReason) {
    return (
      <div className="min-h-screen bg-[#F5F5F7] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-3xl p-8 text-center space-y-4 border border-black/[0.06] shadow-xl">
          <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-700 mx-auto flex items-center justify-center text-xl">
            🔒
          </div>
          <h1 className="text-lg font-semibold text-[#1D1D1F]">Admin Access Restricted</h1>
          <p className="text-xs text-[#6E6E73] leading-relaxed">{authBlockedReason}</p>
          <div className="pt-2 flex justify-center gap-3">
            <Link
              href="/login?mode=staff"
              className="px-5 py-2.5 rounded-full bg-[#0071E3] text-white text-xs font-semibold"
            >
              Sign In
            </Link>
            <Link
              href="/"
              className="px-5 py-2.5 rounded-full bg-[#F5F5F7] text-[#1D1D1F] text-xs font-semibold"
            >
              Public Website
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const sections = Array.from(new Set(visibleNavItems.map((i) => i.section)));

  return (
    <div className="min-h-screen bg-[#F5F5F7] text-[#1D1D1F] flex flex-col font-sans antialiased">
      {/* Apple-style Frosted Glass Command Bar */}
      <header className="h-16 bg-white/80 backdrop-blur-2xl border-b border-black/[0.06] flex items-center justify-between px-4 sm:px-6 sticky top-0 z-40 gap-3">
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="lg:hidden p-2 rounded-xl text-[#1D1D1F] hover:bg-black/[0.05]"
            aria-label="Toggle navigation drawer"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>

          <button
            type="button"
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            className="hidden lg:inline-flex p-2 rounded-xl text-[#6E6E73] hover:bg-black/[0.05] hover:text-[#1D1D1F]"
            aria-label="Collapse sidebar"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M4 6h16M4 12h10M4 18h16" />
            </svg>
          </button>

          <Link href="/admin" className="flex items-center gap-2.5">
            <div className="relative w-9 h-9 rounded-2xl overflow-hidden bg-white p-0.5 border border-black/[0.08] shrink-0">
              <Image
                src="/images/logo.png"
                alt="Public School Logo"
                fill
                sizes="36px"
                className="object-contain p-0.5"
              />
            </div>
            <div className="leading-tight">
              <span className="font-semibold text-sm text-[#1D1D1F] block tracking-tight">
                Public School
              </span>
              <span className="text-[10px] font-medium text-[#6E6E73] block">
                {formatAdminRoleLabel(activeRole)} Workspace
              </span>
            </div>
          </Link>
        </div>

        {/* Search (Desktop) */}
        <div className="hidden md:block flex-1 max-w-sm relative">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search students, classes, modules..."
            className="w-full pl-9 pr-4 py-2 rounded-full border border-black/[0.06] bg-black/[0.04] focus:bg-white text-xs text-[#1D1D1F] focus:border-[#0071E3] outline-none transition-all"
          />
          <svg
            className="w-3.5 h-3.5 text-[#6E6E73] absolute left-3.5 top-2.5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>

          {searchResults.length > 0 && (
            <div className="absolute top-11 left-0 right-0 bg-white rounded-2xl border border-black/[0.08] shadow-xl overflow-hidden z-50 divide-y divide-black/[0.05]">
              {searchResults.map((res, idx) => (
                <Link
                  key={idx}
                  href={res.href}
                  onClick={() => setSearchQuery('')}
                  className="flex items-center justify-between px-4 py-2.5 hover:bg-[#F5F5F7] transition-colors"
                >
                  <div>
                    <p className="text-xs font-semibold text-[#1D1D1F]">{res.label}</p>
                    <p className="text-[11px] text-[#6E6E73]">{res.sub}</p>
                  </div>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#F5F5F7] text-[#6E6E73]">
                    {res.tag}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F5F5F7] border border-black/[0.08] text-[11px] font-semibold text-[#1D1D1F]">
            {activeRole === 'superadmin' ? '👑 ' : '🛡️ '}
            {formatAdminRoleLabel(activeRole)}
          </span>

          {/* Notifications */}
          {(isAdminRouteAllowed(activeRole, '/admin/admissions') ||
            isAdminRouteAllowed(activeRole, '/admin/fees')) && (
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowNotifs(!showNotifs)}
              className="p-2 rounded-full hover:bg-black/[0.05] text-[#1D1D1F] relative"
              aria-label="Notifications"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
              </svg>
              {(pendingCount > 0 || overdueCount > 0) && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500" />
              )}
            </button>

            {showNotifs && (
              <div className="absolute right-0 top-11 w-72 bg-white rounded-3xl border border-black/[0.08] shadow-xl p-4 space-y-2.5 z-50 text-xs">
                <p className="font-semibold text-[#1D1D1F] border-b border-black/[0.06] pb-2">
                  Notifications
                </p>
                {isAdminRouteAllowed(activeRole, '/admin/admissions') && (
                  <Link
                    href="/admin/admissions"
                    onClick={() => setShowNotifs(false)}
                    className="block p-2.5 rounded-2xl bg-sky-50 text-sky-900"
                  >
                    📋 {pendingCount} pending admission reviews
                  </Link>
                )}
                {isAdminRouteAllowed(activeRole, '/admin/fees') && (
                  <Link
                    href="/admin/fees"
                    onClick={() => setShowNotifs(false)}
                    className="block p-2.5 rounded-2xl bg-rose-50 text-rose-900"
                  >
                    💳 {overdueCount} overdue fee invoices
                  </Link>
                )}
              </div>
            )}
          </div>
          )}

          <button
            type="button"
            onClick={handleLogout}
            className="px-3.5 py-1.5 rounded-full bg-black/[0.05] hover:bg-black/[0.09] text-xs font-semibold text-[#1D1D1F]"
          >
            Sign Out
          </button>
        </div>
      </header>

      <div className="flex-1 flex relative">
        {/* Mobile Backdrop */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 bg-black/30 backdrop-blur-xs z-40 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Apple-style Sidebar */}
        <aside
          className={`fixed lg:sticky top-16 left-0 z-50 h-[calc(100vh-4rem)] bg-white/95 backdrop-blur-xl border-r border-black/[0.06] flex flex-col transition-all duration-200 ${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
          } ${sidebarCollapsed ? 'lg:w-20' : 'w-64'}`}
        >
          <div className="flex-1 overflow-y-auto py-4 px-3 space-y-5">
            {sections.map((section) => {
              const sectionItems = visibleNavItems.filter((i) => i.section === section);
              return (
                <div key={section} className="space-y-1">
                  {!sidebarCollapsed && (
                    <p className="px-3 text-[10px] font-semibold uppercase tracking-wider text-[#86868B] mb-1.5">
                      {section}
                    </p>
                  )}
                  {sectionItems.map((item) => {
                    const isActive =
                      item.href === '/admin'
                        ? pathname === '/admin'
                        : pathname.startsWith(item.href);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setSidebarOpen(false)}
                        title={item.label}
                        className={`flex items-center gap-3 px-3 py-2.5 rounded-2xl text-xs font-medium transition-all ${
                          isActive
                            ? 'bg-[#0071E3] text-white shadow-2xs'
                            : 'text-[#1D1D1F]/80 hover:bg-black/[0.045] hover:text-[#1D1D1F]'
                        } ${sidebarCollapsed ? 'justify-center' : ''}`}
                      >
                        <span className="text-base leading-none">{item.icon}</span>
                        {!sidebarCollapsed && (
                          <span className="flex-1 flex items-center justify-between gap-2">
                            <span>{item.label}</span>
                            {item.href === '/admin/approvals' && pendingApprovalsCount > 0 && (
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  isActive
                                    ? 'bg-white text-[#0071E3]'
                                    : 'bg-amber-500 text-white'
                                }`}
                              >
                                {pendingApprovalsCount}
                              </span>
                            )}
                          </span>
                        )}
                      </Link>
                    );
                  })}
                </div>
              );
            })}
          </div>

          {!sidebarCollapsed && (
            <div className="p-4 border-t border-black/[0.06] bg-[#F5F5F7]/70 space-y-2">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-[#1D1D1F] text-white text-xs font-semibold flex items-center justify-center shrink-0">
                  {userEmail[0]?.toUpperCase() || 'A'}
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-[#1D1D1F] truncate">{userEmail}</p>
                  <p className="text-[10px] text-[#6E6E73] capitalize">{activeRole}</p>
                </div>
              </div>
              <Link
                href="/portal"
                className="block text-center py-1.5 rounded-full bg-white border border-black/[0.08] text-[11px] font-semibold text-[#1D1D1F] hover:bg-slate-50"
              >
                Student Portal &rarr;
              </Link>
            </div>
          )}
        </aside>

        {/* Main Workspace */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 pb-24 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Dock (One-Handed Phone Navigation) */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/90 backdrop-blur-2xl border-t border-black/[0.08] px-2 py-2 grid grid-cols-4 gap-1">
        <Link
          href="/admin"
          className={`flex flex-col items-center justify-center py-1 rounded-xl text-[10px] font-semibold ${
            pathname === '/admin' ? 'text-[#0071E3]' : 'text-[#6E6E73]'
          }`}
        >
          <span className="text-base">📊</span>
          <span>Home</span>
        </Link>
        <Link
          href="/admin/classes"
          className={`flex flex-col items-center justify-center py-1 rounded-xl text-[10px] font-semibold ${
            pathname.startsWith('/admin/classes') ? 'text-[#0071E3]' : 'text-[#6E6E73]'
          }`}
        >
          <span className="text-base">📁</span>
          <span>Classes</span>
        </Link>
        <Link
          href="/admin/students"
          className={`flex flex-col items-center justify-center py-1 rounded-xl text-[10px] font-semibold ${
            pathname.startsWith('/admin/students') ? 'text-[#0071E3]' : 'text-[#6E6E73]'
          }`}
        >
          <span className="text-base">🎓</span>
          <span>Students</span>
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(true)}
          className="flex flex-col items-center justify-center py-1 rounded-xl text-[10px] font-semibold text-[#6E6E73]"
        >
          <span className="text-base">☰</span>
          <span>Menu</span>
        </button>
      </nav>
    </div>
  );
}
