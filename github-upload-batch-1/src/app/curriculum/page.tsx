'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { SchoolStore, StoredCurriculumContent } from '@/lib/store/schoolData';

export default function CurriculumPage() {
  const [content, setContent] = useState<StoredCurriculumContent>(() =>
    SchoolStore.getCurriculumContent()
  );

  useEffect(() => {
    const refresh = () => setContent(SchoolStore.getCurriculumContent());
    refresh();
    window.addEventListener('mcs_store_mcs_curriculum_content', refresh);
    return () =>
      window.removeEventListener('mcs_store_mcs_curriculum_content', refresh);
  }, []);

  return (
    <div className="min-h-screen bg-[#F5F5F7] text-[#1D1D1F] py-12 sm:py-20 antialiased">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-14">
        {/* Header */}
        <header className="max-w-3xl space-y-3">
          <span className="inline-flex px-3 py-1 rounded-full bg-white border border-black/[0.06] text-[11px] font-semibold text-[#0071E3] uppercase tracking-wider">
            {content.heroBadge}
          </span>
          <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight text-[#1D1D1F]">
            {content.heroTitle}
          </h1>
          <p className="text-base text-[#6E6E73] leading-relaxed">{content.heroSubtitle}</p>
        </header>

        {/* Academic Stages */}
        <section className="space-y-5">
          {content.stages.map((stage, idx) => (
            <div
              key={idx}
              className="bg-white rounded-3xl border border-black/[0.06] p-6 sm:p-8 space-y-4 shadow-[0_4px_20px_rgba(0,0,0,0.03)]"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-black/[0.05] pb-4">
                <h2 className="text-xl font-semibold text-[#1D1D1F]">{stage.title}</h2>
                <span className="text-xs font-semibold text-[#0071E3] bg-sky-50 px-3.5 py-1 rounded-full self-start sm:self-auto">
                  {stage.focus}
                </span>
              </div>

              <div>
                <h3 className="text-[11px] font-semibold text-[#6E6E73] uppercase tracking-wider mb-3">
                  Subjects &amp; Streams
                </h3>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs sm:text-sm text-[#1D1D1F]/80">
                  {stage.subjects.map((subj, sIdx) => (
                    <li key={sIdx} className="flex items-center gap-2.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#0071E3] shrink-0" />
                      <span>{subj}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </section>

        {/* CTA */}
        <section className="bg-white rounded-3xl border border-black/[0.06] p-8 text-center space-y-4 shadow-[0_4px_20px_rgba(0,0,0,0.03)] max-w-3xl mx-auto">
          <h3 className="text-2xl font-semibold text-[#1D1D1F]">{content.ctaTitle}</h3>
          <p className="text-sm text-[#6E6E73]">{content.ctaSubtitle}</p>
          <Link
            href="/admissions"
            className="inline-flex px-6 py-2.5 rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white text-xs font-semibold transition-all shadow-2xs"
          >
            Apply Online &rarr;
          </Link>
        </section>
      </div>
    </div>
  );
}
