import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Docker/AWS deploy — шаардлагатай файлуудыг .next/standalone-д хуулна
  output: "standalone",
  // Dev үеийн "N" badge-ийг нуух — compile/runtime алдаа харагдсаар байна
  devIndicators: false,
};

export default nextConfig;
