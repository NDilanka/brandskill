"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  Code2,
  Copy,
  Download,
  Image as ImageIcon,
  Info,
  Layers,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Zap,
} from "lucide-react";
import {
  GENERIC_DARK_BASELINE,
  GENERIC_LIGHT_BASELINE,
  normalizeDomain,
  type CompiledBundle,
  type FontFaceSpec,
  type WcagGrade,
} from "@/lib/compiler";

export interface BenchmarkRow {
  domain: string;
  title: string;
  mode: "dark" | "light";
  latency_s: number;
  display_font: string;
  display_font_loaded: boolean;
  emitted_font_faces: number;
  canvas: string;
  surface: string;
  ink: string;
  raw_ink: string;
  ink_sanitized: boolean;
  accent: string;
  cta_bg: string;
  cta_ink: string;
  baseline_polarity: "dark" | "light";
  baseline_mean_delta_e: number;
  coverage: string;
  raw_json_tokens: number;
  skill_tokens: number;
  full_bundle_tokens: number;
  compression_pct: number;
  wcag_ink_ratio: number;
  wcag_ink_grade: WcagGrade;
  wcag_cta_ratio: number;
  wcag_cta_grade: WcagGrade;
}

interface Props {
  presets: Record<string, CompiledBundle>;
  benchmark: BenchmarkRow[];
}

type PreviewKind = "hero" | "pricing" | "dashboard";
type FileTab = "skill" | "design" | "dtcg" | "css" | "tailwind";

const PRESET_ORDER = [
  "linear.app",
  "stripe.com",
  "anthropic.com",
  "vercel.com",
  "raycast.com",
  "supabase.com",
  "context.dev",
];

function parsePxNumber(val: string | undefined, fallback: number): number {
  if (!val) return fallback;
  const m = String(val).match(/-?[\d.]+/);
  return m ? parseFloat(m[0]) : fallback;
}

function clampPx(val: string | undefined, min: number, max: number, fallback: number): number {
  const n = parsePxNumber(val, fallback);
  return Math.min(max, Math.max(min, n));
}

function scaleLetterSpacing(rawTracking: string | undefined, rawH1Size: string | undefined, previewH1Px: number): string {
  if (!rawTracking) return "-0.02em";
  const t = rawTracking.trim();
  if (t.endsWith("em")) return t;
  const px = parsePxNumber(t, 0);
  const rawSize = Math.max(16, parsePxNumber(rawH1Size, 48));
  const scaled = Math.round(px * (previewH1Px / rawSize) * 100) / 100;
  return `${scaled}px`;
}

function downloadText(filename: string, content: string) {
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function gradeBadgeClasses(grade: WcagGrade): string {
  switch (grade) {
    case "AAA":
      return "bg-emerald-500/20 text-emerald-300 border border-emerald-400/30";
    case "AA":
      return "bg-sky-500/20 text-sky-300 border border-sky-400/30";
    case "AA-Large":
      return "bg-amber-500/20 text-amber-300 border border-amber-400/30";
    default:
      return "bg-red-500/20 text-red-300 border border-red-400/30";
  }
}

interface PreviewTheme {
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

/**
 * Shared component rendered identically for BOTH Control (generic polarity-matched Tailwind defaults)
 * and Treatment (compiled Context.dev BrandSkill tokens). Zero strawman differences in JSX or copy.
 */
function SharedPreviewSurface({
  kind,
  theme,
  title,
  description,
  kpiRow,
}: {
  kind: PreviewKind;
  theme: PreviewTheme;
  title: string;
  description: string;
  kpiRow: Array<[string, string]>;
}) {
  const [logoFailed, setLogoFailed] = useState(false);

  useEffect(() => {
    setLogoFailed(false);
  }, [theme.logoUrl]);

  // Ensure logo always remains crisp regardless of light/dark/opaque asset polarity
  const needsLightPill =
    !theme.isLight && (theme.logoMode === "light" || theme.logoMode === "has_opaque_background");
  const needsDarkPill = theme.isLight && theme.logoMode === "dark";

  return (
    <div
      className="flex-1 p-6 sm:p-7"
      style={{
        backgroundColor: theme.canvas,
        color: theme.ink,
        fontFamily: theme.bodyFont,
      }}
    >
      {kind === "hero" && (
        <div className="space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div
              className="inline-flex items-center gap-2 px-2.5 py-1 text-xs"
              style={{
                borderRadius: theme.ctaRadius,
                border: `1px solid ${theme.border}`,
                backgroundColor: theme.surface,
                color: theme.accentTextSafe,
                fontFamily: theme.monoFont,
              }}
            >
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ backgroundColor: theme.accent }}
              />
              <span className="truncate">{theme.badgeText}</span>
            </div>

            {theme.logoUrl && !logoFailed ? (
              <div
                className="flex h-7 items-center px-2"
                style={{
                  borderRadius: "6px",
                  backgroundColor: needsLightPill
                    ? "rgba(255,255,255,0.92)"
                    : needsDarkPill
                      ? "rgba(12,14,18,0.9)"
                      : "transparent",
                }}
              >
                <img
                  src={theme.logoUrl}
                  alt={`${title} logo`}
                  onError={() => setLogoFailed(true)}
                  className="h-4 max-w-[96px] object-contain"
                />
              </div>
            ) : (
              <span
                className="text-xs font-semibold uppercase tracking-wider"
                style={{ fontFamily: theme.monoFont, opacity: 0.55 }}
              >
                {title}
              </span>
            )}
          </div>

          <h3
            style={{
              fontFamily: theme.displayFont,
              fontSize: `${theme.h1SizePx}px`,
              fontWeight: theme.h1Weight,
              letterSpacing: theme.h1Tracking,
              lineHeight: 1.12,
              color: theme.ink,
            }}
          >
            Ship {title} workflows faster.
          </h3>

          <p
            className="text-sm leading-relaxed"
            style={{
              color: theme.ink,
              opacity: 0.78,
              fontFamily: theme.bodyFont,
              fontWeight: theme.bodyWeight,
            }}
          >
            {description}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              style={{
                backgroundColor: theme.ctaBg,
                color: theme.ctaInk,
                borderRadius: theme.ctaRadius,
                boxShadow: theme.ctaShadow,
                fontFamily: theme.bodyFont,
                fontWeight: 500,
              }}
              className="px-5 py-2.5 text-sm"
            >
              Start Building
            </button>
            <button
              type="button"
              style={{
                backgroundColor: "transparent",
                color: theme.ink,
                border: `1px solid ${theme.border}`,
                borderRadius: theme.ctaRadius,
                fontFamily: theme.bodyFont,
                fontWeight: 500,
              }}
              className="px-5 py-2.5 text-sm"
            >
              Read Docs
            </button>
          </div>

          <div className="grid grid-cols-3 gap-3 pt-2">
            {kpiRow.map(([val, lbl]) => (
              <div
                key={lbl}
                style={{
                  backgroundColor: theme.surface,
                  border: `1px solid ${theme.border}`,
                  borderRadius: theme.cardRadius,
                  boxShadow: theme.cardShadow,
                }}
                className="p-3.5"
              >
                <div
                  className="truncate text-sm font-semibold sm:text-base"
                  style={{ color: theme.accentTextSafe, fontFamily: theme.monoFont }}
                >
                  {val}
                </div>
                <div className="mt-0.5 text-[11px]" style={{ color: theme.ink, opacity: 0.7 }}>
                  {lbl}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {kind === "pricing" && (
        <div
          style={{
            backgroundColor: theme.surface,
            border: `1px solid ${theme.border}`,
            borderRadius: theme.cardRadius,
            boxShadow: theme.cardShadow,
          }}
          className="p-6"
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className="text-lg"
              style={{ fontFamily: theme.displayFont, fontWeight: theme.h1Weight }}
            >
              Pro Workspace
            </span>
            <span
              className="px-2.5 py-0.5 text-xs font-medium"
              style={{
                borderRadius: theme.ctaRadius,
                border: `1px solid ${theme.border}`,
                color: theme.accentTextSafe,
                fontFamily: theme.monoFont,
              }}
            >
              Recommended
            </span>
          </div>
          <div className="mt-4 flex items-baseline gap-1">
            <span
              className="text-4xl"
              style={{
                fontFamily: theme.displayFont,
                fontWeight: theme.h1Weight,
                letterSpacing: theme.h1Tracking,
              }}
            >
              $49
            </span>
            <span className="text-sm" style={{ opacity: 0.7 }}>
              /month
            </span>
          </div>
          <ul className="mt-5 space-y-2.5 text-sm" style={{ opacity: 0.88 }}>
            {[
              "Unlimited agent runs & live sync",
              "Priority API throughput & webhooks",
              "Team RBAC & audit telemetry",
            ].map((item) => (
              <li key={item} className="flex items-center gap-2">
                <Check className="h-4 w-4 shrink-0" style={{ color: theme.accentTextSafe }} />
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <button
            type="button"
            style={{
              backgroundColor: theme.ctaBg,
              color: theme.ctaInk,
              borderRadius: theme.ctaRadius,
              boxShadow: theme.ctaShadow,
              fontFamily: theme.bodyFont,
              fontWeight: 500,
            }}
            className="mt-6 w-full py-2.5 text-sm"
          >
            Upgrade to Pro
          </button>
        </div>
      )}

      {kind === "dashboard" && (
        <div
          style={{
            backgroundColor: theme.surface,
            border: `1px solid ${theme.border}`,
            borderRadius: theme.cardRadius,
            boxShadow: theme.cardShadow,
          }}
          className="p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold" style={{ fontFamily: theme.displayFont }}>
              Deployment Pipeline
            </span>
            <span
              className="inline-flex items-center gap-1.5 px-2 py-0.5 text-[11px]"
              style={{
                borderRadius: theme.ctaRadius,
                border: `1px solid ${theme.border}`,
                color: theme.accentTextSafe,
                fontFamily: theme.monoFont,
              }}
            >
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: theme.accent }}
              />
              Active
            </span>
          </div>
          <div className="mt-4 space-y-3.5">
            {[
              ["Edge Inference", "94%", "94%"],
              ["Index Freshness", "81%", "81%"],
              ["Token Budget", "62%", "62%"],
            ].map(([k, v, pct]) => (
              <div key={k} className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span style={{ opacity: 0.82 }}>{k}</span>
                  <span style={{ fontFamily: theme.monoFont }}>{v}</span>
                </div>
                <div
                  className="h-2 w-full overflow-hidden"
                  style={{
                    borderRadius: theme.ctaRadius,
                    backgroundColor: theme.border,
                  }}
                >
                  <div
                    className="h-full"
                    style={{
                      width: pct,
                      backgroundColor: theme.accent,
                      borderRadius: theme.ctaRadius,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

async function exportBrandCardPng(bundle: CompiledBundle) {
  if (typeof document !== "undefined" && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const a = bundle.audit;
  const em = a.empirical_metrics;
  const base = a.mode === "light" ? GENERIC_LIGHT_BASELINE : GENERIC_DARK_BASELINE;

  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 675;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.fillStyle = "#07080a";
  ctx.fillRect(0, 0, 1200, 675);

  // Header bar
  ctx.fillStyle = "#111318";
  ctx.fillRect(0, 0, 1200, 62);
  ctx.fillStyle = "#1f242d";
  ctx.fillRect(0, 62, 1200, 1);

  ctx.fillStyle = "#f3f4f6";
  ctx.font = "600 17px ui-monospace, SFMono-Regular, monospace";
  ctx.fillText(
    `BRANDSKILL DNA CARD  //  ${a.domain.toUpperCase()} (${a.mode.toUpperCase()})`,
    36,
    38,
    760
  );

  ctx.fillStyle = "#34d399";
  ctx.font = "600 14px ui-monospace, SFMono-Regular, monospace";
  ctx.textAlign = "right";
  ctx.fillText("POWERED BY CONTEXT.DEV", 1164, 38, 340);
  ctx.textAlign = "left";

  // Left card: Polarity-matched generic Tailwind default
  ctx.fillStyle = base.canvas;
  ctx.strokeStyle = base.border;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(36, 90, 546, 354, 16);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = base.accent;
  ctx.font = "700 12px ui-monospace, monospace";
  ctx.fillText(`CONTROL  //  GENERIC TAILWIND (${a.mode.toUpperCase()})`, 64, 126, 490);

  ctx.fillStyle = base.ink;
  ctx.font = "700 32px system-ui, sans-serif";
  ctx.fillText(`Ship ${a.title} faster.`, 64, 190, 490);

  ctx.globalAlpha = 0.72;
  ctx.font = "400 16px system-ui, sans-serif";
  ctx.fillText(`Canvas ${base.canvas} · Accent ${base.accent}`, 64, 228, 490);
  ctx.fillText(`Default Inter 700 · CTA radius 12px`, 64, 252, 490);
  ctx.globalAlpha = 1;

  ctx.fillStyle = base.cta_bg;
  ctx.beginPath();
  ctx.roundRect(64, 286, 186, 44, 12);
  ctx.fill();
  ctx.fillStyle = base.cta_ink;
  ctx.font = "600 15px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Start Building", 64 + 93, 313, 170);
  ctx.textAlign = "left";

  ctx.fillStyle = base.ink;
  ctx.globalAlpha = 0.8;
  ctx.font = "600 14px ui-monospace, monospace";
  ctx.fillText(`Baseline Drift vs Live Brand: ΔE₀₀ = ${em.baseline_mean_delta_e.toFixed(1)}`, 64, 396, 490);
  ctx.fillText(`Raw Context.dev JSON: ~${em.raw_context_json_est_tokens.toLocaleString("en-US")} tokens`, 64, 420, 490);
  ctx.globalAlpha = 1;

  // Right card: BrandSkill compiled tokens
  ctx.fillStyle = a.colors.canvas;
  ctx.strokeStyle = a.colors.accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(618, 90, 546, 354, 14);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = a.colors.accent_text_safe;
  ctx.font = "700 12px ui-monospace, monospace";
  ctx.fillText(`TREATMENT  //  ${a.title.toUpperCase()} BRANDSKILL`, 646, 126, 490);

  ctx.fillStyle = a.colors.ink;
  ctx.font = `${a.typography.h1.weight} 32px "${a.typography.display_font}", system-ui, sans-serif`;
  ctx.fillText(`Ship ${a.title} faster.`, 646, 190, 490);

  ctx.globalAlpha = 0.78;
  ctx.font = `400 16px "${a.typography.body_font}", system-ui, sans-serif`;
  ctx.fillText(`Font: ${a.typography.display_font} · H1 ${a.typography.h1.size} / w${a.typography.h1.weight}`, 646, 228, 490);
  ctx.fillText(`Canvas ${a.colors.canvas} · Accent ${a.colors.accent}`, 646, 252, 490);
  ctx.globalAlpha = 1;

  const btnRadNum = parseFloat(a.geometry.button_radius);
  const clampedBtnRad = Number.isFinite(btnRadNum) ? Math.min(22, Math.max(0, btnRadNum)) : 8;
  ctx.fillStyle = a.colors.cta_bg;
  ctx.beginPath();
  ctx.roundRect(646, 286, 186, 44, clampedBtnRad);
  ctx.fill();
  ctx.fillStyle = a.colors.cta_ink;
  ctx.font = `500 15px "${a.typography.body_font}", system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText("Start Building", 646 + 93, 313, 170);
  ctx.textAlign = "left";

  ctx.fillStyle = a.colors.ink;
  ctx.font = "600 14px ui-monospace, monospace";
  ctx.fillText(
    `Coverage: ${em.token_coverage_extracted}/${em.token_coverage_total} DOM groups · ${a.typography.emitted_font_faces} font faces`,
    646,
    396,
    490
  );
  ctx.fillText(
    `SKILL.md: ~${em.skill_est_tokens} tokens (${em.json_to_skill_compression_pct}% smaller than JSON)`,
    646,
    420,
    490
  );

  // Bottom swatch & telemetry tray
  ctx.fillStyle = "#0e1015";
  ctx.strokeStyle = "#1f242d";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(36, 470, 1128, 172, 14);
  ctx.fill();
  ctx.stroke();

  const swatches = [
    { label: "CANVAS", hex: a.colors.canvas, oklch: a.colors.canvas_oklch },
    { label: "SURFACE", hex: a.colors.surface, oklch: a.colors.surface_oklch },
    { label: "INK", hex: a.colors.ink, oklch: a.colors.ink_oklch },
    { label: "ACCENT", hex: a.colors.accent, oklch: a.colors.accent_oklch },
    { label: "CTA BG", hex: a.colors.cta_bg, oklch: a.colors.cta_bg_oklch },
    { label: "CTA INK", hex: a.colors.cta_ink, oklch: a.colors.cta_ink_oklch },
  ];
  swatches.forEach((sw, idx) => {
    const x = 60 + idx * 182;
    ctx.fillStyle = sw.hex;
    ctx.strokeStyle = "#334155";
    ctx.beginPath();
    ctx.roundRect(x, 492, 162, 46, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#9ca3af";
    ctx.font = "600 10px ui-monospace, monospace";
    ctx.fillText(sw.label, x, 558, 162);
    ctx.fillStyle = "#f3f4f6";
    ctx.font = "600 13px ui-monospace, monospace";
    ctx.fillText(sw.hex, x, 576, 162);
    ctx.fillStyle = "#6b7280";
    ctx.font = "400 10px ui-monospace, monospace";
    ctx.fillText(sw.oklch, x, 593, 162);
  });

  ctx.fillStyle = "#9ca3af";
  ctx.font = "500 12px ui-monospace, monospace";
  const wcag0 = a.wcag[0];
  const wcag2 = a.wcag[2];
  ctx.fillText(
    `WCAG Ink/Bg: ${wcag0?.ratio}:1 (${wcag0?.grade})  |  CTA: ${wcag2?.ratio}:1 (${wcag2?.grade})  |  CTA Radius: ${a.geometry.button_radius}  |  brandskill.vercel.app`,
    60,
    624,
    1080
  );

  const link = document.createElement("a");
  link.download = `brandskill-${a.domain.replace(/[^a-z0-9]+/g, "-")}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}

export default function BrandArena({ presets, benchmark }: Props) {
  const initialPreset = presets["linear.app"] || Object.values(presets)[0];
  const [bundle, setBundle] = useState<CompiledBundle>({
    ...initialPreset,
    cache_status: "PRESET",
  });
  const [domainInput, setDomainInput] = useState(initialPreset.audit.domain);
  const [modeInput, setModeInput] = useState<"auto" | "dark" | "light">("auto");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewKind, setPreviewKind] = useState<PreviewKind>("hero");
  const [fileTab, setFileTab] = useState<FileTab>("skill");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [loadedFontFamilies, setLoadedFontFamilies] = useState<Set<string>>(new Set());

  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const loadedFontKeysRef = useRef<Set<string>>(new Set());

  const a = bundle.audit;
  const em = a.empirical_metrics;

  // Safely load real extracted fonts via browser FontFace API through CORS-enabled /api/font-proxy (ZERO dangerouslySetInnerHTML!)
  useEffect(() => {
    let cancelled = false;
    const faces: FontFaceSpec[] = a.font_faces || [];
    if (typeof window === "undefined" || typeof FontFace === "undefined" || faces.length === 0) {
      return;
    }

    async function loadFaces() {
      const newlyLoaded: string[] = [];
      await Promise.all(
        faces.map(async (f) => {
          const key = `${f.family}|${f.weight}|${f.style}|${f.proxy_url}`;
          if (loadedFontKeysRef.current.has(key)) {
            newlyLoaded.push(f.family);
            return;
          }
          try {
            const ff = new FontFace(f.family, `url("${f.proxy_url}") format("${f.format}")`, {
              weight: f.weight,
              style: f.style,
              display: "swap",
            });
            const loaded = await ff.load();
            document.fonts.add(loaded);
            loadedFontKeysRef.current.add(key);
            newlyLoaded.push(f.family);
          } catch {
            // Silently fall back to stack if upstream font binary is unavailable
          }
        })
      );
      if (!cancelled && newlyLoaded.length > 0) {
        setLoadedFontFamilies((prev) => {
          const next = new Set(prev);
          for (const fam of newlyLoaded) next.add(fam.toLowerCase());
          return next;
        });
      }
    }

    loadFaces();
    return () => {
      cancelled = true;
    };
  }, [a.font_faces]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const activeFile = useMemo(() => {
    switch (fileTab) {
      case "skill":
        return { name: "SKILL.md", content: bundle.skill_md };
      case "design":
        return { name: "DESIGN.md", content: bundle.design_md };
      case "dtcg":
        return { name: "tokens.dtcg.json", content: bundle.tokens_dtcg_json };
      case "css":
        return { name: "tokens.css", content: bundle.tokens_css };
      case "tailwind":
        return { name: "tailwind-theme.css", content: bundle.tailwind_theme_css };
    }
  }, [bundle, fileTab]);

  async function handleCompile(targetDomain?: string, targetMode?: "auto" | "dark" | "light") {
    const rawDom = (targetDomain ?? domainInput).trim();
    const md = targetMode ?? modeInput;
    if (!rawDom) return;

    const clean = normalizeDomain(rawDom);
    setDomainInput(clean || rawDom);
    if (targetMode !== undefined) setModeInput(targetMode);
    setError(null);

    const preset = presets[clean];
    if (preset && (md === "auto" || preset.audit.mode === md)) {
      setBundle({ ...preset, cache_status: "PRESET" });
      return;
    }

    setLoading(true);
    try {
      const qs = new URLSearchParams({ domain: clean, mode: md });
      const res = await fetch(`/api/compile?${qs.toString()}`, { method: "GET" });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }
      setBundle(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to extract brand.");
    } finally {
      setLoading(false);
    }
  }

  async function copyStr(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      setError("Clipboard access was blocked by the browser. Select and copy manually.");
    }
  }

  const isLightBrand = a.mode === "light";
  const baseline = isLightBrand ? GENERIC_LIGHT_BASELINE : GENERIC_DARK_BASELINE;
  const h1PreviewPx = clampPx(a.typography.h1.size, 26, 40, 32);
  const scaledTracking = scaleLetterSpacing(a.typography.h1.letter_spacing, a.typography.h1.size, h1PreviewPx);

  const sharedDescription =
    a.description ||
    "Live computed tokens, verified WCAG 2.1 luminance contrast ratios, and negative anti-slop guardrails compiled via Context.dev.";

  const sharedKpis: Array<[string, string]> = [
    [`${a.wcag[0]?.ratio}:1`, `Ink/Bg (${a.wcag[0]?.grade})`],
    [`~${em.skill_est_tokens}`, "SKILL Tokens"],
    [a.geometry.button_radius, "CTA Radius"],
  ];

  const controlTheme: PreviewTheme = {
    canvas: baseline.canvas,
    surface: baseline.surface,
    ink: baseline.ink,
    accent: baseline.accent,
    accentTextSafe: isLightBrand ? "#3730a3" : "#a5b4fc",
    border: baseline.border,
    ctaBg: baseline.cta_bg,
    ctaInk: baseline.cta_ink,
    ctaRadius: baseline.button_radius,
    ctaShadow: "0 10px 25px -5px rgba(99, 102, 241, 0.35)",
    cardRadius: baseline.card_radius,
    cardShadow: isLightBrand
      ? "0 10px 25px -5px rgba(15, 23, 42, 0.08)"
      : "0 12px 30px -8px rgba(0, 0, 0, 0.45)",
    displayFont: "var(--font-inter), system-ui, sans-serif",
    bodyFont: "var(--font-inter), system-ui, sans-serif",
    monoFont: "var(--font-jetbrains), ui-monospace, monospace",
    h1SizePx: 32,
    h1Weight: 700,
    h1Tracking: "0px",
    bodyWeight: 400,
    badgeText: `generic tailwind (${a.mode})`,
    logoUrl: null,
    logoMode: null,
    isLight: isLightBrand,
  };

  const treatmentTheme: PreviewTheme = {
    canvas: a.colors.canvas,
    surface: a.colors.surface,
    ink: a.colors.ink,
    accent: a.colors.accent,
    accentTextSafe: a.colors.accent_text_safe,
    border: a.colors.border,
    ctaBg: a.colors.cta_bg,
    ctaInk: a.colors.cta_ink,
    ctaRadius: a.geometry.button_radius,
    ctaShadow: a.geometry.button_shadow,
    cardRadius: a.geometry.card_radius,
    cardShadow: a.geometry.card_shadow,
    displayFont: `"${a.typography.display_font}", system-ui, sans-serif`,
    bodyFont: `"${a.typography.body_font}", system-ui, sans-serif`,
    monoFont:
      a.typography.mono_font === "ui-monospace"
        ? "ui-monospace, monospace"
        : `"${a.typography.mono_font}", ui-monospace, monospace`,
    h1SizePx: h1PreviewPx,
    h1Weight: a.typography.h1.weight,
    h1Tracking: scaledTracking,
    bodyWeight: a.typography.body.weight,
    badgeText: `${a.domain} · ${a.mode}`,
    logoUrl: a.logo_url,
    logoMode: a.logo_mode,
    isLight: isLightBrand,
  };

  const displayFontActiveInBrowser = loadedFontFamilies.has(a.typography.display_font.toLowerCase());
  const modeFlag = modeInput !== "auto" ? ` --mode ${a.mode}` : "";
  const cliCmd = `curl -fsSL https://brandskill.vercel.app/cli.mjs | node - ${a.domain}${modeFlag}`;

  return (
    <div className="relative min-h-screen bg-grid-subtle">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#060709]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-md border border-emerald-400/30 bg-emerald-500/10 font-mono text-xs font-bold text-emerald-300">
              BS
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-sm font-semibold tracking-tight text-white">
                  BrandSkill
                </span>
                <span className="rounded border border-white/10 bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                  W3C DTCG 2025.10
                </span>
              </div>
              <p className="text-[11px] text-zinc-400">
                URL → Grounded Agent <code className="text-zinc-200">SKILL.md</code> Compiler ·
                Powered by{" "}
                <a
                  href="https://context.dev"
                  target="_blank"
                  rel="noreferrer"
                  className="text-emerald-400 underline decoration-emerald-400/40 underline-offset-2 hover:text-emerald-300"
                >
                  Context.dev
                </a>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => exportBrandCardPng(bundle)}
              className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-white/5 px-3 py-1.5 font-mono text-xs text-zinc-200 transition hover:border-emerald-400/50 hover:bg-emerald-500/10 hover:text-emerald-200"
            >
              <ImageIcon className="h-3.5 w-3.5" />
              Export DNA Card
            </button>
            <a
              href="https://github.com/NDilanka/brandskill"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-white px-3 py-1.5 font-mono text-xs font-semibold text-black transition hover:bg-zinc-200"
            >
              <Code2 className="h-3.5 w-3.5" />
              GitHub
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6">
        {/* Hero + Live URL Compiler Bar */}
        <section className="space-y-5">
          <div className="max-w-3xl space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 font-mono text-[11px] text-emerald-300">
              <Zap className="h-3 w-3" />
              Live Context.dev Styleguide Extraction · W3C DTCG 2025.10 · WCAG 2.1 SC 1.4.3
            </div>
            <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              Replace generic AI defaults with live{" "}
              <span className="text-emerald-400">Context.dev</span> Brand DNA.
            </h1>
            <p className="text-sm leading-relaxed text-zinc-400 sm:text-base">
              Paste any public domain. BrandSkill extracts its computed styleguide, real webfont
              files, CSS Color 4 OKLCH tokens, WCAG 2.1 contrast audit, and negative anti-slop
              guardrails—compiling raw Context.dev JSON into a{" "}
              <strong className="text-zinc-200">~500-token Agent SKILL.md</strong>.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleCompile();
            }}
            className="flex flex-col gap-2.5 sm:flex-row"
          >
            <div className="relative flex-1">
              <input
                type="text"
                value={domainInput}
                onChange={(e) => setDomainInput(e.target.value)}
                placeholder="Type any domain — stripe.com, notion.so, cursor.com, openai.com..."
                className="w-full rounded-lg border border-white/15 bg-[#0d0f13] px-4 py-3 pr-36 font-mono text-sm text-white placeholder-zinc-500 outline-none transition focus:border-emerald-400/60"
              />
              {bundle.cache_status ? (
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-[10px] text-zinc-400">
                  {bundle.cache_status} · {a.extract_latency_sec.toFixed(2)}s
                </span>
              ) : null}
            </div>

            <div className="flex items-center gap-2">
              <div className="flex rounded-lg border border-white/15 bg-[#0d0f13] p-1 font-mono text-xs">
                {(["auto", "dark", "light"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setModeInput(m)}
                    className={`whitespace-nowrap rounded-md px-2.5 py-1.5 capitalize transition ${
                      modeInput === m
                        ? "bg-white font-semibold text-black"
                        : "bg-transparent text-zinc-300 hover:text-white"
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>

              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-emerald-400 px-5 py-3 font-mono text-xs font-bold text-black transition hover:bg-emerald-300 disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Extracting...
                  </>
                ) : (
                  <>
                    Compile Live
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Instant Presets */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider text-zinc-500">
              Instant presets:
            </span>
            {PRESET_ORDER.filter((d) => presets[d]).map((dom) => {
              const p = presets[dom].audit;
              const active = a.domain === dom;
              return (
                <button
                  key={dom}
                  type="button"
                  onClick={() => handleCompile(dom, "auto")}
                  className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 font-mono text-xs outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                    active
                      ? "border-emerald-400/70 bg-emerald-500/15 text-emerald-200"
                      : "border-white/10 bg-[#0d0f13] text-zinc-300 hover:border-white/25 hover:text-white"
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full border border-white/25"
                    style={{ backgroundColor: p.colors.accent }}
                  />
                  {dom}
                </button>
              );
            })}
          </div>

          {a.mode_enforced_by_site ? (
            <div className="flex items-center gap-2 rounded-lg border border-sky-500/30 bg-sky-500/10 px-4 py-2.5 font-mono text-xs text-sky-200">
              <Info className="h-4 w-4 shrink-0" />
              <span>
                Requested <strong>{a.requested_mode}</strong> mode, but <strong>{a.domain}</strong>{" "}
                enforces <strong>{a.mode}</strong> mode regardless of{" "}
                <code>prefers-color-scheme</code>.
              </span>
            </div>
          ) : null}

          {error ? (
            <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 font-mono text-xs text-red-200">
              {error}
            </div>
          ) : null}
        </section>

        {/* Empirical Telemetry HUD */}
        <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-white/10 bg-[#0b0d11] p-4">
            <div className="font-mono text-[11px] uppercase tracking-wider text-zinc-500">
              Polarity-Matched Baseline ΔE₀₀
            </div>
            <div className="mt-2 flex items-baseline gap-2 font-mono">
              <span className="text-2xl font-bold text-white">
                {em.baseline_mean_delta_e.toFixed(1)}
              </span>
              <span className="text-xs text-zinc-400">vs generic {em.baseline_polarity}</span>
            </div>
            <p className="mt-1 text-xs text-zinc-400">
              Mean CIEDE2000 distance across canvas, surface, ink, accent & CTA.
            </p>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#0b0d11] p-4">
            <div className="font-mono text-[11px] uppercase tracking-wider text-zinc-500">
              JSON → SKILL.md Compression
            </div>
            <div className="mt-2 flex items-baseline gap-2 font-mono">
              <span className="text-2xl font-bold text-emerald-400">
                {em.json_to_skill_compression_pct.toFixed(1)}%
              </span>
              <span className="text-xs text-zinc-400">smaller</span>
            </div>
            <p className="mt-1 font-mono text-xs text-zinc-400">
              ~{em.raw_context_json_est_tokens.toLocaleString("en-US")} JSON →{" "}
              <strong className="text-zinc-200">~{em.skill_est_tokens}</strong> SKILL tok (bundle ~
              {em.full_bundle_est_tokens.toLocaleString("en-US")})
            </p>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#0b0d11] p-4">
            <div className="font-mono text-[11px] uppercase tracking-wider text-zinc-500">
              WCAG 2.1 SC 1.4.3 Audit
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2 font-mono">
              <span className="text-2xl font-bold text-white">{a.wcag[0]?.ratio}:1</span>
              <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${gradeBadgeClasses(a.wcag[0]?.grade || "FAIL")}`}>
                {a.wcag[0]?.grade}
              </span>
              {a.colors.ink_sanitized ? (
                <span className="rounded border border-amber-400/30 bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-300">
                  OKLCH Sanitized
                </span>
              ) : null}
            </div>
            <p className="mt-1 text-xs text-zinc-400">
              CTA: <strong className="text-zinc-200">{a.wcag[2]?.ratio}:1 ({a.wcag[2]?.grade})</strong>
              {a.colors.ink_sanitized
                ? ` · Ink ${a.colors.raw_ink} → ${a.colors.ink}`
                : ""}
            </p>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#0b0d11] p-4">
            <div className="font-mono text-[11px] uppercase tracking-wider text-zinc-500">
              Live Font & Token Coverage
            </div>
            <div className="mt-2 flex items-center justify-between gap-2 font-mono">
              <span className="truncate text-lg font-bold text-white">
                {a.typography.display_font}
              </span>
              <span
                className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                  displayFontActiveInBrowser || a.typography.display_font_loaded
                    ? "bg-emerald-500/20 text-emerald-300"
                    : "bg-zinc-700/60 text-zinc-300"
                }`}
              >
                {displayFontActiveInBrowser
                  ? "Loaded Live"
                  : a.typography.display_font_loaded
                    ? `${a.typography.emitted_font_faces} faces`
                    : "Fallback"}
              </span>
            </div>
            <p className="mt-1 font-mono text-xs text-zinc-400">
              Coverage {em.token_coverage_extracted}/{em.token_coverage_total} · H1{" "}
              {a.typography.h1.size}/w{a.typography.h1.weight} · r={a.geometry.button_radius}
            </p>
          </div>
        </section>

        {/* Controlled Side-by-Side Morph Arena (100% Shared Component JSX) */}
        <section className="space-y-4">
          <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
                <Layers className="h-4 w-4 text-emerald-400" />
                Controlled Visual Morph Arena — Shared JSX, Two Token Regimes
              </h2>
              <p className="text-xs text-zinc-400">
                Both panes render the exact same React component and copy. Left applies polarity-matched
                generic Tailwind defaults; Right injects Context.dev tokens +{" "}
                {a.typography.display_font_loaded ? (
                  <>
                    CORS-proxied <code className="text-zinc-200">{a.typography.display_font}</code>{" "}
                    font files
                  </>
                ) : (
                  <>fallback font stack</>
                )}
                .
              </p>
            </div>

            <div className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/10 bg-[#0b0d11] p-1 font-mono text-xs">
              {(
                [
                  ["hero", "Product Hero"],
                  ["pricing", "Pricing Card"],
                  ["dashboard", "Telemetry Widget"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPreviewKind(id)}
                  className={`whitespace-nowrap rounded-md px-3 py-1.5 transition ${
                    previewKind === id
                      ? "bg-white font-semibold text-black"
                      : "bg-transparent text-zinc-300 hover:bg-white/5 hover:text-white"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* LEFT: CONTROL — Polarity-Matched Generic Tailwind */}
            <div
              className="flex flex-col overflow-hidden rounded-2xl border"
              style={{ borderColor: baseline.border, backgroundColor: baseline.canvas }}
            >
              <div
                className="flex items-center justify-between border-b px-4 py-2.5 font-mono text-[11px]"
                style={{
                  borderColor: baseline.border,
                  backgroundColor: baseline.surface,
                  color: baseline.ink,
                }}
              >
                <span
                  className={`flex items-center gap-1.5 font-semibold ${
                    isLightBrand ? "text-red-700" : "text-red-400"
                  }`}
                >
                  <ShieldAlert className="h-3.5 w-3.5" />
                  CONTROL · Generic Tailwind ({a.mode})
                </span>
                <span style={{ opacity: 0.78 }}>
                  ΔE₀₀ vs brand = <strong>{em.baseline_mean_delta_e.toFixed(1)}</strong>
                </span>
              </div>

              <SharedPreviewSurface
                kind={previewKind}
                theme={controlTheme}
                title={a.title}
                description={sharedDescription}
                kpiRow={sharedKpis}
              />
            </div>

            {/* RIGHT: TREATMENT — Context.dev BrandSkill */}
            <div
              className="flex flex-col overflow-hidden rounded-2xl border"
              style={{
                backgroundColor: a.colors.canvas,
                borderColor: isLightBrand ? "rgba(0,0,0,0.16)" : "rgba(52,211,153,0.4)",
              }}
            >
              <div
                className="flex items-center justify-between border-b px-4 py-2.5 font-mono text-[11px]"
                style={{
                  borderColor: a.colors.border,
                  backgroundColor: a.colors.surface,
                  color: a.colors.ink,
                }}
              >
                <span className="flex items-center gap-1.5 font-semibold">
                  <ShieldCheck
                    className={`h-3.5 w-3.5 ${isLightBrand ? "text-emerald-700" : "text-emerald-400"}`}
                  />
                  TREATMENT · {a.title} BrandSkill ({a.mode})
                </span>
                <span style={{ opacity: 0.85 }}>
                  {a.typography.display_font} · {em.token_coverage_extracted}/{em.token_coverage_total} DOM
                </span>
              </div>

              <SharedPreviewSurface
                kind={previewKind}
                theme={treatmentTheme}
                title={a.title}
                description={sharedDescription}
                kpiRow={sharedKpis}
              />
            </div>
          </div>

          {/* Swatch & Negative Anti-Slop Guardrails Strip */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="rounded-xl border border-white/10 bg-[#0b0d11] p-5 lg:col-span-5">
              <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Extracted Semantic Tokens (Hex + CSS Color 4 OKLCH)
              </h3>
              <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {[
                  ["Canvas", a.colors.canvas, a.colors.canvas_oklch],
                  ["Surface", a.colors.surface, a.colors.surface_oklch],
                  ["Primary Ink", a.colors.ink, a.colors.ink_oklch],
                  ["Accent", a.colors.accent, a.colors.accent_oklch],
                  ["CTA Bg", a.colors.cta_bg, a.colors.cta_bg_oklch],
                  ["CTA Ink", a.colors.cta_ink, a.colors.cta_ink_oklch],
                ].map(([role, hex, oklch]) => (
                  <button
                    key={role}
                    type="button"
                    title={`${role}: ${hex} · ${oklch}`}
                    onClick={() => copyStr(`sw-${role}`, hex)}
                    className="group flex flex-col rounded-lg border border-white/10 bg-[#11141b] p-2 text-left transition hover:border-white/25"
                  >
                    <div
                      className="h-8 w-full rounded border border-white/15"
                      style={{ backgroundColor: hex }}
                    />
                    <span className="mt-1.5 font-mono text-[10px] text-zinc-400">{role}</span>
                    <span className="font-mono text-xs font-semibold text-zinc-100">
                      {copiedKey === `sw-${role}` ? "Copied!" : hex}
                    </span>
                    <span className="mt-0.5 truncate font-mono text-[9px] text-zinc-500">
                      {oklch}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#0b0d11] p-5 lg:col-span-7">
              <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Auto-Derived Negative Constraints (Anti-Slop Guardrails)
              </h3>
              <ul className="mt-3 space-y-2">
                {a.anti_slop_rules.map((rule, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 rounded-lg border border-white/5 bg-white/[0.02] px-3 py-2 font-mono text-xs leading-relaxed text-zinc-300"
                  >
                    <span className="mt-0.5 shrink-0 rounded bg-red-500/15 px-1.5 py-0.5 text-[10px] font-bold text-red-300">
                      LOCK {idx + 1}
                    </span>
                    <span>{rule}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* 5-Tab Machine-Readable Artifact Inspector + Zero-Dep CLI */}
        <section className="overflow-hidden rounded-2xl border border-white/10 bg-[#0b0d11]">
          <div className="flex flex-col justify-between gap-3 border-b border-white/10 bg-[#0e1117] px-4 py-3 sm:flex-row sm:items-center">
            <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs">
              {(
                [
                  ["skill", "SKILL.md"],
                  ["design", "DESIGN.md"],
                  ["dtcg", "tokens.dtcg.json"],
                  ["css", "tokens.css"],
                  ["tailwind", "tailwind-theme.css"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFileTab(key)}
                  className={`whitespace-nowrap rounded-md px-3 py-1.5 transition ${
                    fileTab === key
                      ? "bg-emerald-400 font-bold text-black"
                      : "bg-transparent text-zinc-300 hover:bg-white/5 hover:text-white"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => copyStr("file", activeFile.content)}
                className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-white/5 px-3 py-1.5 font-mono text-xs text-zinc-200 hover:bg-white/10"
              >
                {copiedKey === "file" ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" /> Copy
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => downloadText(activeFile.name, activeFile.content)}
                className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-white/5 px-3 py-1.5 font-mono text-xs text-zinc-200 hover:bg-white/10"
              >
                <Download className="h-3.5 w-3.5" /> Download
              </button>
            </div>
          </div>

          <pre className="max-h-[420px] overflow-auto p-5 font-mono text-xs leading-relaxed text-zinc-200">
            <code>{activeFile.content}</code>
          </pre>

          <div className="flex flex-col items-start justify-between gap-2 border-t border-white/10 bg-[#080a0e] px-4 py-3 sm:flex-row sm:items-center">
            <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-zinc-300">
              <Terminal className="h-4 w-4 shrink-0 text-emerald-400" />
              <span className="text-zinc-500">Zero-install CLI (Node 18+):</span>
              <code className="break-all rounded bg-white/5 px-2 py-1 text-emerald-300">
                {cliCmd}
              </code>
            </div>
            <button
              type="button"
              onClick={() => copyStr("cli", cliCmd)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 font-mono text-xs text-emerald-300 hover:bg-emerald-500/20"
            >
              {copiedKey === "cli" ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copiedKey === "cli" ? "Copied CLI" : "Copy CLI"}
            </button>
          </div>
        </section>

        {/* Empirical 7-Brand Live Extraction Audit Table */}
        <section className="space-y-3">
          <div>
            <h2 className="text-lg font-semibold text-white">
              Live 7-Domain Context.dev Extraction Audit (Single Compiler)
            </h2>
            <p className="text-xs text-zinc-400">
              Generated atomically via <code className="text-zinc-300">brand.retrieve</code> +{" "}
              <code className="text-zinc-300">web.extractStyleguide</code>. Baseline ΔE₀₀ compares
              each brand against a <em>polarity-matched</em> generic Tailwind default. Click any row
              to load into the Arena.
            </p>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0b0d11]">
            <table className="w-full text-left font-mono text-xs">
              <thead className="border-b border-white/10 bg-white/[0.02] text-[11px] uppercase text-zinc-400">
                <tr>
                  <th className="px-4 py-3">Domain</th>
                  <th className="px-4 py-3">Mode</th>
                  <th className="px-4 py-3">Display Font</th>
                  <th className="px-4 py-3">Latency</th>
                  <th className="px-4 py-3">Baseline ΔE₀₀</th>
                  <th className="px-4 py-3">Coverage</th>
                  <th className="px-4 py-3">JSON → SKILL Tok</th>
                  <th className="px-4 py-3">WCAG Ink / CTA</th>
                  <th className="px-4 py-3">Sanitizer</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {benchmark.map((row) => (
                  <tr
                    key={row.domain}
                    onClick={() => handleCompile(row.domain, "auto")}
                    className={`cursor-pointer transition hover:bg-white/[0.04] ${
                      a.domain === row.domain ? "bg-emerald-500/10" : ""
                    }`}
                  >
                    <td className="px-4 py-3 font-semibold text-white">
                      <span className="inline-flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full border border-white/25"
                          style={{ backgroundColor: row.accent }}
                        />
                        {row.domain}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-zinc-400">{row.mode}</td>
                    <td className="px-4 py-3 text-zinc-200">
                      {row.display_font}{" "}
                      <span className="text-zinc-500">({row.emitted_font_faces})</span>
                    </td>
                    <td className="px-4 py-3 text-zinc-400">{row.latency_s.toFixed(2)}s</td>
                    <td className="px-4 py-3 text-zinc-200">
                      {row.baseline_mean_delta_e.toFixed(1)}
                    </td>
                    <td className="px-4 py-3 font-semibold text-emerald-400">{row.coverage}</td>
                    <td className="px-4 py-3 text-zinc-300">
                      {row.raw_json_tokens.toLocaleString("en-US")} →{" "}
                      <strong className="text-white">{row.skill_tokens}</strong>{" "}
                      <span className="text-emerald-400">({row.compression_pct}%)</span>
                    </td>
                    <td className="px-4 py-3 text-zinc-300">
                      {row.wcag_ink_ratio}:1{" "}
                      <span className="text-zinc-500">({row.wcag_ink_grade})</span> /{" "}
                      {row.wcag_cta_ratio}:1{" "}
                      <span className="text-zinc-500">({row.wcag_cta_grade})</span>
                    </td>
                    <td className="px-4 py-3">
                      {row.ink_sanitized ? (
                        <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-300">
                          {row.raw_ink} → {row.ink}
                        </span>
                      ) : (
                        <span className="text-zinc-500">Clean</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <footer className="border-t border-white/10 pt-6 text-center font-mono text-xs text-zinc-500">
          Built by{" "}
          <a
            href="https://x.com/TheCoderBtw"
            target="_blank"
            rel="noreferrer"
            className="text-zinc-300 hover:text-white"
          >
            @TheCoderBtw
          </a>{" "}
          · Powered by{" "}
          <a
            href="https://context.dev"
            target="_blank"
            rel="noreferrer"
            className="text-emerald-400 hover:text-emerald-300"
          >
            Context.dev
          </a>{" "}
          · Standards: W3C DTCG 2025.10 · CSS Color 4 OKLCH · WCAG 2.1 SC 1.4.3 · Agent Skills
        </footer>
      </main>
    </div>
  );
}
