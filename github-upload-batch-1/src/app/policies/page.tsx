import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Governance & Policies | Public School',
  description: 'Data privacy, child safeguarding, and accessibility policies of Public School.'
};

export default function PoliciesPage() {
  return (
    <div className="space-y-16 py-12 sm:py-16">
      {/* Header */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl space-y-3">
          <span className="text-xs font-semibold text-brand-600 uppercase tracking-wider">
            Governance
          </span>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-slate-900">
            Policies & compliance.
          </h1>
          <p className="text-base text-slate-600 leading-relaxed">
            Institutional standards ensuring child protection, data privacy, and digital accessibility.
          </p>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Privacy */}
        <section id="privacy" className="bg-white rounded-2xl border border-slate-200/80 p-8 shadow-sm space-y-3">
          <span className="text-xs font-semibold text-brand-600 uppercase tracking-wider">Data Protection</span>
          <h2 className="text-xl font-bold text-slate-900">Privacy & FERPA/GDPR Alignment</h2>
          <div className="text-xs sm:text-sm text-slate-600 leading-relaxed space-y-2">
            <p>
              Personal student records, academic evaluations, counseling notes, and family financial data are strictly confidential. We never monetize or share student information with third-party advertising networks.
            </p>
            <p>
              All sensitive financial details and administrator contact data are secured via Cloud KMS envelope encryption at the application layer.
            </p>
          </div>
        </section>

        {/* Safeguarding */}
        <section id="safeguarding" className="bg-white rounded-2xl border border-slate-200/80 p-8 shadow-sm space-y-3">
          <span className="text-xs font-semibold text-brand-600 uppercase tracking-wider">Student Safety</span>
          <h2 className="text-xl font-bold text-slate-900">Child Protection & POCSO Policy</h2>
          <div className="text-xs sm:text-sm text-slate-600 leading-relaxed space-y-2">
            <p>
              Public School enforces a zero-tolerance policy regarding child harassment, discrimination, or neglect. All staff and transport contractors undergo mandatory background verification and annual safeguarding training.
            </p>
            <p>
              Direct concerns can be addressed to <a href="mailto:safeguarding@publicschool.example.org" className="text-brand-600 underline">safeguarding@publicschool.example.org</a>.
            </p>
          </div>
        </section>

        {/* Accessibility */}
        <section id="accessibility" className="bg-white rounded-2xl border border-slate-200/80 p-8 shadow-sm space-y-3">
          <span className="text-xs font-semibold text-brand-600 uppercase tracking-wider">Inclusion</span>
          <h2 className="text-xl font-bold text-slate-900">Accessibility Statement (WCAG 2.1 AA)</h2>
          <div className="text-xs sm:text-sm text-slate-600 leading-relaxed space-y-2">
            <p>
              We are committed to providing an accessible web experience for all users. Our portal supports full keyboard navigation, high-contrast visual ratios, and screen-reader compatibility.
            </p>
          </div>
        </section>

        <div className="text-center pt-2">
          <Link href="/" className="text-xs font-semibold text-brand-600 hover:underline">
            &larr; Return to Home
          </Link>
        </div>
      </div>
    </div>
  );
}
