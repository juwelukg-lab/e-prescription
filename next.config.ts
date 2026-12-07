import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every screen shows live, per-doctor clinical data, so classic dynamic
  // rendering is used instead of Cache Components.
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
