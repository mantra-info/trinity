import type { MetadataRoute } from 'next';

/** Private until Trinity approves launch: set SITE_PUBLIC=true to allow indexing. */
export default function robots(): MetadataRoute.Robots {
  if (process.env.SITE_PUBLIC === 'true') return { rules: { userAgent: '*', allow: '/homes', disallow: '/api/' } };
  return { rules: { userAgent: '*', disallow: '/' } };
}
