'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';

export const CookieConsent: React.FC = () => {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const consent = localStorage.getItem('mcs_cookie_consent');
    if (!consent) {
      setIsVisible(true);
    }
  }, []);

  const handleAccept = () => {
    localStorage.setItem('mcs_cookie_consent', 'accepted');
    setIsVisible(false);
  };

  const handleDecline = () => {
    localStorage.setItem('mcs_cookie_consent', 'essential_only');
    setIsVisible(false);
  };

  if (!isVisible) return null;

  return (
    <div
      role="region"
      aria-label="Cookie consent banner"
      className="fixed bottom-0 inset-x-0 z-50 bg-slate-900/95 backdrop-blur-md text-white border-t-2 border-amber-400 p-4 sm:p-5 shadow-2xl transition-all"
    >
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="space-y-1 text-sm text-slate-200 max-w-3xl">
          <p className="font-semibold text-white">Privacy & Cookie Preferences</p>
          <p className="leading-relaxed">
            We use essential cookies to maintain secure sessions and platform functionality. Student and parent portal areas never track personal data for third-party advertising. Learn more in our{' '}
            <Link href="/policies" className="text-amber-300 underline hover:text-white">
              Privacy Policy
            </Link>.
          </p>
        </div>
        <div className="flex items-center space-x-3 w-full md:w-auto shrink-0">
          <button
            type="button"
            onClick={handleDecline}
            className="flex-1 md:flex-initial px-4 py-2 text-xs font-semibold rounded-md border border-slate-500 text-slate-200 hover:bg-slate-800 transition-colors"
          >
            Essential Only
          </button>
          <button
            type="button"
            onClick={handleAccept}
            className="flex-1 md:flex-initial px-5 py-2 text-xs font-bold rounded-md bg-amber-400 text-slate-950 hover:bg-amber-300 shadow transition-colors"
          >
            Accept All
          </button>
        </div>
      </div>
    </div>
  );
};
