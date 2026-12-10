"use client";

import { useSyncExternalStore } from "react";
import presetsRaw from "@/data/presets.json";
import { normalizeDomain, type CompiledBundle } from "@/lib/compiler";

export type Mode = "auto" | "dark" | "light";

export const PRESETS = presetsRaw as unknown as Record<string, CompiledBundle>;

export const PRESET_ORDER = [
  "anthropic.com",
  "linear.app",
  "supabase.com",
  "raycast.com",
  "vercel.com",
  "stripe.com",
  "context.dev",
].filter((d) => PRESETS[d]);

const INITIAL_DOMAIN = PRESETS["anthropic.com"] ? "anthropic.com" : PRESET_ORDER[0];

export interface BrandState {
  bundle: CompiledBundle;
  customBundles: Record<string, CompiledBundle>;
  customOrder: string[];
  domainInput: string;
  mode: Mode;
  loading: boolean;
  error: string | null;
  status: string;
}

let state: BrandState = {
  bundle: { ...PRESETS[INITIAL_DOMAIN], cache_status: "PRESET" },
  customBundles: {},
  customOrder: [],
  domainInput: INITIAL_DOMAIN,
  mode: "auto",
  loading: false,
  error: null,
  status: `Showing the ${INITIAL_DOMAIN} preset (${PRESETS[INITIAL_DOMAIN]?.audit.mode ?? "light"}).`,
};

const listeners = new Set<() => void>();

function setState(patch: Partial<BrandState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const getSnapshot = () => state;

export function useBrand(): BrandState {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export function setDomainInput(value: string) {
  setState({ domainInput: value });
}

export function setMode(mode: Mode) {
  setState({ mode });
}

export async function compile(targetDomain?: string, targetMode?: Mode, opts: { network?: boolean } = {}) {
  const raw = (targetDomain ?? state.domainInput).trim();
  const mode = targetMode ?? state.mode;
  if (!raw) {
    setState({ error: "Type a domain first, for example anthropic.com.", status: "Type a domain first, for example anthropic.com." });
    return;
  }
  const clean = normalizeDomain(raw);
  setState({ domainInput: clean || raw, mode, error: null });

  const preset = PRESETS[clean];
  if (!opts.network && preset && (mode === "auto" || preset.audit.mode === mode)) {
    setState({
      bundle: { ...preset, cache_status: "PRESET" },
      status: `Loaded the ${clean} preset (${preset.audit.mode}).`,
    });
    return;
  }

  const cachedCustom = state.customBundles[clean];
  if (!opts.network && cachedCustom && (mode === "auto" || cachedCustom.audit.mode === mode)) {
    setState({
      bundle: cachedCustom,
      status: `Loaded compiled ${clean} (${cachedCustom.audit.mode}).`,
    });
    return;
  }

  setState({ loading: true, status: `Compiling ${clean || raw} (${mode})...` });
  try {
    const qs = new URLSearchParams({ domain: clean || raw, mode });
    const res = await fetch(`/api/compile?${qs.toString()}`, { method: "GET" });
    let data: unknown = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }
    if (!res.ok || !data || typeof data !== "object" || !("audit" in data)) {
      const msg =
        data && typeof data === "object" && "error" in data && typeof (data as { error: unknown }).error === "string"
          ? (data as { error: string }).error
          : `Request failed (${res.status}).`;
      throw new Error(msg);
    }
    const bundle = data as CompiledBundle;
    const a = bundle.audit;
    const note = a.mode_enforced_by_site ? ` The site serves ${a.mode} mode only.` : "";
    const isCustom = !PRESET_ORDER.includes(a.domain);
    const nextCustomBundles = isCustom ? { ...state.customBundles, [a.domain]: bundle } : state.customBundles;
    const nextCustomOrder = isCustom
      ? [a.domain, ...state.customOrder.filter((d) => d !== a.domain)]
      : state.customOrder;
    setState({
      bundle,
      customBundles: nextCustomBundles,
      customOrder: nextCustomOrder,
      loading: false,
      status: `Compiled ${a.domain} (${a.mode}) in ${a.extract_latency_sec.toFixed(2)}s.${note}`,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "The compile failed.";
    setState({ loading: false, error: msg, status: `Error: ${msg}` });
  }
}

export function reportError(msg: string) {
  setState({ error: msg, status: `Error: ${msg}` });
}
