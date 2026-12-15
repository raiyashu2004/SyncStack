import { Suspense } from "react";
import type { Metadata } from "next";
import "@fontsource-variable/instrument-sans";
import "@fontsource-variable/red-hat-display";
import "@fontsource-variable/red-hat-mono";
import "./globals.css";
import { Navbar } from "@/components/Navbar";

export const metadata: Metadata = {
  icons: { icon: "/syncstack.svg" },
  title: "SyncStack — Skill-Aware Student Collaboration & Research Platform",
  description:
    "Match students to projects, research papers, and paid projects with standardized skill profiles, 4-method recommendation evaluation, greedy team formation, and repository health scoring.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 font-sans text-slate-900 antialiased">
        <Suspense fallback={<div className="h-16 bg-white" />}>
          <Navbar />
        </Suspense>
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">{children}</main>
        <footer className="mt-16 border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-500">
          SyncStack · Student projects and research
        </footer>
      </body>
    </html>
  );
}
