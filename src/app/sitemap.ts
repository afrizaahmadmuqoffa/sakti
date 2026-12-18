import type { MetadataRoute } from 'next';

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'https://sakti-tani.vercel.app';
  return [
    {
      url: baseUrl,
      lastModified: new Date('2026-12-14'),
      changeFrequency: 'weekly',
      priority: 1,
    },
  ];
}
