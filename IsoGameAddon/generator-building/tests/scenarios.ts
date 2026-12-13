/**
 * Fixed generator scenarios for the golden tests.
 * Configs use the legacy loop fields on purpose: normalizeConfig must keep
 * converting them, so these scenarios also cover old saved configs.
 */
import { createDefaultConfig } from "../web/config/defaultConfig.ts";

// deno-lint-ignore no-explicit-any
type LegacyEdit = (cfg: any) => void;

export interface Scenario {
  id: string;
  edit: LegacyEdit;
  seed: number;
  blocked: string[];
  start: { x: number; y: number };
  startTile: { index: number; rotation: number | "any" } | null;
}

/** Legacy grow/close settings, applied over the default config. */
const legacyLoops = (
  growLoops: { count: number; layer: string; grow?: boolean; close?: boolean }[],
  endLoopMax: number,
  closeMode?: "dist" | "weight",
): LegacyEdit =>
(c) => {
  c.growLoops = growLoops;
  c.endLoopMax = endLoopMax;
  if (closeMode) c.closeMode = closeMode;
  else delete c.closeMode;
  delete c.phases;
  // Format 1/2: manual edge weights in faceLinkWeight, tile weights ~1.
  c.faceLinkWeight = { ...c.edgeFactor };
  delete c.edgeFactor;
  delete c.version;
  // deno-lint-ignore no-explicit-any
  c.listFaceKey.forEach((t: any) => (t.weight /= 100));
};

const VARIANTS: [string, LegacyEdit][] = [
  ["default", legacyLoops([{ count: 47, layer: "CL" }, { count: 143, layer: "X" }], 0)],
  ["closeDist", legacyLoops([{ count: 47, layer: "CL" }, { count: 143, layer: "X" }], 200, "dist")],
  ["closeWeight", legacyLoops([{ count: 47, layer: "CL" }, { count: 143, layer: "X" }], 200, "weight")],
  ["targetFirst", legacyLoops([
    { count: 60, layer: "FP", grow: true, close: true },
    { count: 80, layer: "CL", grow: true },
  ], 100)],
  ["contain", legacyLoops([{ count: 120, layer: "F", close: true }], 150, "dist")],
  ["noTarget", legacyLoops([{ count: 150, layer: "" }], 120, "weight")],
];

const SEEDS = [1, 2, 7, 42, 1234, 99999];

const SETUPS: Omit<Scenario, "id" | "edit" | "seed">[] = [
  { blocked: [], start: { x: 0, y: 0 }, startTile: null },
  { blocked: ["1,0", "2,2", "-1,-1"], start: { x: 3, y: 1 }, startTile: null },
  { blocked: [], start: { x: 0, y: 0 }, startTile: { index: 12, rotation: "any" } },
  { blocked: ["0,1"], start: { x: 0, y: 0 }, startTile: { index: 6, rotation: 2 } },
];

export const SCENARIOS: Scenario[] = VARIANTS.flatMap(([name, edit]) =>
  SEEDS.flatMap((seed) =>
    SETUPS.map((setup, i) => ({ id: `${name}/seed${seed}/setup${i}`, edit, seed, ...setup }))
  )
);

export function scenarioConfig(s: Scenario) {
  const cfg = structuredClone(createDefaultConfig()) as unknown as Record<string, unknown>;
  s.edit(cfg);
  return cfg;
}
