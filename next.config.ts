import type { NextConfig } from 'next';

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  images: {
    formats: ['image/avif', 'image/webp'],
    deviceSizes: [360, 480, 640, 768, 960, 1200, 1440, 1920, 2400],
    imageSizes: [96, 160, 240, 320],
    qualities: [70, 80, 90],
  },
  async headers() {
    const privateBuild = process.env.SITE_PUBLIC !== 'true';
    return [
      {
        source: '/:path*',
        headers: [
          ...securityHeaders,
          // Kept out of search until Trinity approves launch.
          ...(privateBuild ? [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] : []),
        ],
      },
    ];
  },
  async redirects() {
    return [{ source: '/', destination: '/homes', permanent: false }];
  },
};

export default nextConfig;
