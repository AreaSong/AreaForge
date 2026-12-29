import { existsSync } from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";

const rootEnvPath = path.resolve(process.cwd(), "../../.env");
if (existsSync(rootEnvPath)) {
  process.loadEnvFile(rootEnvPath);
}

const nextConfig: NextConfig = {
  allowedDevOrigins: ["127.0.0.1"],
  output: "standalone",
  transpilePackages: [
    "@areaforge/ai",
    "@areaforge/auth",
    "@areaforge/core",
    "@areaforge/db",
    "@areaforge/storage",
    "@areaforge/ui",
  ],
};

export default nextConfig;
