import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Off for now: every dashboard reads the login cookie, so nothing there can be prerendered anyway.
  cacheComponents: false,
  experimental: {
    // Tutor document uploads go through a Server Action; files are capped at 5 MB.
    serverActions: { bodySizeLimit: "6mb" },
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
