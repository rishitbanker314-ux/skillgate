import type { Metadata } from "next";
import { Geist_Mono, Newsreader, Plus_Jakarta_Sans } from "next/font/google";
import { Suspense } from "react";
import { SqlInspectorDrawer } from "@/components/inspector/SqlInspectorDrawer";
import { SqlInspectorProvider } from "@/components/inspector/SqlInspectorProvider";
import { NavbarServer } from "@/components/layout/NavbarServer";
import { NavbarFallback } from "@/components/layout/TopNavbar";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-sans-ui",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const newsreader = Newsreader({
  variable: "--font-serif-display",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "SkillGate — University Career & Placement Studio",
  description:
    "Database-driven campus placement & internship platform powered by PostgreSQL Views, Triggers, and RPCs.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${newsreader.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-[#f7f1e8] text-[#2c241f]">
        <SqlInspectorProvider>
          <Suspense fallback={<NavbarFallback />}>
            <NavbarServer />
          </Suspense>
          <div className="flex flex-1 flex-col pb-16 lg:pl-60">{children}</div>
          <SqlInspectorDrawer />
        </SqlInspectorProvider>
      </body>
    </html>
  );
}
