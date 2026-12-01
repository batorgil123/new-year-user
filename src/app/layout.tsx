import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

// Бүх төсөл нэг фонт — Inter (--font-grotesk нь globals.css-д Inter рүү заадаг)
const inter = Inter({
  subsets: ["latin", "cyrillic"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Winter Galaxy · TechPack 5 жилийн ой",
  description: "TechPack Group-ийн 5 жилийн ой, шинэ жилийн оролцогчийн портал",
};

export const viewport: Viewport = {
  themeColor: "#05040f",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="mn" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
