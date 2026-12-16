import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  // La pastille de dev masquait le bas de la navigation.
  devIndicators: false,
};

export default nextConfig;
