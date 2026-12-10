import {
  GENERIC_DARK_BASELINE,
  GENERIC_LIGHT_BASELINE,
  wcagContrast,
  type CompiledBundle,
} from "@/lib/compiler";

export type PreviewKind = "hero" | "dashboard" | "pricing" | "site";
export type CompareMode = "split" | "curtain" | "xray";

export const LIVE_SITE_CAPTURES: Record<string, string> = {
  "linear.app": "/images/ref/linear.app.jpg",
  "stripe.com": "/images/ref/stripe.com.jpg",
  "vercel.com": "/images/ref/vercel.com.jpg",
  "raycast.com": "/images/ref/raycast.com.jpg",
  "supabase.com": "/images/ref/supabase.com.jpg",
  "e2b.dev": "/images/ref/e2b.dev.jpg",
  "posthog.com": "/images/ref/posthog.com.jpg",
  "unkey.com": "/images/ref/unkey.com.jpg",
};

export interface PreviewTheme {
  canvas: string;
  surface: string;
  ink: string;
  accent: string;
  accentTextSafe: string;
  border: string;
  ctaBg: string;
  ctaInk: string;
  ctaRadius: string;
  ctaShadow: string;
  cardRadius: string;
  cardShadow: string;
  displayFont: string;
  bodyFont: string;
  monoFont: string;
  h1SizePx: number;
  h1Weight: number;
  h1Tracking: string;
  bodyWeight: number;
  badgeText: string;
  logoUrl: string | null;
  logoMode: "light" | "dark" | "has_opaque_background" | null;
  isLight: boolean;
}

export const TAILWIND_SANS = 'ui-sans-serif, system-ui, sans-serif';
export const TAILWIND_MONO = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

function parsePxNumber(val: string | undefined, fallback: number): number {
  if (!val) return fallback;
  const m = String(val).match(/-?[\d.]+/);
  return m ? parseFloat(m[0]) : fallback;
}

function clampPx(val: string | undefined, min: number, max: number, fallback: number): number {
  return Math.min(max, Math.max(min, parsePxNumber(val, fallback)));
}

function scaleLetterSpacing(rawTracking: string | undefined, rawH1Size: string | undefined, previewH1Px: number): string {
  if (!rawTracking) return "-0.02em";
  const t = rawTracking.trim();
  if (t.endsWith("em")) return t;
  const px = parsePxNumber(t, 0);
  const rawSize = Math.max(16, parsePxNumber(rawH1Size, 48));
  return `${Math.round(px * (previewH1Px / rawSize) * 100) / 100}px`;
}

export function baselineFor(bundle: CompiledBundle) {
  return bundle.audit.mode === "light" ? GENERIC_LIGHT_BASELINE : GENERIC_DARK_BASELINE;
}

export function buildThemes(bundle: CompiledBundle): { control: PreviewTheme; treatment: PreviewTheme } {
  const a = bundle.audit;
  const isLight = a.mode === "light";
  const base = baselineFor(bundle);
  const h1 = clampPx(a.typography.h1.size, 20, 24, 22);
  const control: PreviewTheme = {
    canvas: base.canvas,
    surface: base.surface,
    ink: base.ink,
    accent: base.accent,
    accentTextSafe: isLight ? "#4f46e5" : "#a5b4fc",
    border: base.border,
    ctaBg: base.cta_bg,
    ctaInk: base.cta_ink,
    ctaRadius: base.button_radius,
    ctaShadow: "0 10px 25px -5px rgba(99, 102, 241, 0.35)",
    cardRadius: base.card_radius,
    cardShadow: isLight ? "0 10px 25px -5px rgba(15, 23, 42, 0.08)" : "0 12px 30px -8px rgba(0, 0, 0, 0.45)",
    displayFont: TAILWIND_SANS,
    bodyFont: TAILWIND_SANS,
    monoFont: TAILWIND_MONO,
    h1SizePx: 22,
    h1Weight: 700,
    h1Tracking: "0px",
    bodyWeight: 400,
    badgeText: `generic tailwind (${a.mode})`,
    logoUrl: null,
    logoMode: null,
    isLight,
  };
  const treatment: PreviewTheme = {
    canvas: a.colors.canvas,
    surface: a.colors.surface,
    ink: a.colors.ink,
    accent: a.colors.accent,
    accentTextSafe: a.colors.accent_text_safe,
    border: a.colors.border,
    ctaBg: a.colors.cta_bg,
    ctaInk:
      wcagContrast(a.colors.cta_ink, a.colors.cta_bg) >= 4.5
        ? a.colors.cta_ink
        : wcagContrast("#ffffff", a.colors.cta_bg) >= wcagContrast("#08090a", a.colors.cta_bg)
          ? "#ffffff"
          : "#08090a",
    ctaRadius: a.geometry.button_radius,
    ctaShadow: a.geometry.button_shadow,
    cardRadius: a.geometry.card_radius,
    cardShadow: a.geometry.card_shadow,
    displayFont: `"${a.typography.display_font}", ${TAILWIND_SANS}`,
    bodyFont: `"${a.typography.body_font}", ${TAILWIND_SANS}`,
    monoFont:
      a.typography.mono_font === "ui-monospace" ? TAILWIND_MONO : `"${a.typography.mono_font}", ${TAILWIND_MONO}`,
    h1SizePx: h1,
    h1Weight: a.typography.h1.weight,
    h1Tracking: scaleLetterSpacing(a.typography.h1.letter_spacing, a.typography.h1.size, h1),
    bodyWeight: a.typography.body.weight,
    badgeText: `${a.domain} · ${a.mode}`,
    logoUrl: a.logo_url,
    logoMode: a.logo_mode,
    isLight,
  };
  return { control, treatment };
}

export function ctaNeedsBorder(theme: PreviewTheme): boolean {
  return wcagContrast(theme.ctaBg, theme.canvas) < 1.3;
}

export function downloadText(filename: string, content: string) {
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function cliCommand(bundle: CompiledBundle, mode: "auto" | "dark" | "light"): string {
  const flag = mode !== "auto" ? ` --mode ${bundle.audit.mode}` : "";
  return `curl -fsSL https://brandskill.vercel.app/cli.js | node - ${bundle.audit.domain}${flag}`;
}

export async function exportBrandCardPng(bundle: CompiledBundle) {
  if (typeof document !== "undefined" && document.fonts?.ready) {
    await document.fonts.ready;
  }
  const a = bundle.audit;
  const em = a.empirical_metrics;
  const base = baselineFor(bundle);

  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 675;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, 1200, 675);
  ctx.fillStyle = "#f4f4f4";
  ctx.fillRect(0, 0, 1200, 62);
  ctx.fillStyle = "#e2e2e2";
  ctx.fillRect(0, 62, 1200, 1);

  ctx.fillStyle = "#111111";
  ctx.font = '600 17px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText(`BrandSkill DNA card · ${a.domain} (${a.mode})`, 36, 38, 760);
  ctx.fillStyle = "#1a4be0";
  ctx.font = '600 14px "JetBrains Mono", ui-monospace, monospace';
  ctx.textAlign = "right";
  ctx.fillText("Powered by Context.dev", 1164, 38, 340);
  ctx.textAlign = "left";

  ctx.fillStyle = base.canvas;
  ctx.strokeStyle = base.border;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(36, 90, 546, 354, 16);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = a.mode === "light" ? "#4f46e5" : "#a5b4fc";
  ctx.font = "700 12px ui-monospace, monospace";
  ctx.fillText(`Baseline · generic Tailwind (${a.mode})`, 64, 126, 490);
  ctx.fillStyle = base.ink;
  ctx.font = "700 32px ui-sans-serif, system-ui, sans-serif";
  ctx.fillText(a.title, 64, 190, 490);
  ctx.globalAlpha = 0.72;
  ctx.font = "400 16px ui-sans-serif, system-ui, sans-serif";
  ctx.fillText(`Canvas ${base.canvas} · Accent ${base.accent}`, 64, 228, 490);
  ctx.fillText("System sans 700 · CTA radius 12px", 64, 252, 490);
  ctx.globalAlpha = 1;
  ctx.fillStyle = base.cta_bg;
  ctx.beginPath();
  ctx.roundRect(64, 286, 186, 44, 12);
  ctx.fill();
  ctx.fillStyle = base.cta_ink;
  ctx.font = "600 15px ui-sans-serif, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Get started", 157, 313, 170);
  ctx.textAlign = "left";
  ctx.fillStyle = base.ink;
  ctx.globalAlpha = 0.8;
  ctx.font = "600 14px ui-monospace, monospace";
  ctx.fillText(`Drift from the live brand: ΔE00 ${em.baseline_mean_delta_e.toFixed(1)}`, 64, 396, 490);
  ctx.fillText(`Raw Context.dev JSON: ${em.raw_context_json_est_tokens.toLocaleString("en-US")} tokens`, 64, 420, 490);
  ctx.globalAlpha = 1;

  ctx.fillStyle = a.colors.canvas;
  ctx.strokeStyle = a.colors.accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(618, 90, 546, 354, 14);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = a.colors.accent_text_safe;
  ctx.font = "700 12px ui-monospace, monospace";
  ctx.fillText(`Compiled · ${a.title} BrandSkill`, 646, 126, 490);
  ctx.fillStyle = a.colors.ink;
  ctx.font = `${a.typography.h1.weight} 32px "${a.typography.display_font}", system-ui, sans-serif`;
  ctx.fillText(a.title, 646, 190, 490);
  ctx.globalAlpha = 0.78;
  ctx.font = `400 16px "${a.typography.body_font}", system-ui, sans-serif`;
  ctx.fillText(`Font: ${a.typography.display_font} · H1 ${a.typography.h1.size} / w${a.typography.h1.weight}`, 646, 228, 490);
  ctx.fillText(`Canvas ${a.colors.canvas} · Accent ${a.colors.accent}`, 646, 252, 490);
  ctx.globalAlpha = 1;
  const r = parseFloat(a.geometry.button_radius);
  const radius = Number.isFinite(r) ? Math.min(22, Math.max(0, r)) : 8;
  ctx.fillStyle = a.colors.cta_bg;
  ctx.beginPath();
  ctx.roundRect(646, 286, 186, 44, radius);
  ctx.fill();
  if (wcagContrast(a.colors.cta_bg, a.colors.canvas) < 1.3) {
    ctx.strokeStyle = a.colors.border;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.fillStyle = a.colors.cta_ink;
  ctx.font = `500 15px "${a.typography.body_font}", system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText("Get started", 739, 313, 170);
  ctx.textAlign = "left";
  ctx.fillStyle = a.colors.ink;
  ctx.font = "600 14px ui-monospace, monospace";
  ctx.fillText(
    `Coverage: ${em.token_coverage_extracted}/${em.token_coverage_total} token groups · ${a.typography.emitted_font_faces} font faces`,
    646,
    396,
    490
  );
  ctx.fillText(`SKILL.md: ${em.skill_est_tokens} tokens (${em.json_to_skill_compression_pct}% smaller than JSON)`, 646, 420, 490);

  ctx.fillStyle = "#f4f4f4";
  ctx.strokeStyle = "#e2e2e2";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(36, 470, 1128, 172, 8);
  ctx.fill();
  ctx.stroke();
  const swatches = [
    { label: "Canvas", hex: a.colors.canvas, oklch: a.colors.canvas_oklch },
    { label: "Surface", hex: a.colors.surface, oklch: a.colors.surface_oklch },
    { label: "Ink", hex: a.colors.ink, oklch: a.colors.ink_oklch },
    { label: "Accent", hex: a.colors.accent, oklch: a.colors.accent_oklch },
    { label: "CTA bg", hex: a.colors.cta_bg, oklch: a.colors.cta_bg_oklch },
    { label: "CTA ink", hex: a.colors.cta_ink, oklch: a.colors.cta_ink_oklch },
  ];
  swatches.forEach((sw, idx) => {
    const x = 60 + idx * 182;
    ctx.fillStyle = sw.hex;
    ctx.strokeStyle = "#c8c8c8";
    ctx.beginPath();
    ctx.roundRect(x, 492, 162, 46, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#6b6b6b";
    ctx.font = "600 11px ui-monospace, monospace";
    ctx.fillText(sw.label, x, 558, 162);
    ctx.fillStyle = "#111111";
    ctx.font = "600 13px ui-monospace, monospace";
    ctx.fillText(sw.hex, x, 576, 162);
    ctx.fillStyle = "#6b6b6b";
    ctx.font = "400 10px ui-monospace, monospace";
    ctx.fillText(sw.oklch, x, 593, 162);
  });
  ctx.fillStyle = "#3d3d3d";
  ctx.font = "500 12px ui-monospace, monospace";
  const w0 = a.wcag[0];
  const w2 = a.wcag[2];
  ctx.fillText(
    `WCAG ink/bg ${w0?.ratio}:1 (${w0?.grade}) · CTA ${w2?.ratio}:1 (${w2?.grade}) · CTA radius ${a.geometry.button_radius} · brandskill.vercel.app`,
    60,
    624,
    1080
  );

  const link = document.createElement("a");
  link.download = `brandskill-${a.domain.replace(/[^a-z0-9]+/g, "-")}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}
