import type { Metadata } from "next";
import { preload } from "react-dom";
import "./globals.css";
import "./fonts.css"; // Noto Sans Hebrew (the site font) and Rubik, from public/fonts
import GlobalEffects from "@/components/ui/GlobalEffects";

export const metadata: Metadata = {
  title: "Kafool — Fundraising Operating System",
  description: "ניהול קמפיינים, גיוס תרומות וטלפנים במקום אחד",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // The two files every Hebrew page needs, fetched before the stylesheet asks for them.
  for (const script of ["hebrew", "latin"]) {
    preload(`/fonts/noto-sans-hebrew-${script}-v1.woff2`, { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
  }
  return (
    <html lang="he" dir="rtl">
      <body className="min-h-full flex flex-col antialiased">
        <GlobalEffects />
        {children}
      </body>
    </html>
  );
}
