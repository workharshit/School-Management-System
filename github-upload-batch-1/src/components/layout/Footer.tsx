'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { doc, getDoc } from 'firebase/firestore';
import { firestore, isFirebaseConfigured } from '@/lib/firebase/config';
import {
  DEFAULT_SYSTEM_SETTINGS,
  SchoolStore,
  StoredSystemSettings,
} from '@/lib/store/schoolData';

export const Footer: React.FC = () => {
  const [sys, setSys] = useState<StoredSystemSettings>(DEFAULT_SYSTEM_SETTINGS);

  useEffect(() => {
    const refresh = () => setSys(SchoolStore.getSystemSettings());
    refresh();
    if (isFirebaseConfigured) {
      getDoc(doc(firestore, 'cms_public', 'system_settings'))
        .then((snap) => {
          if (snap.exists()) {
            setSys((prev) => ({ ...prev, ...(snap.data() as Partial<StoredSystemSettings>) }));
          }
        })
        .catch(() => {});
    }
    window.addEventListener('mcs_store_mcs_system_settings', refresh);
    return () => window.removeEventListener('mcs_store_mcs_system_settings', refresh);
  }, []);

  return (
    <footer className="bg-gray-800 text-white py-12 border-t border-gray-700" role="contentinfo">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-3 gap-10">
        {/* Col 1: About Public School */}
        <div>
          <h3 className="text-base sm:text-lg font-bold text-[#00b8e6] mb-4">About Public School</h3>
          <ul className="space-y-2.5 text-sm text-gray-300">
            <li><Link href="/about" className="hover:text-cyan-400 transition duration-150">Vision &amp; Mission</Link></li>
            <li><Link href="/about" className="hover:text-cyan-400 transition duration-150">Infrastructure &amp; Campus</Link></li>
            <li><Link href="/contact" className="hover:text-cyan-400 transition duration-150">Careers at Public School</Link></li>
            <li><Link href="/curriculum" className="hover:text-cyan-400 transition duration-150">CBSE Curriculum Stages</Link></li>
          </ul>
        </div>

        {/* Col 2: Locate Us */}
        <div>
          <h3 className="text-base sm:text-lg font-bold text-white mb-4">Locate Us</h3>
          <p className="text-sm text-gray-300 leading-relaxed">
            {sys.schoolName} Campus,<br />
            {sys.campusAddress}<br />
            <span className="font-semibold text-white mt-2 block">Phone: {sys.officialPhone}</span>
            <span className="text-gray-400 text-xs block mt-0.5">Email: {sys.officialEmail}</span>
          </p>
        </div>

        {/* Col 3: Social Media */}
        <div>
          <h3 className="text-base sm:text-lg font-bold text-white mb-4">Social Media &amp; Community</h3>
          <p className="text-sm text-gray-300 mb-4 leading-relaxed">
            Follow us for daily updates on student life, scholastic achievements, and campus events!
          </p>
          <div className="flex space-x-5 text-sm text-gray-300">
            <a href="https://youtube.com" target="_blank" rel="noopener noreferrer" className="hover:text-cyan-400 font-semibold transition duration-150">
              YouTube
            </a>
            <a href="https://facebook.com" target="_blank" rel="noopener noreferrer" className="hover:text-cyan-400 font-semibold transition duration-150">
              Facebook
            </a>
            <a href="https://instagram.com" target="_blank" rel="noopener noreferrer" className="hover:text-cyan-400 font-semibold transition duration-150">
              Instagram
            </a>
          </div>
        </div>
      </div>

      {/* Bottom Bar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-10 text-center text-gray-400 text-sm border-t border-gray-700 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3">
        <p>&copy; 2026–2027 {sys.schoolName}. All rights reserved.</p>
        <p className="text-xs text-gray-400">
          {sys.trustName} &bull; Open Source Campus Platform (MIT License)
        </p>
      </div>
    </footer>
  );
};
