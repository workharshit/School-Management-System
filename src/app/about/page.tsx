'use client';

import React, { useEffect, useState } from 'react';
import { SchoolStore, StoredAboutContent } from '@/lib/store/schoolData';

export default function AboutPage() {
  const [content, setContent] = useState<StoredAboutContent>(() =>
    SchoolStore.getAboutContent()
  );

  useEffect(() => {
    const refresh = () => setContent(SchoolStore.getAboutContent());
    refresh();
    window.addEventListener('mcs_store_mcs_about_content', refresh);
    return () => window.removeEventListener('mcs_store_mcs_about_content', refresh);
  }, []);

  return (
    <div className="min-h-screen bg-[#F5F5F7] text-[#1D1D1F] py-12 sm:py-20 antialiased">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-16">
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

        {/* Mission / Vision / Values */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white rounded-3xl border border-black/[0.06] p-7 space-y-2.5 shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
            <span className="text-[11px] font-semibold text-[#0071E3] uppercase tracking-wider">
              Our Mission
            </span>
            <h2 className="text-xl font-semibold text-[#1D1D1F]">{content.missionTitle}</h2>
            <p className="text-sm text-[#6E6E73] leading-relaxed">{content.missionText}</p>
          </div>

          <div className="bg-white rounded-3xl border border-black/[0.06] p-7 space-y-2.5 shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
            <span className="text-[11px] font-semibold text-[#0071E3] uppercase tracking-wider">
              Our Vision
            </span>
            <h2 className="text-xl font-semibold text-[#1D1D1F]">{content.visionTitle}</h2>
            <p className="text-sm text-[#6E6E73] leading-relaxed">{content.visionText}</p>
          </div>

          <div className="bg-white rounded-3xl border border-black/[0.06] p-7 space-y-2.5 shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
            <span className="text-[11px] font-semibold text-[#0071E3] uppercase tracking-wider">
              Core Values
            </span>
            <h2 className="text-xl font-semibold text-[#1D1D1F]">{content.valuesTitle}</h2>
            <p className="text-sm text-[#6E6E73] leading-relaxed">{content.valuesText}</p>
          </div>
        </section>

        {/* Leadership */}
        <section className="space-y-6">
          <div className="space-y-1">
            <span className="text-[11px] font-semibold text-[#0071E3] uppercase tracking-wider">
              Leadership
            </span>
            <h2 className="text-2xl sm:text-3xl font-semibold text-[#1D1D1F] tracking-tight">
              Messages from our directors.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {content.leadership.map((leader, i) => (
              <div
                key={i}
                className="bg-white rounded-3xl border border-black/[0.06] p-7 space-y-4 shadow-[0_4px_20px_rgba(0,0,0,0.03)]"
              >
                <p className="text-[#1D1D1F]/80 text-sm leading-relaxed italic">
                  &ldquo;{leader.message}&rdquo;
                </p>
                <div className="pt-4 border-t border-black/[0.05]">
                  <h3 className="font-semibold text-base text-[#1D1D1F]">{leader.name}</h3>
                  <p className="text-xs text-[#0071E3] font-medium">{leader.role}</p>
                  <p className="text-xs text-[#6E6E73] mt-0.5">{leader.creds}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Class-Wise Faculty Directory */}
        {content.teachers && content.teachers.length > 0 && (
          <section className="space-y-6">
            <div className="space-y-1">
              <span className="text-[11px] font-semibold text-[#0071E3] uppercase tracking-wider">
                Our Educators
              </span>
              <h2 className="text-2xl sm:text-3xl font-semibold text-[#1D1D1F] tracking-tight">
                Class-Wise Faculty &amp; Experience.
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {content.teachers.map((teacher, idx) => (
                <div
                  key={teacher.id || idx}
                  className="bg-white rounded-3xl border border-black/[0.06] p-6 shadow-[0_4px_20px_rgba(0,0,0,0.03)] flex flex-col gap-4"
                >
                  <div className="flex items-center gap-4">
                    {teacher.photoUrl ? (
                      <img
                        src={teacher.photoUrl}
                        alt={teacher.name}
                        className="w-16 h-16 rounded-2xl object-cover border border-black/[0.08] shrink-0"
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-2xl bg-[#0071E3] bg-gradient-to-br from-[#0071E3] to-[#2997FF] text-white flex items-center justify-center font-semibold text-xl shrink-0">
                        {(teacher.name || 'T').charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <h3 className="font-semibold text-base text-[#1D1D1F] truncate">
                        {teacher.name}
                      </h3>
                      {teacher.designation && (
                        <p className="text-xs font-medium text-[#0071E3] truncate">
                          {teacher.designation}
                        </p>
                      )}
                      <p className="text-[11px] text-[#6E6E73] mt-0.5">
                        Experience: <strong className="text-[#1D1D1F]">{teacher.experience}</strong>
                      </p>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-black/[0.05] text-xs">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#6E6E73] block mb-1">
                      Classes Taught
                    </span>
                    <p className="font-medium text-[#1D1D1F]">{teacher.classesTaught}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Facilities */}
        <section className="space-y-6">
          <div className="space-y-1">
            <span className="text-[11px] font-semibold text-[#0071E3] uppercase tracking-wider">
              Campus Facilities
            </span>
            <h2 className="text-2xl sm:text-3xl font-semibold text-[#1D1D1F] tracking-tight">
              Learning infrastructure.
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {content.facilities.map((fac, idx) => (
              <div
                key={idx}
                className="bg-white rounded-3xl border border-black/[0.06] p-6 space-y-2 shadow-[0_4px_20px_rgba(0,0,0,0.03)]"
              >
                <h3 className="font-semibold text-base text-[#1D1D1F]">{fac.title}</h3>
                <p className="text-xs sm:text-sm text-[#6E6E73] leading-relaxed">{fac.desc}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
