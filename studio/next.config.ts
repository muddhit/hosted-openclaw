import type { NextConfig } from "next";

const isHosted = process.env.NEXT_PUBLIC_DEPLOY_MODE === "vercel";

const nextConfig: NextConfig = {
  serverExternalPackages: ["convex", "@composio/core"],
};

export default nextConfig;
