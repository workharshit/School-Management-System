'use client';

import React, { useEffect, useState } from 'react';
import { SchoolStore, StoredGalleryItem } from '@/lib/store/schoolData';

export default function GalleryPage() {
  const [items, setItems] = useState<StoredGalleryItem[]>([]);
  const [activeCategory, setActiveCategory] = useState<
    'all' | 'campus' | 'academics' | 'sports' | 'cultural'
  >('all');
  const [selectedItem, setSelectedItem] = useState<StoredGalleryItem | null>(null);

  const loadGallery = () => {
    setItems(SchoolStore.getGallery());
  };

  useEffect(() => {
    loadGallery();
    fetch(`/api/cms/feed?_t=${Date.now()}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.ok && Array.isArray(data.gallery) && data.gallery.length > 0) {
          SchoolStore.hydrateGallery(data.gallery);
          loadGallery();
        }
      })
      .catch(() => {});
    window.addEventListener('mcs_store_mcs_gallery', loadGallery);
    return () => window.removeEventListener('mcs_store_mcs_gallery', loadGallery);
  }, []);

  const filtered =
    activeCategory === 'all'
      ? items
      : items.filter((item) => item.category === activeCategory);

  return (
    <div className="min-h-screen bg-[#F5F5F7] text-[#1D1D1F] py-12 sm:py-20 px-4 sm:px-6 antialiased">
      <div className="max-w-6xl mx-auto space-y-10">
        {/* Apple-style Minimal Header */}
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-6">
          <div className="space-y-2">
            <span className="inline-flex px-3 py-1 rounded-full bg-white border border-black/[0.06] text-[11px] font-semibold text-[#0071E3] uppercase tracking-wider">
              Campus Gallery
            </span>
            <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight text-[#1D1D1F]">
              Moments at Campus.
            </h1>
          </div>

          {/* Frosted Filter Pills */}
          <div className="flex items-center gap-1 p-1 bg-black/[0.05] rounded-full overflow-x-auto no-scrollbar self-start sm:self-auto">
            {(['all', 'campus', 'academics', 'sports', 'cultural'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold capitalize whitespace-nowrap transition-all ${
                  activeCategory === cat
                    ? 'bg-white text-[#1D1D1F] shadow-2xs'
                    : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </header>

        {/* Gallery Grid */}
        {filtered.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 text-center border border-black/[0.06] shadow-[0_4px_20px_rgba(0,0,0,0.03)] space-y-2">
            <p className="text-base font-semibold text-[#1D1D1F]">No photos in this category yet</p>
            <p className="text-xs text-[#6E6E73]">
              Campus photos uploaded from Admin CMS appear here automatically.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((item) => (
              <div
                key={item.id}
                onClick={() => setSelectedItem(item)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') setSelectedItem(item);
                }}
                className="group bg-white rounded-3xl border border-black/[0.06] overflow-hidden shadow-[0_4px_20px_rgba(0,0,0,0.04)] hover:shadow-[0_12px_36px_rgba(0,0,0,0.08)] transition-all cursor-pointer text-left"
              >
                <div className="relative h-56 bg-slate-900 overflow-hidden">
                  <img
                    src={item.image}
                    alt={item.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <span className="absolute top-3 left-3 px-2.5 py-0.5 rounded-full bg-black/50 backdrop-blur-md text-white text-[10px] font-semibold uppercase tracking-wide">
                    {item.category}
                  </span>
                </div>
                <div className="p-5 space-y-1">
                  <h2 className="font-semibold text-sm text-[#1D1D1F] group-hover:text-[#0071E3] transition-colors">
                    {item.title}
                  </h2>
                  {item.caption && (
                    <p className="text-xs text-[#6E6E73] leading-relaxed">{item.caption}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Lightbox Modal */}
      {selectedItem && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setSelectedItem(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-2xl w-full p-5 sm:p-6 space-y-4 shadow-2xl border border-black/[0.08]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="px-3 py-1 rounded-full bg-[#F5F5F7] text-[11px] font-semibold uppercase text-[#0071E3]">
                {selectedItem.category}
              </span>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="w-8 h-8 rounded-full bg-[#F5F5F7] text-[#6E6E73] hover:text-[#1D1D1F] text-sm font-semibold"
              >
                ✕
              </button>
            </div>
            <div className="rounded-2xl overflow-hidden bg-black">
              <img
                src={selectedItem.image}
                alt={selectedItem.title}
                className="w-full max-h-[65vh] object-contain mx-auto"
              />
            </div>
            <div>
              <h3 className="text-base font-semibold text-[#1D1D1F]">{selectedItem.title}</h3>
              {selectedItem.caption && (
                <p className="text-xs text-[#6E6E73] mt-1">{selectedItem.caption}</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
