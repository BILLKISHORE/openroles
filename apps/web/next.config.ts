import type { NextConfig } from "next";

// SITE_ID is read per request (lib/current-site.ts), so one build serves all four sites.
// NEXT_DIST_DIR is set only by scripts/dev.mjs, so four dev servers do not share a build folder.
const nextConfig: NextConfig = {
  distDir: process.env.NEXT_DIST_DIR || ".next",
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
