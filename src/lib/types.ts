import type { WcagGrade } from "@/lib/compiler";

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
