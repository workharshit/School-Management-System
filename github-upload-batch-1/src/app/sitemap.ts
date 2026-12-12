import { MetadataRoute } from 'next';
import { newsArticles } from '@/data/newsData';

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://publicschool.example.org';

  // Public pages ONLY — strictly excludes /admin, /portal, /api, and /login
  const staticRoutes: MetadataRoute.Sitemap = [
    '',
    '/about',
    '/admissions',
    '/curriculum',
    '/news',
    '/events',
    '/gallery',
    '/fees',
    '/contact',
    '/policies',
  ].map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: 'weekly',
    priority: route === '' ? 1.0 : 0.8
  }));

  const dynamicNews: MetadataRoute.Sitemap = newsArticles.map((art) => ({
    url: `${baseUrl}/news/${art.slug}`,
    lastModified: new Date(),
    changeFrequency: 'monthly',
    priority: 0.6
  }));

  return [...staticRoutes, ...dynamicNews];
}
