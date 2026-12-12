'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { SchoolStore, StoredStudent } from '@/lib/store/schoolData';

export default function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [student, setStudent] = useState<StoredStudent | null>(null);

  const loadStudent = () => {
    const active = SchoolStore.getActivePortalStudent();
    setStudent(active);
    return active;
  };

  useEffect(() => {
    const syncPortalFromServer = () => {
      const active = loadStudent();
      const targetId =
        active?.studentId ||
        (typeof window !== 'undefined' ? localStorage.getItem('mcs_portal_student_id') || '' : '');
      if (!targetId) return;
      fetch(
        `/api/store/sync?studentId=${encodeURIComponent(targetId)}${
          active?.classId ? `&classId=${encodeURIComponent(active.classId)}` : ''
        }&_t=${Date.now()}`,
        { cache: 'no-store' }
      )
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.ok) {
            SchoolStore.replaceStudentPortalData(targetId, data, active?.classId);
            setStudent(SchoolStore.getActivePortalStudent());
          }
        })
        .catch(() => {});
    };

    syncPortalFromServer();
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncPortalFromServer();
      }
    };
    window.addEventListener('focus', syncPortalFromServer);
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('mcs_store_mcs_students', loadStudent);
    window.addEventListener('mcs_portal_session_change', loadStudent);
    return () => {
      window.removeEventListener('focus', syncPortalFromServer);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('mcs_store_mcs_students', loadStudent);
      window.removeEventListener('mcs_portal_session_change', loadStudent);
    };
  }, [pathname]);

  const handleSignOut = async () => {
    await fetch('/api/portal/session', { method: 'DELETE' }).catch(() => {});
    if (typeof window !== 'undefined') {
      localStorage.removeItem('mcs_portal_student_id');
      window.dispatchEvent(new Event('mcs_portal_session_change'));
    }
    router.push('/login');
  };

  const navLinks = [
    { name: 'Overview', href: '/portal' },
    { name: 'Admit Card', href: '/portal/admit-card' },
    { name: 'Report Cards', href: '/portal/academics' },
    { name: 'Attendance', href: '/portal/attendance' },
    { name: 'Fees & Bus', href: '/portal/fees' },
  ];

  const fullName = student ? `${student.firstName} ${student.lastName}` : 'Student';
  const initials = student
    ? `${student.firstName?.[0] || ''}${student.lastName?.[0] || ''}`.toUpperCase()
    : 'MC';

  return (
    <div className="min-h-screen bg-[#F5F5F7] text-[#1D1D1F] flex flex-col font-sans antialiased">
      {/* Apple-style Frosted Glass Header */}
      <header className="sticky top-0 z-30 bg-white/80 backdrop-blur-2xl border-b border-black/[0.06]">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          {/* Brand */}
          <Link href="/portal" className="flex items-center gap-3 shrink-0 group">
            <div className="relative w-10 h-10 rounded-2xl overflow-hidden bg-white p-0.5 border border-black/[0.08] shadow-2xs group-hover:scale-[1.03] transition-transform">
              <Image
                src="/images/logo.png"
                alt="Public School"
                fill
                sizes="40px"
                className="object-contain p-0.5"
              />
            </div>
            <div className="leading-tight">
              <span className="text-sm font-semibold tracking-tight text-[#1D1D1F] block">
                Public School
              </span>
              <span className="text-[11px] font-medium text-[#6E6E73]">
                Student &amp; Parent Portal
              </span>
            </div>
          </Link>

          {/* Desktop Segmented Navigation */}
          <nav className="hidden md:flex items-center p-1 bg-black/[0.045] rounded-full">
            {navLinks.map((link) => {
              const isActive =
                link.href === '/portal'
                  ? pathname === '/portal'
                  : pathname.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`px-4 py-1.5 rounded-full text-xs font-medium transition-all ${
                    isActive
                      ? 'bg-white text-[#1D1D1F] shadow-[0_1px_3px_rgba(0,0,0,0.08)]'
                      : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                  }`}
                >
                  {link.name}
                </Link>
              );
            })}
          </nav>

          {/* Student Profile Pill & Actions */}
          <div className="flex items-center gap-2.5 shrink-0">
            {student && (
              <div className="hidden sm:flex items-center gap-2.5 pl-1.5 pr-3 py-1 rounded-full bg-white border border-black/[0.06] shadow-2xs">
                <div className="w-7 h-7 rounded-full bg-[#0071E3] bg-gradient-to-br from-[#0071E3] to-[#2997FF] text-white text-[11px] font-semibold flex items-center justify-center">
                  {initials}
                </div>
                <div className="leading-tight">
                  <p className="text-xs font-semibold text-[#1D1D1F]">{fullName}</p>
                  <p className="text-[10px] font-mono text-[#6E6E73]">{student.studentId}</p>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={handleSignOut}
              className="px-3.5 py-1.5 rounded-full text-xs font-medium text-[#1D1D1F] bg-black/[0.05] hover:bg-black/[0.09] transition-colors"
            >
              Sign Out
            </button>
          </div>
        </div>

        {/* Mobile Segmented Navigation */}
        <div className="md:hidden px-4 pb-2.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {navLinks.map((link) => {
            const isActive =
              link.href === '/portal'
                ? pathname === '/portal'
                : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all ${
                  isActive
                    ? 'bg-[#1D1D1F] text-white'
                    : 'bg-black/[0.045] text-[#6E6E73]'
                }`}
              >
                {link.name}
              </Link>
            );
          })}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-8 py-8">
        {children}
      </main>

      {/* Minimal Apple-style Footer */}
      <footer className="py-6 border-t border-black/[0.06] text-center text-xs text-[#6E6E73]">
        <div className="max-w-6xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <p>Public School &bull; Academic Session 2026–27</p>
          <div className="flex items-center gap-4">
            <Link href="/" className="hover:text-[#1D1D1F] transition-colors">
              School Website
            </Link>
            <Link href="/login" className="hover:text-[#1D1D1F] transition-colors">
              Switch Account
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
