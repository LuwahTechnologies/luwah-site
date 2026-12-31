const { withSentryConfig } = require("@sentry/nextjs/config");

// Same URL as the footer "Leave a Google review" link.
const GOOGLE_LISTING_URL = "https://maps.app.goo.gl/YWThgDPBMUsTQNVD8";

/** @type {import('next').NextConfig} */
// Report-only so a missed host logs a console warning instead of breaking a
// page. Enforce after a week of clean browser consoles. 'unsafe-inline' stays
// because Next inlines its bootstrap scripts and GA4 uses an inline snippet.
// Sanity Studio at /studio is excluded below. It needs eval and its own hosts.
const CSP_REPORT_ONLY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://www.googletagmanager.com https://www.googleadservices.com https://googleads.g.doubleclick.net https://challenges.cloudflare.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://cdn.sanity.io https://*.google-analytics.com https://*.googletagmanager.com https://*.doubleclick.net https://www.google.com https://www.googleadservices.com https://pagead2.googlesyndication.com",
  "font-src 'self' data:",
  "connect-src 'self' https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com https://*.doubleclick.net https://www.google.com https://pagead2.googlesyndication.com https://*.ingest.us.sentry.io",
  "frame-src https://challenges.cloudflare.com https://*.doubleclick.net https://www.googletagmanager.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
].join("; ");

const nextConfig = {
  // k3s/Dockerfile sets NEXT_OUTPUT=standalone to get a self-contained server
  // for the container. Render leaves it unset and keeps using `next start`,
  // which does not work with standalone output.
  //
  // isrFlushToDisk: false keeps regenerated pages in memory instead of writing
  // them under .next/server/app, so the pod can run with a read-only root
  // filesystem. A restart serves the pages built into the image again.
  ...(process.env.NEXT_OUTPUT === "standalone"
    ? { output: "standalone", experimental: { isrFlushToDisk: false } }
    : {}),
  images: {
    unoptimized: true,
    remotePatterns: [
      { protocol: "https", hostname: "cdn.sanity.io" },
    ],
  },
  async headers() {
    // Baseline hardening on every route. SAMEORIGIN keeps the Sanity Studio
    // iframe at /studio working while blocking third-party framing/clickjacking.
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          // Which build served this response. Handy behind Cloudflare, where a
          // stale edge copy and a failed deploy look the same from the browser.
          { key: "X-Build-Id", value: process.env.NEXT_PUBLIC_BUILD_ID || "unknown" },
        ],
      },
      {
        source: "/((?!studio).*)",
        headers: [{ key: "Content-Security-Policy-Report-Only", value: CSP_REPORT_ONLY }],
      },
      // Internal invoice builder. Keep it out of indexes and caches. The token
      // is in the path, so no referrer may carry it to another site.
      {
        source: "/ib/:path*",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Cache-Control", value: "private, no-store" },
        ],
      },
    ];
  },
  async redirects() {
    return [
      { source: "/pricing", destination: "/services", permanent: true },
      // On-site reviews retired. Old links, including the private /review form
      // sent to clients, now land on the Google listing. Temporary so a changed
      // listing URL is never cached by browsers.
      { source: "/review", destination: GOOGLE_LISTING_URL, permanent: false },
      { source: "/reviews", destination: GOOGLE_LISTING_URL, permanent: false },
      {
        source: "/hub",
        destination: "https://links.luwahtechnologies.com/@hub",
        permanent: false,
      },
    ];
  },
};

module.exports = withSentryConfig(nextConfig, {
  silent: true,
  org: "luwah-technologies-llc",
  project: "javascript-nextjs",
});
