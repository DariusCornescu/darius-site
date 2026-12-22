import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The on-screen route indicator in `next dev` sits over the status bar.
  // Compile and runtime errors still show without it.
  devIndicators: false,
  cacheComponents: true,
  partialPrefetching: true,
  // Pictures uploaded from the admin panel are served from the blob store.
  images: {
    remotePatterns: [{ protocol: 'https', hostname: '*.public.blob.vercel-storage.com' }],
  },
  headers: async () => [
    {
      source: '/:path*',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      ],
    },
    // The admin panel is never shown inside another site or listed by a search engine.
    {
      source: '/admin',
      headers: [
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
        { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
      ],
    },
    // Files in public/ are otherwise asked for again on every reload. Their names do not change
    // with their content, so a new version reaches everyone within a day or on the visit after.
    ...['/about/pbr/:path*', '/about/models/:path*'].map((source) => ({
      source,
      headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }],
    })),
  ],
};

export default nextConfig;
