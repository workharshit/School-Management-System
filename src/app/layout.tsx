import type { Metadata } from 'next';
import './globals.css';
import { SiteShell } from '@/components/layout/SiteShell';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://publicschool.example.org';

export const metadata: Metadata = {
  title: {
    template: '%s | Public School — K-12 Digital Campus & Portal',
    default: 'Public School | K-12 CBSE School & Digital Campus (Nursery to XII)',
  },
  description:
    'Public School is a modern K-12 CBSE-affiliated school offering Nursery to Class XII education with smart classrooms, laboratories, online admissions, student portal, and school administration platform.',
  keywords: [
    'Public School',
    'K-12 school management',
    'CBSE school',
    'student portal',
    'online admissions',
    'Nursery to Class 12',
    'open source school platform',
  ],
  authors: [{ name: 'Public School' }],
  metadataBase: new URL(SITE_URL),
  alternates: {
    canonical: '/',
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: SITE_URL,
    siteName: 'Public School',
    title: 'Public School | K-12 Digital Campus & Portal',
    description:
      'Modern K-12 CBSE-affiliated school platform (Nursery to Class XII). Admissions open for 2026–27.',
    images: [{ url: '/images/logo.png', width: 512, height: 512, alt: 'Public School Logo' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Public School | K-12 Digital Campus & Portal',
    description: 'Comprehensive K-12 education from Nursery to Class XII.',
    images: ['/images/logo.png'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-snippet': -1,
      'max-image-preview': 'large',
    },
  },
};

const jsonLd = {
  '@context': 'https://schema.org',
  '@type': ['School', 'EducationalOrganization', 'LocalBusiness'],
  name: 'Public School',
  url: SITE_URL,
  logo: `${SITE_URL}/images/logo.png`,
  image: `${SITE_URL}/images/background.png`,
  description:
    'Modern K-12 CBSE-affiliated school offering Pre-Primary to Class XII education.',
  address: {
    '@type': 'PostalAddress',
    streetAddress: '123 Education Lane',
    addressLocality: 'Campus City',
    addressRegion: 'State',
    postalCode: '100001',
    addressCountry: 'US',
  },
  openingHoursSpecification: [
    {
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
      opens: '08:00',
      closes: '14:30',
    },
  ],
  telephone: '+1-555-010-2000',
  email: 'admissions@publicschool.example.org',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full">
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className="flex min-h-full flex-col bg-slate-50 text-slate-900">
        <SiteShell>{children}</SiteShell>
      </body>
    </html>
  );
}
