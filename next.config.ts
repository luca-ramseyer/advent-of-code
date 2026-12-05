import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Bundle solutions/ with every server function: fallback content when the GitHub API is unavailable.
  outputFileTracingIncludes: { "/**": ["./solutions/**/*"] },
};

export default nextConfig;
