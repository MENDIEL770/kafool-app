import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ['127.0.0.1', 'localhost'],
  // The services landing is now the home page. Not permanent, so it can be
  // changed back without browsers holding on to a cached redirect.
  async redirects() {
    return [{ source: '/services', destination: '/', permanent: false }]
  },
  async headers() {
    return [{ source: '/fonts/:file*', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] }]
  },
  images: {
    // modern formats + long cache; enables next/image optimization for our
    // Supabase-hosted media (banners, gallery, logos, plan designs).
    formats: ['image/avif', 'image/webp'],
    minimumCacheTTL: 60 * 60 * 24 * 30,
    remotePatterns: [
      { protocol: 'https', hostname: 'dkvxbzxnqfqprkxuksqv.supabase.co' },
    ],
  },
};

export default nextConfig;
