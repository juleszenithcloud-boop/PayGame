import type { NextConfig } from "next";

// Routes sans cookie, appelables depuis un front hébergé ailleurs. Jamais /api/admin.
const PUBLIC_API = ["/api/public/:path*", "/api/checkout", "/api/orders/:id", "/api/wallet/balance"];

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  // La pastille de dev masquait le bas de la navigation.
  devIndicators: false,
  async headers() {
    return PUBLIC_API.map((source) => ({
      source,
      headers: [
        { key: "Access-Control-Allow-Origin", value: "*" },
        { key: "Access-Control-Allow-Methods", value: "GET, POST, OPTIONS" },
        { key: "Access-Control-Allow-Headers", value: "Content-Type" },
      ],
    }));
  },
};

export default nextConfig;
