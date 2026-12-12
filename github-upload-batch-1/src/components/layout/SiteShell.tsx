'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import { CookieConsent } from '@/components/ui/CookieConsent';

/**
 * Conditionally renders the public website Navbar, Footer, and CookieConsent.
 * Dedicated workspace shells (/admin and /portal) render their own full-viewport chrome
 * so navigation bars do not stack.
 */
export function SiteShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '';
  const isWorkspaceRoute =
    pathname.startsWith('/admin') ||
    pathname.startsWith('/portal');

  if (isWorkspaceRoute) {
    return <>{children}</>;
  }

  return (
    <>
      <a href="#main-content" className="skip-to-content">
        Skip to main content
      </a>
      <Navbar />
      <main id="main-content" className="flex-1 focus:outline-none">
        {children}
      </main>
      <Footer />
      <CookieConsent />
    </>
  );
}
