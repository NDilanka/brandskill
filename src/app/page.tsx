import BrandArena, { type BenchmarkRow } from "@/components/BrandArena";
import presetsRaw from "@/data/presets.json";
import benchmarkRaw from "@/data/benchmark.json";
import type { CompiledBundle } from "@/lib/compiler";

export default function HomePage() {
  const presets = presetsRaw as unknown as Record<string, CompiledBundle>;
  const benchmark = benchmarkRaw as unknown as BenchmarkRow[];

  return <BrandArena presets={presets} benchmark={benchmark} />;
}
