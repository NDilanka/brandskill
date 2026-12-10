import type { Metadata, Viewport } from "next";
import KitBoot from "@/components/KitBoot";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://brandskill.vercel.app"),
  title: "BrandSkill: design system compiler for coding agents",
  description:
    "Paste a public domain and get SKILL.md, DESIGN.md, DTCG tokens, CSS variables and a Tailwind theme compiled from the live site through Context.dev.",
  openGraph: {
    type: "website",
    title: "BrandSkill: design system compiler for coding agents",
    description: "A live site in, six agent-ready files out: SKILL.md, DESIGN.md, DTCG tokens, CSS and a Tailwind theme.",
    images: [{ url: "/og-card.png", width: 1200, height: 630, alt: "BrandSkill hero: design system compiler for coding agents" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "BrandSkill: design system compiler for coding agents",
    description: "A live site in, six agent-ready files out: SKILL.md, DESIGN.md, DTCG tokens, CSS and a Tailwind theme.",
    images: ["/og-card.png"],
  },
  icons: { icon: [{ url: "/favicon.svg", type: "image/svg+xml" }] },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ffffff",
};

const KIT_CSS = [
  "/assets/system.css",
  "/assets/ui/cards.css",
  "/assets/motion/motion.css",
  "/assets/backgrounds/backgrounds.css",
  "/assets/layout/layout.css",
  "/assets/icons/icon.css",
];

const FRAGMENT_CSS = [
  "/assets/ui/base.css",
  "/assets/ui/window/fragment.css",
  "/assets/ui/terminal-run/fragment.css",
  "/assets/diagrams/diagram.css",
];

const MODULES = [
  "/assets/moments/moments.js",
  "/assets/moments/lib.js",
  "/assets/moments/line-carries-colour/moment.js",
  "/assets/system.js",
  "/assets/motion/motion.js",
  "/assets/layout/layout.js",
  "/assets/diagrams/mount.js",
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      data-type="software"
      data-radius="sharp"
      data-buttons="arrow"
      data-ground="sand"
      data-motion=""
      suppressHydrationWarning
    >
      <head>
        <meta name="site-kind" content="software" />
        <meta name="page-type" content="software" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Schibsted+Grotesk:wght@400..700&family=JetBrains+Mono:wght@400..500&display=swap"
        />
        {KIT_CSS.map((href) => (
          <link key={href} rel="stylesheet" href={href} />
        ))}
        {FRAGMENT_CSS.map((href) => (
          <link key={href} rel="stylesheet" href={href} />
        ))}
        {/* eslint-disable-next-line @next/next/no-sync-scripts */}
        <script src="/boot.js" />
        {/* eslint-disable-next-line @next/next/no-sync-scripts */}
        <script src="/assets/backgrounds/backgrounds.js" />
        {MODULES.map((href) => (
          <link key={href} rel="modulepreload" href={href} />
        ))}
      </head>
      <body suppressHydrationWarning>
        {children}
        <KitBoot />
      </body>
    </html>
  );
}
