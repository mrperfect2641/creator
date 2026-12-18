import type { NextConfig } from "next";
const config: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ["nodemailer"],
  outputFileTracingIncludes: {
    "/api": ["./node_modules/@ip-location-db/geolite2-city-mmdb/*.mmdb"],
    "/api/control": ["./node_modules/@ip-location-db/geolite2-city-mmdb/*.mmdb"],
  },
  env: {
    NEXT_PUBLIC_TEST_MODE:
      process.env.NODE_ENV !== "production" && process.env.BOOKING_TEST === "1"
        ? "yes"
        : "no",
    NEXT_PUBLIC_SITE_URL: process.env.SITE_URL || "",
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "no-referrer" },
          {
            key: "Content-Security-Policy",
            value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'",
          },
        ],
      },
    ];
  },
  distDir: process.env.BOOKING_TEST === "1" ? ".next-test" : ".next",
  devIndicators: false,
  agentRules: false,
  outputFileTracingRoot: process.cwd(),
  experimental: { cpus: 2, agentUpgrade: false },
};
export default config;
