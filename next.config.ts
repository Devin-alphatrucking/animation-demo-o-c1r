import type { NextConfig } from "next";

// This is an internal, always-live data dashboard: every page reads the DB on
// each request, so Cache Components / Partial Prefetching are left off.
const nextConfig: NextConfig = {
  serverExternalPackages: ["exceljs"],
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
