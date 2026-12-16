import type { NextConfig } from "next";
const config: NextConfig = {
  distDir: process.env.BOOKING_TEST === "1" ? ".next-test" : ".next",
  devIndicators: false,
  agentRules: false,
  outputFileTracingRoot: process.cwd(),
  experimental: { cpus: 2, agentUpgrade: false },
};
export default config;
