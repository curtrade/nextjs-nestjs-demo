import type { MetadataRoute } from 'next';

const BASE_URL = process.env.SITE_URL ?? 'http://localhost:3000';

// Файловая конвенция: app/robots.ts -> GET /robots.txt
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      // Личные разделы поисковикам не нужны.
      disallow: ['/account', '/cart', '/api'],
    },
    sitemap: `${BASE_URL}/sitemap.xml`,
  };
}
