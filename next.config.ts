import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Docker/AWS deploy — шаардлагатай файлуудыг .next/standalone-д хуулна
  output: "standalone",
};

export default nextConfig;
