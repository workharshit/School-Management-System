'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';

export const Navbar: React.FC = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const pathname = usePathname();

  const navLinks = [
    { href: '/about', label: 'About Us' },
    { href: '/admissions', label: 'Admission' },
    { href: '/curriculum', label: 'Curriculum' },
    { href: '/gallery', label: 'Gallery' },
    { href: '/login', label: 'School Login' },
  ];

  return (
    <header className="bg-[#343a40] text-white shadow-xl sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16 sm:h-20">
          {/* Logo & Institution Branding */}
          <Link href="/" className="flex-shrink-0 flex items-center group">
            <div className="relative w-12 h-12 sm:w-16 sm:h-16 mr-3 sm:mr-4 shrink-0 bg-white rounded-full overflow-hidden p-1 shadow-md border border-white/20">
              <Image
                src="/images/logo.png"
                alt="Public School Logo"
                fill
                sizes="64px"
                className="object-contain p-1 rounded-full"
                priority
              />
            </div>
            <div>
              <span className="text-white text-lg sm:text-xl md:text-2xl font-extrabold tracking-tight block leading-tight">
                Public School
              </span>
              <span className="text-gray-300 text-xs sm:text-sm font-light block leading-none mt-0.5">
                Campus City (CBSE Affiliated)
              </span>
            </div>
          </Link>

          {/* Desktop Navigation Links */}
          <nav className="hidden md:flex space-x-2 lg:space-x-4 items-center" aria-label="Main Navigation">
            {navLinks.map((link) => {
              const isActive = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`font-medium transition duration-150 px-3.5 py-2 rounded-md text-sm ${
                    link.label === 'School Login'
                      ? 'bg-[#00b8e6] text-gray-900 font-bold hover:bg-cyan-300 shadow-md ml-3'
                      : link.label === 'Admission'
                      ? 'text-yellow-300 hover:text-white font-bold'
                      : isActive
                      ? 'text-[#00b8e6] font-bold'
                      : 'text-white hover:text-gray-300'
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          {/* Mobile Menu Button */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden p-2 rounded-md text-white hover:bg-gray-700 transition duration-150"
            aria-label="Toggle navigation menu"
          >
            <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              {mobileMenuOpen ? (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16m-7 6h7" />
              )}
            </svg>
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden pb-4 pt-2 bg-gray-700 border-t border-gray-600 px-4 space-y-1">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setMobileMenuOpen(false)}
              className={`block px-3 py-2 rounded-md text-base font-medium ${
                link.label === 'School Login'
                  ? 'bg-[#00b8e6] text-gray-900 font-bold mt-2'
                  : 'text-white hover:bg-gray-600'
              }`}
            >
              {link.label}
            </Link>
          ))}
        </div>
      )}
    </header>
  );
};
