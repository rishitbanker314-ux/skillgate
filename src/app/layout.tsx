import type { Metadata } from "next";
import { Geist_Mono, Newsreader, Plus_Jakarta_Sans } from "next/font/google";
import type { ReactNode } from "react";
import { SqlInspectorDrawer } from "@/components/inspector/SqlInspectorDrawer";
import { SqlInspectorProvider } from "@/components/inspector/SqlInspectorProvider";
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
    "Build skills, practice with confidence, and move from preparation to meaningful internships.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${newsreader.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-[#f7f1e8] text-[#2c241f]">
        <SqlInspectorProvider>
          {children}
          <SqlInspectorDrawer />
        </SqlInspectorProvider>
      </body>
    </html>
  );
}
