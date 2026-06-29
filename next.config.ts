import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Enable server actions (needed for signIn/signOut)
  experimental: {
    serverActions: {
      allowedOrigins: ["localhost:3000"],
    },
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.s3.*.amazonaws.com",
      },
    ],
  },
};

export default nextConfig;
