import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Pages that read the database render at request time (see src/app/layout.tsx).
  serverExternalPackages: ["postgres", "bcryptjs"],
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
