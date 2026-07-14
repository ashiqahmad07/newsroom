import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  env: {
    DELIVERY_API_URL: process.env.DELIVERY_API_URL ?? "http://localhost:8081",
    NEXT_PUBLIC_DELIVERY_API_URL:
      process.env.NEXT_PUBLIC_DELIVERY_API_URL ??
      process.env.DELIVERY_API_URL ??
      "http://localhost:8081",
  },
};

export default nextConfig;
