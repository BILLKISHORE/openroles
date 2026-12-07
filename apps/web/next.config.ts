import type { NextConfig } from "next";

// SITE_ID is read per request (lib/current-site.ts), so one build serves all four sites.
// NEXT_DIST_DIR is set only by scripts/dev.mjs, so four dev servers do not share a build folder.
const nextConfig: NextConfig = {
  distDir: process.env.NEXT_DIST_DIR || ".next",
  poweredByHeader: false,
  // The runtime is copied unchanged from upstream, so browsers may keep it for an hour.
  async headers() {
    return [
      {
        source: "/runtime/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=3600, stale-while-revalidate=86400" }],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
