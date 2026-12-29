import type { Metadata } from "next";
import { Noto_Sans_Hebrew, Rubik } from "next/font/google";
import "./globals.css";
import GlobalEffects from "@/components/ui/GlobalEffects";

// Site font: Noto Sans Hebrew (chosen 2026-12). Variable font, so every weight
// Tailwind asks for (font-medium…font-black) renders without extra files.
const noto = Noto_Sans_Hebrew({
  subsets: ["latin", "hebrew"],
  display: "swap",
  preload: true,
  variable: "--font-noto",
});

// Still loaded for the marketing pages, whose stylesheet names 'Rubik' directly.
const rubik = Rubik({
  subsets: ["latin", "hebrew"],
  weight: ["400", "500", "700", "900"],
  display: "swap",
  preload: false,
  variable: "--font-rubik",
});

export const metadata: Metadata = {
  title: "Kafool — Fundraising Operating System",
  description: "ניהול קמפיינים, גיוס תרומות וטלפנים במקום אחד",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="he" dir="rtl" className={`${noto.className} ${noto.variable} ${rubik.variable}`}>
      <body className="min-h-full flex flex-col antialiased">
        <GlobalEffects />
        {children}
      </body>
    </html>
  );
}
