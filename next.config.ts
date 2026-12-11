import type { NextConfig } from "next";

/**
 * Dev only: hosts (e.g. this machine's LAN IP, for testing on a phone) allowed
 * to load the dev server's scripts. Without this, Next.js blocks them and the
 * page renders but taps do nothing. Comma-separated; ignored in production.
 */
const allowedDevOrigins = (process.env["ALLOWED_DEV_ORIGINS"] ?? "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const nextConfig: NextConfig = {
  poweredByHeader: false,
  allowedDevOrigins,
  // The dev badge sits bottom-left, on top of the phone bottom bar's Back button.
  devIndicators: false,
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
