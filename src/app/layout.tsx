import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Suspense } from "react";
import { SqlInspectorDrawer } from "@/components/inspector/SqlInspectorDrawer";
import { SqlInspectorProvider } from "@/components/inspector/SqlInspectorProvider";
import { NavbarServer } from "@/components/layout/NavbarServer";
import { NavbarFallback } from "@/components/layout/TopNavbar";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "SkillGate — Student Skills & Internship Management",
  description:
    "Database-driven campus placement & internship matching platform powered by PostgreSQL Views, Triggers, and RPCs.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
        <SqlInspectorProvider>
          <Suspense fallback={<NavbarFallback />}>
            <NavbarServer />
          </Suspense>
          <div className="flex flex-1 flex-col pb-16">{children}</div>
          <SqlInspectorDrawer />
        </SqlInspectorProvider>
      </body>
    </html>
  );
}
