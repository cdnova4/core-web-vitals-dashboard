import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* Every page here reads live local state (audit/discovery results that
   * change whenever an audit runs), so static prerendering/PPR is the
   * wrong model for this app - plain dynamic rendering everywhere. */
};

export default nextConfig;
