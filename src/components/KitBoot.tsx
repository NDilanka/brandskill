"use client";

import { useEffect } from "react";

const KIT_SCRIPTS = [
  "/assets/system.js",
  "/assets/motion/motion.js",
  "/assets/layout/layout.js",
  "/assets/diagrams/mount.js",
];

declare global {
  interface Window {
    __kitBooted?: boolean;
  }
}

/**
 * The kit's scripts rewrite parts of the DOM (the hero's words, the nav sheet, diagrams, moments).
 * They are added only after React has hydrated, so React never meets a tree it did not render.
 */
export default function KitBoot() {
  useEffect(() => {
    if (!window.__kitBooted) {
      window.__kitBooted = true;
      for (const src of KIT_SCRIPTS) {
        const s = document.createElement("script");
        s.type = "module";
        s.src = src;
        document.body.appendChild(s);
      }
    }
    const onClick = (e: MouseEvent) => {
      const link = (e.target as Element | null)?.closest?.("[data-focus-domain]");
      if (!link) return;
      const input = document.getElementById("domain-input") as HTMLInputElement | null;
      if (!input) return;
      e.preventDefault();
      document.getElementById("arena")?.scrollIntoView({ block: "start" });
      input.focus({ preventScroll: true });
      input.select();
    };
    document.addEventListener("click", onClick);

    const links = new Map<string, HTMLAnchorElement>();
    document.querySelectorAll<HTMLAnchorElement>(".nav__links .nav__link[href^='#']").forEach((a) => {
      links.set(a.getAttribute("href")!.slice(1), a);
    });
    const io = new IntersectionObserver(
      (entries) => {
        for (const en of entries) {
          if (!en.isIntersecting) continue;
          links.forEach((a, id) => {
            if (id === en.target.id) a.setAttribute("aria-current", "location");
            else a.removeAttribute("aria-current");
          });
        }
      },
      { rootMargin: "-45% 0px -50% 0px" }
    );
    links.forEach((_, id) => {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    });
    return () => {
      document.removeEventListener("click", onClick);
      io.disconnect();
    };
  }, []);
  return null;
}
