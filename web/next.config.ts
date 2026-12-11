import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  outputFileTracingRoot: path.resolve(__dirname, ".."),
  outputFileTracingIncludes: {
    "/api/**": [
      "../config.yaml",
      "../results/*.csv",
      "../results/*.md",
      "../results/charts/*",
      "../results/samples/*",
    ],
  },
};

export default nextConfig;
