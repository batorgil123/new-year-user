import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Docker/AWS deploy — шаардлагатай файлуудыг .next/standalone-д хуулна
  output: "standalone",
  // Dev үеийн "N" badge-ийг нуух — compile/runtime алдаа харагдсаар байна
  devIndicators: false,
  // Root-ийг энэ хавтсаар тогтооно. Эс бөгөөс дээд хавтаст (жишээ нь ~/package-lock.json) байгаа
  // lockfile-аас root-ийг таамаглаж, Turbopack бүх home хавтсыг ажиглан санах ой дүүргэж унадаг.
  turbopack: { root: __dirname },
  outputFileTracingRoot: __dirname,
};

export default nextConfig;
