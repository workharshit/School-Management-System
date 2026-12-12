'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { doc, getDoc } from 'firebase/firestore';
import { firestore } from '@/lib/firebase/config';
import {
  DEFAULT_FEES_CONTENT,
  SchoolStore,
  StoredFeesPageContent,
} from '@/lib/store/schoolData';

export default function FeesPage() {
  const [content, setContent] = useState<StoredFeesPageContent>(DEFAULT_FEES_CONTENT);

  useEffect(() => {
    const refresh = () => setContent(SchoolStore.getFeesContent());
    refresh();

    getDoc(doc(firestore, 'cms_public', 'fees_content'))
      .then((snap) => {
        if (snap.exists()) {
          const remote = snap.data() as Partial<StoredFeesPageContent>;
          setContent((prev) => ({
            ...prev,
            ...remote,
            rows: Array.isArray(remote.rows) ? remote.rows : prev.rows,
          }));
        }
      })
      .catch(() => {});

    window.addEventListener('mcs_store_mcs_fees_content', refresh);
    return () => window.removeEventListener('mcs_store_mcs_fees_content', refresh);
  }, []);

  return (
    <div className="space-y-16 py-12 sm:py-16">
      {/* Header */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl space-y-3">
          <span className="text-xs font-semibold text-brand-600 uppercase tracking-wider">
            {content.eyebrow}
          </span>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-slate-900">
            {content.title}
          </h1>
          <p className="text-base text-slate-600 leading-relaxed">{content.subtitle}</p>
        </div>
      </div>

      {/* Table */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-sm">
          <div className="p-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">{content.scheduleTitle}</h2>
              <p className="text-xs text-slate-500">{content.scheduleNote}</p>
            </div>
            <Link
              href="/login"
              className="px-4 py-2 rounded-full bg-slate-900 text-white font-medium text-xs hover:bg-slate-800 transition-all self-start sm:self-auto"
            >
              View Fee Ledger in Portal &rarr;
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-100 text-left text-sm">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[11px] font-semibold tracking-wider">
                <tr>
                  <th scope="col" className="px-6 py-3.5">Academic Stage</th>
                  <th scope="col" className="px-6 py-3.5">One-Time Admission</th>
                  <th scope="col" className="px-6 py-3.5">Tuition / Quarter</th>
                  <th scope="col" className="px-6 py-3.5">Annual Total</th>
                  <th scope="col" className="px-6 py-3.5">Key Inclusions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {content.rows.map((tier, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/60 transition-colors">
                    <td className="px-6 py-4 font-semibold text-slate-900">{tier.grade}</td>
                    <td className="px-6 py-4 text-slate-600">{tier.admissionFee}</td>
                    <td className="px-6 py-4 font-semibold text-brand-600">{tier.tuitionPerQuarter}</td>
                    <td className="px-6 py-4 font-semibold text-slate-800">{tier.annualComposite}</td>
                    <td className="px-6 py-4 text-xs text-slate-500">{tier.includes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Payment info */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-slate-200/80 p-6 space-y-2">
            <h3 className="font-semibold text-base text-slate-900">Payment Modes</h3>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Fee payments are accepted offline at the <strong>School Accounts Counter</strong> (Cash, UPI, or Demand Draft in favor of <em>&quot;Public School&quot;</em>). Updated receipts appear automatically in the Parent Portal.
            </p>
          </div>

          <div className="bg-white rounded-xl border border-slate-200/80 p-6 space-y-2">
            <h3 className="font-semibold text-base text-slate-900">Concessions &amp; Scholarships</h3>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Please contact the School Accounts Office for eligible sibling concessions or merit scholarships.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
