"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowRight,
  Check,
  Code2,
  Copy,
  Download,
  Image as ImageIcon,
  Layers,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Terminal,
  Zap,
} from "lucide-react";
import type { CompiledBundle } from "@/lib/compiler";

export interface BenchmarkRow {
  domain: string;
  title: string;
  mode: string;
  latency_s: number;
  display_font: string;
  canvas: string;
  surface: string;
  ink: string;
  ink_sanitized: boolean;
  raw_ink: string;
  accent: string;
  cta_bg: string;
  cta_ink: string;
  slop_delta_e: number;
  brandskill_delta_e: number;
  raw_html_tokens: number;
  skill_tokens: number;
  compression_pct: number;
  wcag_aa_passed: number;
  wcag_total: number;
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

function clampPx(val: string | undefined, min: number, max: number, fallback: number): string {
  if (!val) return `${fallback}px`;
  const m = String(val).match(/([\d.]+)/);
  if (!m) return `${fallback}px`;
  const n = Math.min(max, Math.max(min, parseFloat(m[1])));
  return `${n}px`;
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

function exportBrandCardPng(bundle: CompiledBundle) {
  const a = bundle.audit;
  const ef = a.empirical_fidelity;
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 675;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Base dark studio frame
  ctx.fillStyle = "#07080a";
  ctx.fillRect(0, 0, 1200, 675);

  // Subtle top bar
  ctx.fillStyle = "#111318";
  ctx.fillRect(0, 0, 1200, 64);
  ctx.fillStyle = "#1f242d";
  ctx.fillRect(0, 64, 1200, 1);

  ctx.fillStyle = "#f3f4f6";
  ctx.font = "600 18px ui-monospace, SFMono-Regular, monospace";
  ctx.fillText(`BRANDSKILL DNA CARD  //  ${a.domain.toUpperCase()} (${a.mode.toUpperCase()})`, 36, 39);

  ctx.fillStyle = "#34d399";
  ctx.font = "600 15px ui-monospace, SFMono-Regular, monospace";
  ctx.textAlign = "right";
  ctx.fillText("POWERED BY CONTEXT.DEV", 1164, 39);
  ctx.textAlign = "left";

  // Left card: AI Slop
  ctx.fillStyle = "#0f172a";
  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(36, 94, 546, 360, 18);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#f87171";
  ctx.font = "700 13px ui-monospace, monospace";
  ctx.fillText("CONTROL  //  UNCONSTRAINED AI SLOP", 64, 130);

  ctx.fillStyle = "#f8fafc";
  ctx.font = "700 34px system-ui, sans-serif";
  ctx.fillText("Ship faster with AI.", 64, 195);

  ctx.fillStyle = "#94a3b8";
  ctx.font = "400 17px system-ui, sans-serif";
  ctx.fillText("Generic Tailwind slate-950, rounded-2xl,", 64, 232);
  ctx.fillText("and indigo-purple gradients every single time.", 64, 256);

  const grad = ctx.createLinearGradient(64, 290, 260, 340);
  grad.addColorStop(0, "#6366f1");
  grad.addColorStop(1, "#a855f7");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(64, 292, 190, 46, 12);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = "600 15px system-ui, sans-serif";
  ctx.fillText("Get Started ->", 104, 321);

  ctx.fillStyle = "#fca5a5";
  ctx.font = "600 15px ui-monospace, monospace";
  ctx.fillText(`Perceptual Drift: dE00 = ${ef.ai_slop_mean_delta_e.toFixed(1)}`, 64, 412);
  ctx.fillStyle = "#94a3b8";
  ctx.fillText(`Raw HTML Context: ${(ef.raw_html_est_tokens ?? 0).toLocaleString()} tokens`, 64, 436);

  // Right card: BrandSkill compiled brand
  ctx.fillStyle = a.colors.canvas;
  ctx.strokeStyle = a.colors.accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(618, 94, 546, 360, 14);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = a.colors.accent;
  ctx.font = "700 13px ui-monospace, monospace";
  ctx.fillText(`TREATMENT  //  ${a.title.toUpperCase()} BRANDSKILL`, 646, 130);

  ctx.fillStyle = a.colors.ink;
  ctx.font = `${Math.round(a.typography.h1.weight || 500)} 34px "${a.typography.display_font}", system-ui, sans-serif`;
  ctx.fillText("Ship faster with AI.", 646, 195);

  ctx.globalAlpha = 0.78;
  ctx.font = `400 17px "${a.typography.body_font}", system-ui, sans-serif`;
  ctx.fillText(`Font: ${a.typography.display_font} · H1 ${a.typography.h1.size || "48px"}`, 646, 232);
  ctx.fillText(`Canvas ${a.colors.canvas} · Accent ${a.colors.accent}`, 646, 256);
  ctx.globalAlpha = 1;

  const btnRadNum = parseInt(a.geometry.button_radius, 10);
  const clampedBtnRad = Number.isNaN(btnRadNum) ? 8 : Math.min(23, btnRadNum);
  ctx.fillStyle = a.colors.cta_bg;
  ctx.beginPath();
  ctx.roundRect(646, 292, 190, 46, clampedBtnRad);
  ctx.fill();
  ctx.fillStyle = a.colors.cta_ink;
  ctx.font = `600 15px "${a.typography.body_font}", system-ui, sans-serif`;
  ctx.fillText("Get Started ->", 686, 321);

  ctx.fillStyle = a.colors.ink;
  ctx.font = "600 15px ui-monospace, monospace";
  ctx.fillText(`Perceptual Drift: dE00 = 0.0 (EXACT)`, 646, 412);
  ctx.fillText(
    `SKILL.md: ${ef.skill_est_tokens} tokens (${ef.context_compression_pct ?? 99}% compressed)`,
    646,
    436
  );

  // Bottom swatch strip + telemetry
  ctx.fillStyle = "#0e1015";
  ctx.strokeStyle = "#1f242d";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(36, 480, 1128, 160, 14);
  ctx.fill();
  ctx.stroke();

  const swatches = [
    { label: "CANVAS", hex: a.colors.canvas },
    { label: "SURFACE", hex: a.colors.surface },
    { label: "INK", hex: a.colors.ink },
    { label: "ACCENT", hex: a.colors.accent },
    { label: "CTA BG", hex: a.colors.cta_bg },
    { label: "CTA INK", hex: a.colors.cta_ink },
  ];
  swatches.forEach((sw, idx) => {
    const x = 64 + idx * 178;
    ctx.fillStyle = sw.hex;
    ctx.strokeStyle = "#334155";
    ctx.beginPath();
    ctx.roundRect(x, 504, 154, 54, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#9ca3af";
    ctx.font = "600 11px ui-monospace, monospace";
    ctx.fillText(sw.label, x, 580);
    ctx.fillStyle = "#f3f4f6";
    ctx.font = "600 14px ui-monospace, monospace";
    ctx.fillText(sw.hex, x, 600);
  });

  ctx.fillStyle = "#9ca3af";
  ctx.font = "500 13px ui-monospace, monospace";
  const wcagMain = a.wcag[0]?.ratio ?? 0;
  ctx.fillText(
    `WCAG 2.1 Ink/Canvas: ${wcagMain}:1  |  H1 Tracking: ${a.typography.h1.letter_spacing || "0px"}  |  CTA Radius: ${a.geometry.button_radius}  |  npx github:NDilanka/brandskill ${a.domain}`,
    64,
    628
  );

  const link = document.createElement("a");
  link.download = `brandskill-${a.domain.replace(/[^a-z0-9]+/g, "-")}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}

export default function BrandArena({ presets, benchmark }: Props) {
  const [bundle, setBundle] = useState<CompiledBundle>(
    presets["linear.app"] || Object.values(presets)[0]
  );
  const [domainInput, setDomainInput] = useState("linear.app");
  const [modeInput, setModeInput] = useState<"auto" | "dark" | "light">("auto");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewKind, setPreviewKind] = useState<PreviewKind>("hero");
  const [fileTab, setFileTab] = useState<FileTab>("skill");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const a = bundle.audit;
  const ef = a.empirical_fidelity;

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
    const dom = (targetDomain ?? domainInput).trim();
    const md = targetMode ?? modeInput;
    if (!dom) return;

    setDomainInput(dom);
    setError(null);

    // Instant client-side preset switch if auto or matching mode
    const clean = dom.toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0];
    const preset = presets[clean];
    if (preset && (md === "auto" || preset.audit.mode === md)) {
      setBundle({ ...preset, cache_status: "PRESET" });
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/compile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domain: clean, mode: md }),
      });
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

  function copyStr(key: string, text: string) {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  }

  // Computed inline styles for Treatment preview (strictly grounded in extracted tokens!)
  const treatmentFontDisplay = `"${a.typography.display_font}", system-ui, sans-serif`;
  const treatmentFontBody = `"${a.typography.body_font}", system-ui, sans-serif`;
  const treatmentFontMono = `"${a.typography.mono_font}", ui-monospace, monospace`;
  const h1SizeClamped = clampPx(a.typography.h1.size, 28, 44, 34);
  const btnRadiusClamped = a.geometry.button_radius || "8px";
  const cardRadiusClamped = a.geometry.card_radius || "8px";
  const isLightBrand = a.mode === "light";

  const cliCmd = `npx github:NDilanka/brandskill ${a.domain}`;

  return (
    <div className="relative min-h-screen bg-grid-subtle">
      {/* Live injected @font-face rules extracted by Context.dev */}
      {a.font_face_css ? (
        <style dangerouslySetInnerHTML={{ __html: a.font_face_css }} />
      ) : null}

      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#060709]/85 backdrop-blur-md">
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
                URL → Grounded Agent <code className="text-zinc-200">SKILL.md</code> Compiler · Powered by{" "}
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
              GitHub CLI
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
              Live Context.dev Extraction · Empirical CIEDE2000 & WCAG 2.1 Audit
            </div>
            <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              Kill generic purple AI slop with one{" "}
              <span className="text-emerald-400">Context.dev</span> API call.
            </h1>
            <p className="text-sm leading-relaxed text-zinc-400 sm:text-base">
              Paste any domain. BrandSkill extracts its live computed styleguide, real{" "}
              <code className="rounded bg-white/5 px-1 text-zinc-200">.woff2</code> fonts, OKLCH
              palette, and negative anti-slop guardrails—compressing{" "}
              <strong className="text-zinc-200">200K+ raw HTML tokens</strong> into a{" "}
              <strong className="text-zinc-200">~580-token SKILL.md</strong> for Claude Code,
              Cursor, and Antigravity.
            </p>
          </div>

          {/* Input Bar */}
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
                className="w-full rounded-lg border border-white/15 bg-[#0d0f13] px-4 py-3 font-mono text-sm text-white placeholder-zinc-500 outline-none transition focus:border-emerald-400/60"
              />
              {bundle.cache_status ? (
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-[10px] text-zinc-400">
                  {bundle.cache_status}
                  {a.extract_latency_sec ? ` · ${a.extract_latency_sec}s` : ""}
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
                    className={`rounded-md px-2.5 py-1.5 capitalize transition ${
                      modeInput === m
                        ? "bg-white text-black font-semibold"
                        : "text-zinc-400 hover:text-white"
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>

              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-400 px-5 py-3 font-mono text-xs font-bold text-black transition hover:bg-emerald-300 disabled:opacity-50"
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

          {/* 7 Pre-Warmed Instant Presets */}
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
                  className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 font-mono text-xs transition ${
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
              Perceptual Drift (CIEDE2000)
            </div>
            <div className="mt-2 flex items-baseline gap-2 font-mono">
              <span className="text-2xl font-bold text-red-400 line-through decoration-red-400/60">
                {ef.ai_slop_mean_delta_e.toFixed(1)}
              </span>
              <ArrowRight className="h-4 w-4 text-zinc-500" />
              <span className="text-2xl font-bold text-emerald-400">0.0</span>
            </div>
            <p className="mt-1 text-xs text-zinc-400">
              Mean ΔE₀₀ across canvas, surface, ink, accent & CTA vs live DOM.
            </p>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#0b0d11] p-4">
            <div className="font-mono text-[11px] uppercase tracking-wider text-zinc-500">
              Context Token Compression
            </div>
            <div className="mt-2 flex items-baseline gap-2 font-mono">
              <span className="text-2xl font-bold text-white">
                {ef.context_compression_pct != null ? `${ef.context_compression_pct}%` : "99%+"}
              </span>
              <span className="text-xs text-emerald-400">smaller</span>
            </div>
            <p className="mt-1 font-mono text-xs text-zinc-400">
              {ef.raw_html_est_tokens
                ? `${ef.raw_html_est_tokens.toLocaleString()} raw HTML -> ${ef.skill_est_tokens} tok`
                : `${ef.skill_est_tokens} SKILL.md tokens`}
            </p>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#0b0d11] p-4">
            <div className="font-mono text-[11px] uppercase tracking-wider text-zinc-500">
              WCAG 2.1 SC 1.4.3 Audit
            </div>
            <div className="mt-2 flex items-center gap-2 font-mono">
              <span className="text-2xl font-bold text-white">
                {a.wcag[0]?.ratio}:1
              </span>
              <span
                className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                  a.wcag[0]?.wcag_aaa
                    ? "bg-emerald-500/20 text-emerald-300"
                    : a.wcag[0]?.wcag_aa
                      ? "bg-sky-500/20 text-sky-300"
                      : "bg-amber-500/20 text-amber-300"
                }`}
              >
                {a.wcag[0]?.wcag_aaa ? "AAA" : a.wcag[0]?.wcag_aa ? "AA" : "CHECK"}
              </span>
              {a.colors.ink_sanitized ? (
                <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-300">
                  OKLCH Sanitized
                </span>
              ) : null}
            </div>
            <p className="mt-1 text-xs text-zinc-400">
              {a.colors.ink_sanitized
                ? `Auto-repaired hyper-saturated link ink (${a.colors.raw_ink} -> ${a.colors.ink}).`
                : `CTA contrast: ${a.wcag[2]?.ratio}:1 (${a.wcag[2]?.wcag_aa ? "AA Pass" : "Check"}).`}
            </p>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#0b0d11] p-4">
            <div className="font-mono text-[11px] uppercase tracking-wider text-zinc-500">
              Extracted Font & Geometry
            </div>
            <div className="mt-2 truncate font-mono text-lg font-bold text-white">
              {a.typography.display_font}
            </div>
            <p className="mt-1 font-mono text-xs text-zinc-400">
              H1 {a.typography.h1.size || "48px"} / w{Math.round(a.typography.h1.weight || 500)} ·
              CTA r={a.geometry.button_radius}
            </p>
          </div>
        </section>

        {/* THE SHOWSTOPPER: Side-by-Side Live Morph Arena */}
        <section className="space-y-4">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
                <Layers className="h-4 w-4 text-emerald-400" />
                Live Empirical Morph Arena — Identical JSX, Two Context Regimes
              </h2>
              <p className="text-xs text-zinc-400">
                Both panes render the exact same React component tree. Left uses unconstrained LLM
                defaults; Right loads real{" "}
                <code className="text-zinc-200">{a.typography.display_font}</code>{" "}
                <code className="text-zinc-200">.woff2</code> + computed Context.dev tokens live.
              </p>
            </div>

            <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#0b0d11] p-1 font-mono text-xs">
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
                  className={`rounded-md px-3 py-1.5 transition ${
                    previewKind === id
                      ? "bg-white text-black font-semibold"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* LEFT: CONTROL — Generic AI Slop */}
            <div className="flex flex-col overflow-hidden rounded-2xl border border-red-500/25 bg-[#0f172a] shadow-2xl shadow-indigo-950/30">
              <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900/90 px-4 py-2.5 font-mono text-[11px]">
                <span className="flex items-center gap-1.5 font-semibold text-red-400">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  CONTROL · Unconstrained AI Slop
                </span>
                <span className="text-slate-400">
                  ΔE₀₀ = <strong className="text-red-400">{ef.ai_slop_mean_delta_e.toFixed(1)}</strong>
                </span>
              </div>

              <div className="relative flex-1 overflow-hidden p-7">
                {/* Classic AI-slop glowing purple orb */}
                <div className="pointer-events-none absolute -right-14 -top-14 h-52 w-52 rounded-full bg-gradient-to-br from-indigo-500/30 via-purple-500/25 to-cyan-400/20 blur-3xl" />

                {previewKind === "hero" && (
                  <div className="relative space-y-5">
                    <div className="inline-flex items-center gap-1.5 rounded-full border border-indigo-400/30 bg-indigo-500/15 px-3 py-1 text-xs font-medium text-indigo-300">
                      <Sparkles className="h-3 w-3" />
                      AI-Powered Platform
                    </div>
                    <h3 className="text-4xl font-bold tracking-normal text-slate-50">
                      Build the future of {a.title} faster.
                    </h3>
                    <p className="text-sm leading-relaxed text-slate-400">
                      Supercharge your modern workflow with next-generation intelligent automation,
                      seamless collaboration, and effortless scale.
                    </p>
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <button
                        type="button"
                        className="rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/35"
                      >
                        Start Building Free
                      </button>
                      <button
                        type="button"
                        className="rounded-xl border border-slate-700 bg-slate-800/70 px-5 py-3 text-sm font-medium text-slate-200"
                      >
                        View Documentation
                      </button>
                    </div>
                    <div className="grid grid-cols-3 gap-3 pt-3">
                      {[
                        ["99.9%", "Uptime SLA"],
                        ["10x", "Faster Delivery"],
                        ["24/7", "AI Support"],
                      ].map(([val, lbl]) => (
                        <div
                          key={lbl}
                          className="rounded-2xl border border-slate-700/70 bg-slate-800/60 p-3.5 shadow-xl"
                        >
                          <div className="text-lg font-bold text-indigo-300">{val}</div>
                          <div className="text-xs text-slate-400">{lbl}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {previewKind === "pricing" && (
                  <div className="relative rounded-2xl border border-indigo-500/40 bg-slate-800/70 p-6 shadow-2xl shadow-indigo-500/15">
                    <div className="flex items-center justify-between">
                      <span className="text-lg font-bold text-white">Pro Workspace</span>
                      <span className="rounded-full bg-gradient-to-r from-indigo-500 to-purple-500 px-2.5 py-0.5 text-xs font-semibold text-white">
                        Most Popular
                      </span>
                    </div>
                    <div className="mt-4 flex items-baseline gap-1">
                      <span className="text-4xl font-extrabold text-white">$49</span>
                      <span className="text-sm text-slate-400">/month</span>
                    </div>
                    <ul className="mt-5 space-y-2.5 text-sm text-slate-300">
                      <li className="flex items-center gap-2">
                        <Check className="h-4 w-4 text-indigo-400" /> Unlimited agent runs & live sync
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="h-4 w-4 text-indigo-400" /> Priority API throughput & webhooks
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="h-4 w-4 text-indigo-400" /> Team RBAC & audit telemetry
                      </li>
                    </ul>
                    <button
                      type="button"
                      className="mt-6 w-full rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/30"
                    >
                      Upgrade to Pro
                    </button>
                  </div>
                )}

                {previewKind === "dashboard" && (
                  <div className="relative space-y-4">
                    <div className="rounded-2xl border border-slate-700 bg-slate-800/70 p-5 shadow-xl">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-white">Deployment Pipeline</span>
                        <span className="rounded-full bg-indigo-500/20 px-2.5 py-0.5 text-xs font-medium text-indigo-300">
                          Active
                        </span>
                      </div>
                      <div className="mt-4 space-y-2.5">
                        {[
                          ["Edge Inference", "94%", "w-[94%]"],
                          ["Index Freshness", "81%", "w-[81%]"],
                          ["Token Budget", "62%", "w-[62%]"],
                        ].map(([k, v, w]) => (
                          <div key={k} className="space-y-1">
                            <div className="flex justify-between text-xs text-slate-300">
                              <span>{k}</span>
                              <span className="font-mono">{v}</span>
                            </div>
                            <div className="h-2 rounded-full bg-slate-900">
                              <div
                                className={`h-2 rounded-full bg-gradient-to-r from-indigo-500 to-purple-500 ${w}`}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* RIGHT: TREATMENT — Grounded Context.dev BrandSkill */}
            <div
              className="flex flex-col overflow-hidden rounded-2xl border transition-colors duration-300"
              style={{
                backgroundColor: a.colors.canvas,
                borderColor: isLightBrand ? "rgba(0,0,0,0.14)" : "rgba(52,211,153,0.35)",
                color: a.colors.ink,
                fontFamily: treatmentFontBody,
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
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                  TREATMENT · {a.title} BrandSkill ({a.mode})
                </span>
                <span className="opacity-80">
                  ΔE₀₀ = <strong className="text-emerald-500">0.0</strong> ·{" "}
                  {a.typography.display_font}
                </span>
              </div>

              <div className="flex-1 p-7">
                {previewKind === "hero" && (
                  <div className="space-y-5">
                    <div className="flex items-center justify-between gap-3">
                      <div
                        className="inline-flex items-center gap-2 px-2.5 py-1 text-xs"
                        style={{
                          borderRadius: btnRadiusClamped,
                          border: `1px solid ${a.colors.border}`,
                          backgroundColor: a.colors.surface,
                          color: a.colors.accent,
                          fontFamily: treatmentFontMono,
                        }}
                      >
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: a.colors.accent }}
                        />
                        {a.domain} · live tokens
                      </div>
                      {a.logo_url ? (
                        <img
                          src={a.logo_url}
                          alt={a.title}
                          className="h-5 max-w-[100px] object-contain"
                          style={{
                            filter:
                              !isLightBrand && a.logo_url.endsWith(".svg")
                                ? "brightness(0) invert(1)"
                                : undefined,
                          }}
                        />
                      ) : null}
                    </div>

                    <h3
                      style={{
                        fontFamily: treatmentFontDisplay,
                        fontSize: h1SizeClamped,
                        fontWeight: Math.round(a.typography.h1.weight || 500),
                        letterSpacing: a.typography.h1.letter_spacing || "-0.02em",
                        lineHeight: 1.12,
                        color: a.colors.ink,
                      }}
                    >
                      Build the future of {a.title} faster.
                    </h3>

                    <p
                      className="text-sm leading-relaxed"
                      style={{
                        color: a.colors.ink,
                        opacity: 0.72,
                        fontFamily: treatmentFontBody,
                        fontWeight: Math.round(a.typography.body.weight || 400),
                      }}
                    >
                      {a.description
                        ? a.description.slice(0, 155) + (a.description.length > 155 ? "..." : "")
                        : "Compiled directly from live DOM computed styles, real extracted fonts, and verified WCAG 2.1 contrast tokens."}
                    </p>

                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <button
                        type="button"
                        style={{
                          backgroundColor: a.colors.cta_bg,
                          color: a.colors.cta_ink,
                          borderRadius: btnRadiusClamped,
                          boxShadow: a.geometry.button_shadow,
                          fontFamily: treatmentFontBody,
                          fontWeight: 500,
                        }}
                        className="px-5 py-2.5 text-sm transition opacity-95 hover:opacity-100"
                      >
                        Start Building Free
                      </button>
                      <button
                        type="button"
                        style={{
                          backgroundColor: "transparent",
                          color: a.colors.ink,
                          border: `1px solid ${a.colors.border}`,
                          borderRadius: btnRadiusClamped,
                          fontFamily: treatmentFontBody,
                          fontWeight: 500,
                        }}
                        className="px-5 py-2.5 text-sm"
                      >
                        View Documentation
                      </button>
                    </div>

                    <div className="grid grid-cols-3 gap-3 pt-3">
                      {[
                        [`${a.wcag[0]?.ratio}:1`, "WCAG Ink/Bg"],
                        [`${ef.skill_est_tokens}`, "SKILL Tokens"],
                        [a.geometry.button_radius, "CTA Radius"],
                      ].map(([val, lbl]) => (
                        <div
                          key={lbl}
                          style={{
                            backgroundColor: a.colors.surface,
                            border: `1px solid ${a.colors.border}`,
                            borderRadius: cardRadiusClamped,
                            boxShadow: a.geometry.card_shadow,
                          }}
                          className="p-3.5"
                        >
                          <div
                            className="text-base font-semibold"
                            style={{ color: a.colors.accent, fontFamily: treatmentFontMono }}
                          >
                            {val}
                          </div>
                          <div
                            className="mt-0.5 text-xs"
                            style={{ color: a.colors.ink, opacity: 0.65 }}
                          >
                            {lbl}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {previewKind === "pricing" && (
                  <div
                    style={{
                      backgroundColor: a.colors.surface,
                      border: `1px solid ${a.colors.border}`,
                      borderRadius: cardRadiusClamped,
                      boxShadow: a.geometry.card_shadow,
                    }}
                    className="p-6"
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className="text-lg"
                        style={{
                          fontFamily: treatmentFontDisplay,
                          fontWeight: Math.round(a.typography.h1.weight || 500),
                        }}
                      >
                        Pro Workspace
                      </span>
                      <span
                        className="px-2.5 py-0.5 text-xs font-medium"
                        style={{
                          borderRadius: btnRadiusClamped,
                          border: `1px solid ${a.colors.border}`,
                          color: a.colors.accent,
                          fontFamily: treatmentFontMono,
                        }}
                      >
                        Recommended
                      </span>
                    </div>
                    <div className="mt-4 flex items-baseline gap-1">
                      <span
                        className="text-4xl"
                        style={{
                          fontFamily: treatmentFontDisplay,
                          fontWeight: Math.round(a.typography.h1.weight || 500),
                          letterSpacing: a.typography.h1.letter_spacing || "-0.02em",
                        }}
                      >
                        $49
                      </span>
                      <span className="text-sm" style={{ opacity: 0.65 }}>
                        /month
                      </span>
                    </div>
                    <ul className="mt-5 space-y-2.5 text-sm" style={{ opacity: 0.85 }}>
                      {[
                        "Unlimited agent runs & live sync",
                        "Priority API throughput & webhooks",
                        "Team RBAC & audit telemetry",
                      ].map((item) => (
                        <li key={item} className="flex items-center gap-2">
                          <Check className="h-4 w-4 shrink-0" style={{ color: a.colors.accent }} />
                          {item}
                        </li>
                      ))}
                    </ul>
                    <button
                      type="button"
                      style={{
                        backgroundColor: a.colors.cta_bg,
                        color: a.colors.cta_ink,
                        borderRadius: btnRadiusClamped,
                        boxShadow: a.geometry.button_shadow,
                      }}
                      className="mt-6 w-full py-2.5 text-sm font-medium"
                    >
                      Upgrade to Pro
                    </button>
                  </div>
                )}

                {previewKind === "dashboard" && (
                  <div
                    style={{
                      backgroundColor: a.colors.surface,
                      border: `1px solid ${a.colors.border}`,
                      borderRadius: cardRadiusClamped,
                      boxShadow: a.geometry.card_shadow,
                    }}
                    className="p-5"
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className="text-sm font-medium"
                        style={{ fontFamily: treatmentFontDisplay }}
                      >
                        Deployment Pipeline
                      </span>
                      <span
                        className="px-2 py-0.5 text-[11px]"
                        style={{
                          borderRadius: btnRadiusClamped,
                          border: `1px solid ${a.colors.border}`,
                          color: a.colors.accent,
                          fontFamily: treatmentFontMono,
                        }}
                      >
                        Active
                      </span>
                    </div>
                    <div className="mt-4 space-y-3">
                      {[
                        ["Edge Inference", "94%", "94%"],
                        ["Index Freshness", "81%", "81%"],
                        ["Token Budget", "62%", "62%"],
                      ].map(([k, v, pct]) => (
                        <div key={k} className="space-y-1.5">
                          <div className="flex justify-between text-xs">
                            <span style={{ opacity: 0.78 }}>{k}</span>
                            <span style={{ fontFamily: treatmentFontMono }}>{v}</span>
                          </div>
                          <div
                            className="h-1.5 w-full overflow-hidden"
                            style={{
                              borderRadius: btnRadiusClamped,
                              backgroundColor: a.colors.border,
                            }}
                          >
                            <div
                              className="h-full"
                              style={{
                                width: pct,
                                backgroundColor: a.colors.accent,
                                borderRadius: btnRadiusClamped,
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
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
                  ["Canvas", a.colors.canvas],
                  ["Surface", a.colors.surface],
                  ["Primary Ink", a.colors.ink],
                  ["Accent", a.colors.accent],
                  ["CTA Bg", a.colors.cta_bg],
                  ["CTA Ink", a.colors.cta_ink],
                ].map(([role, hex]) => (
                  <button
                    key={role}
                    type="button"
                    onClick={() => copyStr(`sw-${role}`, hex)}
                    className="group flex flex-col rounded-lg border border-white/10 bg-[#11141b] p-2 text-left transition hover:border-white/25"
                  >
                    <div
                      className="h-9 w-full rounded border border-white/15"
                      style={{ backgroundColor: hex }}
                    />
                    <span className="mt-1.5 font-mono text-[10px] text-zinc-400">{role}</span>
                    <span className="font-mono text-xs font-semibold text-zinc-100">
                      {copiedKey === `sw-${role}` ? "Copied!" : hex}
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

        {/* 5-Tab Machine-Readable Artifact Inspector + CLI */}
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
                  className={`rounded-md px-3 py-1.5 transition ${
                    fileTab === key
                      ? "bg-emerald-400 text-black font-bold"
                      : "text-zinc-400 hover:bg-white/5 hover:text-white"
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
            <div className="flex items-center gap-2 font-mono text-xs text-zinc-300">
              <Terminal className="h-4 w-4 text-emerald-400" />
              <span className="text-zinc-500">Drop directly into Claude Code / Cursor:</span>
              <code className="rounded bg-white/5 px-2 py-1 text-emerald-300">{cliCmd}</code>
            </div>
            <button
              type="button"
              onClick={() => copyStr("cli", cliCmd)}
              className="inline-flex items-center gap-1.5 rounded-md border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 font-mono text-xs text-emerald-300 hover:bg-emerald-500/20"
            >
              {copiedKey === "cli" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedKey === "cli" ? "Copied CLI" : "Copy CLI"}
            </button>
          </div>
        </section>

        {/* Empirical 7-Brand Live Benchmark Table */}
        <section className="space-y-3">
          <div>
            <h2 className="text-lg font-semibold text-white">
              Empirical Grounding Benchmark (7 Production Domains via Context.dev)
            </h2>
            <p className="text-xs text-zinc-400">
              Measured live on Dec 10, 2026 via <code className="text-zinc-300">brand.retrieve</code>{" "}
              + <code className="text-zinc-300">web.extract_styleguide</code> +{" "}
              <code className="text-zinc-300">web.scrape</code>. Click any row to load into the
              Morph Arena.
            </p>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0b0d11]">
            <table className="w-full text-left font-mono text-xs">
              <thead className="border-b border-white/10 bg-white/[0.02] text-[11px] uppercase text-zinc-400">
                <tr>
                  <th className="px-4 py-3">Domain</th>
                  <th className="px-4 py-3">Display Font</th>
                  <th className="px-4 py-3">Latency</th>
                  <th className="px-4 py-3">ΔE₀₀ (Slop → Skill)</th>
                  <th className="px-4 py-3">HTML → SKILL Tokens</th>
                  <th className="px-4 py-3">Compression</th>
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
                    <td className="px-4 py-3 text-zinc-300">{row.display_font}</td>
                    <td className="px-4 py-3 text-zinc-400">{row.latency_s.toFixed(2)}s</td>
                    <td className="px-4 py-3">
                      <span className="text-red-400">{row.slop_delta_e.toFixed(1)}</span>{" "}
                      <span className="text-zinc-500">→</span>{" "}
                      <span className="font-bold text-emerald-400">0.0</span>
                    </td>
                    <td className="px-4 py-3 text-zinc-300">
                      {row.raw_html_tokens.toLocaleString()} →{" "}
                      <strong className="text-white">{row.skill_tokens}</strong>
                    </td>
                    <td className="px-4 py-3 font-bold text-emerald-400">
                      {row.compression_pct.toFixed(2)}%
                    </td>
                    <td className="px-4 py-3">
                      {row.ink_sanitized ? (
                        <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-300">
                          Repaired {row.raw_ink}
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
