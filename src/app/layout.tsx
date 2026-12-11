import type { Metadata, Viewport } from "next";
import { Caveat, Lobster, Manrope, Plus_Jakarta_Sans } from "next/font/google";
import SessionProvider from "@/components/portal/SessionProvider";
import "./globals.css";

// Гарчиг, тоо, товч: "Sharp Sans Display No. 1" (globals.css) → Plus Jakarta Sans → Manrope
// Plus Jakarta Sans-д үндсэн кирилл байхгүй тул зөвхөн латин; монгол үсэг Manrope-оор нэг мөр харагдана
const manrope = Manrope({
  subsets: ["latin", "cyrillic", "cyrillic-ext"],
  weight: ["400", "600", "800"],
  variable: "--font-body",
  display: "swap",
});
const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin", "latin-ext"],
  weight: ["600", "700", "800"],
  variable: "--font-jakarta",
  display: "swap",
});

// Recap-ийн төгсгөлийн "Баярлалаа" слайд: монгол Ө/Ү-д cyrillic-ext хэрэгтэй; бусад хуудсанд preload хийхгүй
const lobster = Lobster({
  subsets: ["latin", "cyrillic", "cyrillic-ext"],
  weight: "400",
  variable: "--font-festive",
  display: "swap",
  preload: false,
});
const caveat = Caveat({
  subsets: ["latin", "cyrillic", "cyrillic-ext"],
  weight: ["600"],
  variable: "--font-hand",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  title: "MCSTechNight Show · Season 5",
  description: "MCSTechNight Show, Season 5 by TechPack: шинэ жилийн шоуны апп",
  appleWebApp: { capable: true, title: "MCSTechNight", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: "#0d1a3d",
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
    <html lang="mn" className={`${manrope.variable} ${jakarta.variable} ${lobster.variable} ${caveat.variable} h-full antialiased`}>
      <body className="min-h-full"><SessionProvider>{children}</SessionProvider></body>
    </html>
  );
}
