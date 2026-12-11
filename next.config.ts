import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  // pg and the Prisma adapter must run as real Node modules, not be bundled.
  serverExternalPackages: ["pg", "@prisma/adapter-pg"],
  headers() {
    return Promise.resolve([
      {
        // Private booking pages carry the access token in the URL: never leak
        // it via Referer, never index or cache the page.
        source: "/bookings/:token*",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Cache-Control", value: "private, no-store" },
        ],
      },
    ]);
  },
};

export default nextConfig;
