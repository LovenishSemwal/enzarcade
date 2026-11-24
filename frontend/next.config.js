/** @type {import('next').NextConfig} */
const prod = process.env.NODE_ENV === 'production';

const baseHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
  ...(prod ? [{ key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' }] : []),
];

// // The admin is never framed, cached or indexed, and may only talk to our own API and game host.
// const origin = (u) => { try { return new URL(u).origin; } catch { return ''; } };
// const api = origin(process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api');
// const games = origin(process.env.NEXT_PUBLIC_GAMES_URL || `${api}/g`) || api;
// const adminCsp = [
  // "default-src 'self'",
  // "script-src 'self' 'unsafe-inline'" + (prod ? '' : " 'unsafe-eval'"),
  // "style-src 'self' 'unsafe-inline'",
  // `img-src 'self' data: ${api}`,
  // `connect-src 'self' ${api}`,
  // `frame-src ${games}`,
  // "font-src 'self' data:",
  // "object-src 'none'",
  // "base-uri 'self'",
  // "form-action 'self'",
  // "frame-ancestors 'none'",
// ].join('; ');

const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    return [
      { source: '/:path*', headers: baseHeaders },
      // {
        // source: '/admin/:path*',
        // headers: [
          // { key: 'Content-Security-Policy', value: adminCsp },
          // { key: 'X-Frame-Options', value: 'DENY' },
          // { key: 'Cache-Control', value: 'no-store' },
          // { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
        // ],
      // },
    ];
  },
};

module.exports = nextConfig;
