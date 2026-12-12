'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { doc, getDoc } from 'firebase/firestore';
import { firestore, isFirebaseConfigured } from '@/lib/firebase/config';
import {
  DEFAULT_SYSTEM_SETTINGS,
  SchoolStore,
  StoredCircular,
  StoredGalleryItem,
  StoredNewsItem,
  StoredQuickLink,
  StoredSystemSettings,
  StoredTopper,
} from '@/lib/store/schoolData';

export default function HomePage() {
  const stats = [
    { label: 'Years of Educational Service', value: '16+' },
    { label: 'Students Enrolled', value: '2000+' },
    { label: 'Infrastructure & Labs', value: 'A+' },
    { label: 'Pass Rate (CBSE)', value: '100%' },
  ];

  const [newsList, setNewsList] = useState<StoredNewsItem[]>([]);
  const [circularList, setCircularList] = useState<StoredCircular[]>([]);
  const [galleryItems, setGalleryItems] = useState<StoredGalleryItem[]>([]);
  const [toppers, setToppers] = useState<StoredTopper[]>([]);
  const [academicLinks, setAcademicLinks] = useState<StoredQuickLink[]>([]);
  const [downloads, setDownloads] = useState<StoredQuickLink[]>([]);
  const [sysSettings, setSysSettings] = useState<StoredSystemSettings>(DEFAULT_SYSTEM_SETTINGS);

  useEffect(() => {
    const refreshData = () => {
      setNewsList(SchoolStore.getNews());
      setCircularList(SchoolStore.getCirculars());
      setGalleryItems(SchoolStore.getGallery());
      setToppers(SchoolStore.getToppers());
      setAcademicLinks(SchoolStore.getAcademicLinks());
      setDownloads(SchoolStore.getDownloads());
      setSysSettings(SchoolStore.getSystemSettings());
    };

    refreshData();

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
          if (Array.isArray(data.campusPosts)) {
            SchoolStore.hydrateCampusPosts(data.campusPosts);
          }
          if (Array.isArray(data.gallery) && data.gallery.length > 0) {
            SchoolStore.hydrateGallery(data.gallery);
            setGalleryItems(data.gallery);
          }
        }
      })
      .catch(() => {});

    if (isFirebaseConfigured) {
      getDoc(doc(firestore, 'cms_public', 'system_settings'))
        .then((snap) => {
          if (snap.exists()) {
            setSysSettings((prev) => ({ ...prev, ...(snap.data() as Partial<StoredSystemSettings>) }));
          }
        })
        .catch(() => {});

      getDoc(doc(firestore, 'cms_public', 'homepage_links'))
        .then((snap) => {
          if (snap.exists()) {
            const d = snap.data() as {
              academicLinks?: StoredQuickLink[];
              downloads?: StoredQuickLink[];
            };
            if (Array.isArray(d.academicLinks) && d.academicLinks.length > 0) {
              setAcademicLinks(d.academicLinks);
            }
            if (Array.isArray(d.downloads) && d.downloads.length > 0) {
              setDownloads(d.downloads);
            }
          }
        })
        .catch(() => {});
    }

    const evs = [
      'mcs_store_mcs_news',
      'mcs_store_mcs_circulars',
      'mcs_store_mcs_gallery',
      'mcs_store_mcs_toppers',
      'mcs_store_mcs_academic_links',
      'mcs_store_mcs_downloads',
      'mcs_store_mcs_system_settings',
    ];
    evs.forEach((ev) => window.addEventListener(ev, refreshData));

    return () => {
      evs.forEach((ev) => window.removeEventListener(ev, refreshData));
    };
  }, []);

  return (
    <div className="bg-white">
      {/* 1. Hero Banner with Charcoal Overlay & Centered Content */}
      <section className="relative shadow-lg overflow-hidden min-h-[380px] sm:min-h-[440px] md:min-h-[500px] flex items-center justify-center">
        {/* Campus Background Image */}
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: "url('/images/background.png')" }}
        />
        {/* Charcoal Overlay (rgba(52, 58, 64, 0.70)) */}
        <div className="absolute inset-0 bg-[#343a40]/75" />

        {/* Centered Hero Content */}
        <div className="relative z-10 max-w-7xl mx-auto px-4 py-14 sm:py-20 text-center text-white">
          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black mb-4 tracking-tight drop-shadow-md">
            {sysSettings.schoolName}
          </h1>
          <p className="text-base sm:text-xl font-light mb-8 max-w-3xl mx-auto leading-relaxed drop-shadow-sm">
            <span className="font-bold text-yellow-300 text-lg sm:text-2xl block mb-1">
              {sysSettings.trustName}
            </span>
            Nurturing potential and shaping futures through holistic development and academic rigor.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            {sysSettings.admissionsOpen && (
              <Link
                href="/admissions"
                className="inline-block bg-[#00b8e6] text-gray-900 font-extrabold py-3.5 px-8 rounded-full text-base sm:text-lg shadow-2xl hover:bg-cyan-300 transition duration-300 transform hover:scale-105"
              >
                Apply for Admission
              </Link>
            )}
            <Link
              href="/login"
              className="inline-flex items-center gap-2 bg-white/15 text-white font-semibold py-2.5 px-6 rounded-full text-sm sm:text-base backdrop-blur-sm border border-white/30 hover:bg-white/25 transition duration-300"
            >
              <span>Student &amp; Staff Portal</span>
            </Link>
          </div>
        </div>
      </section>

      {/* 2. Main 4-Column Grid Layout */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 grid grid-cols-1 lg:grid-cols-4 gap-6">
        
        {/* Main Center Section (Columns 1 & 2) */}
        <section className="lg:col-span-2 space-y-6 order-2 lg:order-1">
          
          {/* Card: Public School at a Glance */}
          <div className="bg-white p-6 rounded-lg shadow-md border-t-8 border-[#00b8e6] border-x border-b border-gray-100">
            <h2 className="text-lg sm:text-xl font-extrabold text-[#343a40] mb-3 border-b-4 border-[#00b8e6] inline-block pb-1">
              PUBLIC SCHOOL AT A GLANCE
            </h2>
            <p className="text-gray-700 mb-5 text-sm leading-relaxed">
              Public School is a modern co-educational K-12 institution dedicated to providing a comprehensive CBSE curriculum from Pre-Nursery to Class XII, focusing on intellectual, physical, and moral development.
            </p>
            <div className="grid grid-cols-2 gap-4 text-center">
              {stats.map((stat, i) => (
                <div key={i} className="bg-gray-50 p-4 rounded-md border border-gray-200">
                  <p className="text-[#343a40] text-2xl font-black">{stat.value}</p>
                  <p className="text-xs text-gray-600 font-medium mt-1">{stat.label}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Card: Messages from the Leadership */}
          <div className="bg-white p-6 rounded-lg shadow-md border border-gray-100">
            <h2 className="text-lg sm:text-xl font-extrabold text-[#343a40] mb-4 border-b-4 border-[#00b8e6] inline-block pb-1">
              MESSAGES FROM THE LEADERSHIP
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Principal */}
              <div className="p-4 border border-gray-100 rounded-lg shadow-xs bg-slate-50/50">
                <h3 className="text-sm font-extrabold text-[#00b8e6] mb-3 uppercase tracking-wide">
                  PRINCIPAL&apos;S ADDRESS
                </h3>
                <div className="flex items-start space-x-3 mb-3">
                  <div className="w-12 h-12 rounded-full bg-[#343a40] text-[#00b8e6] font-bold flex items-center justify-center shrink-0 text-sm shadow">
                    P1
                  </div>
                  <div>
                    <p className="font-bold text-gray-900 text-sm">Dr. Eleanor Vance</p>
                    <p className="text-xs text-gray-500">Principal, Public School</p>
                  </div>
                </div>
                <p className="text-gray-700 text-xs sm:text-sm italic leading-relaxed">
                  &ldquo;Our core vision is centered on creating a learning environment that encourages curiosity, resilience, and a deep sense of community. We strive to provide a foundation that is both academically rigorous and rich in ethical values.&rdquo;
                </p>
              </div>

              {/* Director */}
              <div className="p-4 border border-gray-100 rounded-lg shadow-xs bg-slate-50/50">
                <h3 className="text-sm font-extrabold text-[#00b8e6] mb-3 uppercase tracking-wide">
                  DIRECTOR&apos;S NOTE
                </h3>
                <div className="flex items-start space-x-3 mb-3">
                  <div className="w-12 h-12 rounded-full bg-[#00b8e6] text-[#343a40] font-bold flex items-center justify-center shrink-0 text-sm shadow">
                    DIR
                  </div>
                  <div>
                    <p className="font-bold text-gray-900 text-sm">Prof. Marcus Sterling</p>
                    <p className="text-xs text-gray-500">Director, Public School</p>
                  </div>
                </div>
                <p className="text-gray-700 text-xs sm:text-sm italic leading-relaxed">
                  &ldquo;Our focus is on the strategic growth and global readiness of our students. We are committed to fostering an environment of innovation, ensuring our curriculum remains cutting-edge.&rdquo;
                </p>
              </div>
            </div>
          </div>

          {/* Card: Latest News & Events */}
          <div className="bg-white p-6 rounded-lg shadow-md border border-gray-100">
            <h2 className="text-lg sm:text-xl font-extrabold text-[#343a40] mb-3 border-b-4 border-[#00b8e6] inline-block pb-1">
              LATEST NEWS &amp; EVENTS
            </h2>
            <div className="space-y-4">
              {newsList.map((item) => (
                <div key={item.id} className="border-b border-gray-100 pb-3 pt-1">
                  <span className="text-xs text-[#00b8e6] font-bold uppercase block">
                    {item.date} | {item.category}
                  </span>
                  <Link
                    href="/news"
                    className="font-bold text-gray-800 hover:text-[#00b8e6] transition duration-150 text-sm leading-snug block mt-1"
                  >
                    {item.title}
                  </Link>
                  {item.summary && (
                    <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">{item.summary}</p>
                  )}
                </div>
              ))}
            </div>
            <div className="mt-4 text-right">
              <Link href="/news" className="text-sm text-[#343a40] font-bold hover:text-[#00b8e6] transition-colors">
                View All News &raquo;
              </Link>
            </div>
          </div>

        </section>

        {/* Column 3: Academic Links & Downloads */}
        <section className="lg:col-span-1 space-y-6 order-1 lg:order-2">
          {/* Academic Links */}
          <div className="bg-white p-5 rounded-lg shadow-md border-l-4 border-[#343a40] border-t border-r border-b border-gray-100">
            <h2 className="text-base font-extrabold text-[#343a40] mb-3 border-b-4 border-[#00b8e6] inline-block pb-1">
              ACADEMIC LINKS
            </h2>
            <ul className="space-y-1">
              {academicLinks.map((link, i) => {
                const raw = (link.url || '').trim();
                const href =
                  raw.startsWith('/') || raw.startsWith('#') || /^https?:\/\//i.test(raw)
                    ? raw
                    : `https://${raw}`;
                const isExternal = /^https?:\/\//i.test(href);
                const cls =
                  'block p-2 text-gray-700 text-xs sm:text-sm font-medium border-l-2 border-transparent hover:border-l-4 hover:border-[#343a40] hover:bg-gray-50 transition-all rounded-r';
                return (
                  <li key={i}>
                    {isExternal ? (
                      <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>
                        {link.title}
                      </a>
                    ) : (
                      <Link href={href} className={cls}>
                        {link.title}
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Downloads */}
          <div className="bg-white p-5 rounded-lg shadow-md border-l-4 border-[#343a40] border-t border-r border-b border-gray-100">
            <h2 className="text-base font-extrabold text-[#343a40] mb-3 border-b-4 border-[#00b8e6] inline-block pb-1">
              DOWNLOADS
            </h2>
            <ul className="space-y-1">
              {downloads.map((item, i) => {
                const raw = (item.url || '').trim();
                const href =
                  raw.startsWith('/') || raw.startsWith('#') || /^https?:\/\//i.test(raw)
                    ? raw
                    : `https://${raw}`;
                const isExternal = /^https?:\/\//i.test(href);
                const cls =
                  'block p-2 text-gray-700 text-xs sm:text-sm font-medium border-l-2 border-transparent hover:border-l-4 hover:border-[#343a40] hover:bg-gray-50 transition-all rounded-r';
                return (
                  <li key={i}>
                    {isExternal ? (
                      <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>
                        {item.title}
                      </a>
                    ) : (
                      <Link href={href} className={cls}>
                        {item.title}
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        {/* Column 4: Official Circulars & Important Contacts */}
        <section className="lg:col-span-1 space-y-6 order-3 lg:order-3">
          {/* Official Circulars */}
          <div className="bg-white p-5 rounded-lg shadow-md border-l-4 border-[#00b8e6] border-t border-r border-b border-gray-100">
            <h2 className="text-base font-extrabold text-[#00b8e6] mb-3 border-b-4 border-[#00b8e6] inline-block pb-1">
              OFFICIAL CIRCULARS
            </h2>
            <ul className="space-y-2">
              {circularList.map((circ) => (
                <li key={circ.id} className="p-2 border-b border-gray-100 hover:bg-gray-50 rounded-md transition-colors">
                  {circ.isNew && (
                    <span className="text-xs text-[#00b8e6] font-bold mr-1 bg-cyan-50 px-1.5 py-0.5 rounded">
                      New!
                    </span>
                  )}
                  <Link href="/news" className="text-gray-800 text-xs sm:text-sm font-medium hover:text-[#00b8e6]">
                    {circ.title}
                  </Link>
                  <span className="text-[11px] text-gray-500 block mt-0.5">Date: {circ.date}</span>
                </li>
              ))}
            </ul>
            <Link href="/news" className="mt-4 inline-block text-xs sm:text-sm text-[#00b8e6] font-bold hover:underline">
              Archive of Circulars &raquo;
            </Link>
          </div>

          {/* Important Contacts */}
          <div className="bg-white p-5 rounded-lg shadow-md border-l-4 border-[#00b8e6] border-t border-r border-b border-gray-100">
            <h2 className="text-base font-extrabold text-[#343a40] mb-3 border-b-4 border-[#00b8e6] inline-block pb-1">
              IMPORTANT CONTACTS
            </h2>
            <ul className="space-y-3 text-xs sm:text-sm text-gray-700">
              <li className="font-semibold">
                Admission Coordinator:
                <span className="block font-normal text-gray-600 mt-0.5">{sysSettings.officialPhone} (10 AM - 3 PM)</span>
              </li>
              <li className="font-semibold">
                General Enquiry / Helpdesk:
                <span className="block font-bold text-[#00b8e6] text-sm mt-0.5">{sysSettings.officialPhone}</span>
              </li>
              <li className="font-semibold">
                School Helpline:
                <span className="block font-normal text-gray-600 mt-0.5">{sysSettings.officialPhone}</span>
              </li>
              <li className="font-semibold">
                Contact Mail:
                <span className="block font-normal text-gray-600 mt-0.5">{sysSettings.officialEmail}</span>
              </li>
            </ul>
          </div>
        </section>

      </div>

      {/* 3. School Gallery & Moments Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-14">
        <h2 className="text-2xl sm:text-3xl font-extrabold text-[#343a40] mb-6 border-b-4 border-[#00b8e6] inline-block pb-2">
          SCHOOL GALLERY &amp; MOMENTS
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {galleryItems.map((item, i) => (
            <div
              key={i}
              className="relative overflow-hidden rounded-lg shadow-md hover:shadow-xl transition-all duration-300 transform hover:scale-[1.02] group"
            >
              <img
                src={item.image}
                alt={item.title}
                className="w-full h-56 sm:h-64 object-cover object-center group-hover:scale-105 transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent flex items-end p-4">
                <p className="text-white font-bold text-sm text-center w-full drop-shadow">
                  {item.title}
                </p>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-8 text-center">
          <Link
            href="/gallery"
            className="inline-block bg-[#00b8e6] text-gray-900 font-bold py-3 px-8 rounded-full shadow-xl hover:bg-cyan-300 transition duration-300 transform hover:scale-105"
          >
            View Complete Gallery
          </Link>
        </div>
      </section>

      {/* 4. Our Toppers Section (Rendered live from CMS when toppers exist) */}
      {toppers.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-14 bg-gray-50 rounded-xl shadow-inner mb-12">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#343a40] mb-6 border-b-4 border-[#00b8e6] inline-block pb-2">
            <span className="text-[#00b8e6]">✨</span> OUR TOPPERS <span className="text-[#00b8e6]">🏆</span>
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {toppers.map((topper) => (
              <div
                key={topper.id}
                className="bg-white rounded-lg p-4 shadow-sm border-2 border-[#00b8e6] text-center hover:-translate-y-1 transition-transform"
              >
                {topper.photoUrl ? (
                  <img
                    src={topper.photoUrl}
                    alt={topper.name}
                    className="w-16 h-16 mx-auto mb-2 rounded-full object-cover border border-slate-200 shadow"
                  />
                ) : (
                  <div className="w-16 h-16 mx-auto mb-2 rounded-full bg-gradient-to-tr from-[#343a40] to-[#00b8e6] flex items-center justify-center text-white font-black text-xl shadow">
                    {topper.name.charAt(0)}
                  </div>
                )}
                <span className="text-[10px] font-extrabold uppercase bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full inline-block mb-1">
                  {topper.badge}
                </span>
                <p className="font-bold text-gray-900 text-sm">{topper.name}</p>
                <p className="text-xs text-gray-500">{topper.standard}</p>
                <p className="text-lg font-black text-[#00b8e6] mt-1">{topper.score}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 5. Affiliated to CBSE Banner */}
      <section className="bg-[#343a40] py-12 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-4">
          <h2 className="text-xl sm:text-3xl font-extrabold tracking-tight">
            Affiliated to the Central Board of Secondary Education (CBSE)
          </h2>
          <p className="text-sm sm:text-base text-gray-300 max-w-2xl mx-auto">
            Committed to providing quality education as per national standards, values, and holistic co-curricular excellence.
          </p>
          <div className="pt-2">
            <a
              href="https://www.cbse.gov.in/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block bg-[#00b8e6] text-gray-900 font-bold py-3 px-8 rounded-full shadow-2xl hover:bg-cyan-300 transition duration-300 transform hover:scale-105 text-sm sm:text-base"
            >
              Visit CBSE Official Website
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
