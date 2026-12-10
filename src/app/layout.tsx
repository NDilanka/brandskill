import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains" });

export const metadata: Metadata = {
  title: "BrandSkill — Compile Any Website Into an Agent Design System SKILL.md",
  description:
    "Extract live computed Brand DNA, W3C DTCG 2025.10 tokens, OKLCH palettes, WCAG 2.1 contrast audits, and negative anti-slop guardrails via Context.dev.",
  openGraph: {
    title: "BrandSkill — URL to Agent Design System Compiler (Powered by Context.dev)",
    description:
      "Stop getting generic purple AI slop. Compile any live domain into a 550-token SKILL.md, W3C DTCG JSON, and real @font-face CSS in 2 seconds.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "BrandSkill — URL to Agent SKILL.md Compiler",
    description:
      "Compile any live website into W3C DTCG 2025.10 tokens + anti-slop SKILL.md via Context.dev. Empirically cuts perceptual drift from dE00=42 -> 0.0.",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${mono.variable} dark`}>
      <body className="min-h-screen bg-[#060709] text-[#f3f4f6] antialiased selection:bg-emerald-500/30 selection:text-emerald-200">
        {children}
      </body>
    </html>
  );
}
