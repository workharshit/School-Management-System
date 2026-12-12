'use client';

import React, { useEffect, useState } from 'react';
import { SchoolStore, StoredCircular, StoredNewsItem } from '@/lib/store/schoolData';

export default function NewsPage() {
  const [newsList, setNewsList] = useState<StoredNewsItem[]>([]);
  const [circularList, setCircularList] = useState<StoredCircular[]>([]);

  useEffect(() => {
    const refresh = () => {
      setNewsList(SchoolStore.getNews());
      setCircularList(SchoolStore.getCirculars());
    };
    refresh();
    fetch(`/api/cms/feed?_t=${Date.now()}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.ok) {
          if (Array.isArray(data.news)) {
            SchoolStore.hydrateNews(data.news);
            setNewsList(data.news);
          }
          if (Array.isArray(data.circulars)) {
            SchoolStore.hydrateCirculars(data.circulars);
            setCircularList(data.circulars);
          }
        }
      })
      .catch(() => {});
    window.addEventListener('mcs_store_mcs_news', refresh);
    window.addEventListener('mcs_store_mcs_circulars', refresh);
    return () => {
      window.removeEventListener('mcs_store_mcs_news', refresh);
      window.removeEventListener('mcs_store_mcs_circulars', refresh);
    };
  }, []);

  return (
    <div className="min-h-screen bg-[#F5F5F7] text-[#1D1D1F] py-12 sm:py-20 px-4 sm:px-6 antialiased">
      <div className="max-w-6xl mx-auto space-y-12">
        {/* Apple-style Header */}
        <header className="text-center space-y-3">
          <span className="inline-flex px-3.5 py-1 rounded-full bg-white border border-black/[0.06] text-[11px] font-semibold text-[#0071E3] tracking-wide uppercase">
            Campus Bulletin
          </span>
          <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight text-[#1D1D1F]">
            News &amp; Official Circulars.
          </h1>
          <p className="text-sm sm:text-base text-[#6E6E73] max-w-2xl mx-auto">
            Verified notices, circulars, and campus announcements published by Public School Administration.
          </p>
        </header>

        {/* News Section */}
        <section className="space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold tracking-tight text-[#1D1D1F]">
              Latest Announcements
            </h2>
            <span className="text-xs font-medium text-[#6E6E73]">
              {newsList.length} {newsList.length === 1 ? 'Notice' : 'Notices'}
            </span>
          </div>

          {newsList.length === 0 ? (
            <div className="bg-white rounded-3xl p-10 text-center border border-black/[0.06] shadow-[0_4px_20px_rgba(0,0,0,0.03)] space-y-1.5">
              <p className="text-sm font-semibold text-[#1D1D1F]">
                No official news announcements published yet.
              </p>
              <p className="text-xs text-[#6E6E73]">
                Updates published from the School Admin panel will appear here automatically.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {newsList.map((item) => (
                <article
                  key={item.id}
                  className="bg-white rounded-3xl p-6 sm:p-7 border border-black/[0.06] shadow-[0_4px_20px_rgba(0,0,0,0.03)] hover:shadow-[0_12px_32px_rgba(0,0,0,0.06)] transition-all flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-3 py-1 rounded-full bg-sky-50 text-[#0071E3] text-[11px] font-semibold uppercase tracking-wide">
                        {item.category}
                      </span>
                      <time className="text-xs font-medium text-[#6E6E73]">{item.date}</time>
                    </div>
                    <h3 className="text-lg sm:text-xl font-semibold tracking-tight text-[#1D1D1F]">
                      {item.title}
                    </h3>
                    <p className="text-sm text-[#6E6E73] leading-relaxed">{item.summary}</p>
                  </div>
                  <div className="pt-3 border-t border-black/[0.05] text-[11px] font-medium text-[#6E6E73]">
                    Published by Public School Office
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Official Circulars Section */}
        <section className="space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold tracking-tight text-[#1D1D1F]">
              Official Circulars
            </h2>
            <span className="text-xs font-medium text-[#6E6E73]">
              {circularList.length} {circularList.length === 1 ? 'Circular' : 'Circulars'}
            </span>
          </div>

          {circularList.length === 0 ? (
            <div className="bg-white rounded-3xl p-8 text-center border border-black/[0.06] shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
              <p className="text-sm font-semibold text-[#1D1D1F]">No circulars issued yet.</p>
            </div>
          ) : (
            <div className="bg-white rounded-3xl border border-black/[0.06] shadow-[0_4px_20px_rgba(0,0,0,0.03)] divide-y divide-black/[0.05] overflow-hidden">
              {circularList.map((circ) => (
                <div
                  key={circ.id}
                  className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-[#F5F5F7]/60 transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    {circ.isNew && (
                      <span className="px-2 py-0.5 rounded-full bg-[#0071E3] text-white text-[10px] font-bold uppercase tracking-wide">
                        New
                      </span>
                    )}
                    <p className="text-sm font-medium text-[#1D1D1F]">{circ.title}</p>
                  </div>
                  <span className="text-xs text-[#6E6E73] shrink-0">{circ.date}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
