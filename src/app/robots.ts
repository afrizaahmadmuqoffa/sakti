import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'https://sakti-tani.vercel.app';
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/app/'],
    },
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
