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
  images: {
    remotePatterns: [
      { protocol: "http", hostname: "localhost", port: "8081", pathname: "/**" },
      { protocol: "http", hostname: "localhost", port: "4000", pathname: "/**" },
      { protocol: "https", hostname: "cdn.ittefaqbd.com", pathname: "/**" },
      { protocol: "https", hostname: "*.amazonaws.com", pathname: "/**" },
      { protocol: "https", hostname: "*.cloudfront.net", pathname: "/**" },
    ],
  },
};

export default nextConfig;
