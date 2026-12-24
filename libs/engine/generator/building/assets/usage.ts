/**
 * The link between the Asset Manager and what draws its labels: the 2D kits (piece by piece) and the buildings'
 * own tiles, both ways.
 *
 * Read by the config graph (`@iso-engine/registry/configGraph.ts`), the pipeline's checks and the Asset Manager
 * ("Used by"). Works on raw config values (as read from the files): never throws on a bad shape.
 */
import { assetLabelsOf, itemAsset } from "../../../asset/assetLabel.ts";

/** The domains that draw labels. */
export type DrawingDomain = "asset-building-kit" | "building-config";

/** One picture of one variant of one piece of a 2D kit, or of one tile a building draws itself. */
export interface AssetUse {
  /** The Asset Manager label (`wallBlock`). */
  label: string;
  domain: DrawingDomain;
  /** The name of the kit or building. */
  name: string;
  /** The kit's piece, or the building's tile. */
  part: string;
  /** Index of the variant. */
  variant: number;
  /** Index of the picture in the variant's stack. */
  index: number;
}

type Obj = Record<string, unknown>;
export const asObj = (v: unknown): Obj => (v && typeof v === "object" ? v as Obj : {});
export const asList = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

/** What a kit or a building draws, by piece or tile name. */
export function drawnParts(config: unknown): [string, Obj][] {
  const c = asObj(config);
  return c.pieces
    ? Object.entries(asObj(c.pieces)).map(([k, p]) => [k, asObj(p)])
    : Object.entries(asObj(c.tiles)).filter(([, t]) => asObj(t).draw).map(([k, t]) => [k, asObj(asObj(t).draw)]);
}

/** Every use of a label in a 2D kit or a building, in file order. */
export function assetUses(domain: DrawingDomain, name: string, config: unknown): AssetUse[] {
  const out: AssetUse[] = [];
  for (const [part, p] of drawnParts(config)) {
    asList(p.variants).forEach((v, variant) => {
      asList(asObj(v).assets).forEach((a, index) => {
        const key = asObj(a).key;
        if (typeof key === "string" && key) out.push({ label: itemAsset(key), domain, name, part, variant, index });
      });
    });
  }
  return out;
}

/** The labels a kit or a building draws itself (each once). */
export const drawnLabels = (config: unknown): Set<string> => new Set(assetUses("asset-building-kit", "", config).map((u) => u.label));

type Entries = Iterable<{ domain: string; name: string; value: unknown }>;

/** For each label, every use of it among `entries` (2D kits and buildings). */
export function assetUsage(entries: Entries): Map<string, AssetUse[]> {
  const out = new Map<string, AssetUse[]>();
  for (const e of entries) {
    for (const use of assetUses(e.domain as DrawingDomain, e.name, e.value)) {
      const list = out.get(use.label);
      if (list) list.push(use);
      else out.set(use.label, [use]);
    }
  }
  return out;
}

/** For each label of Asset Manager config `assetValue`: its uses among `entries` (labels nobody uses: []). */
export function assetConfigUsage(assetValue: unknown, entries: Entries): Record<string, AssetUse[]> {
  const usage = assetUsage(entries);
  return Object.fromEntries(assetLabelsOf(assetValue).map((l) => [l, usage.get(l) ?? []]));
}

/** "house-timber (wall, corner), manor_a (T3)": what draws, and where. */
export function describeUses(uses: readonly AssetUse[]): string {
  const by = new Map<string, Set<string>>();
  for (const u of uses) (by.get(u.name) ?? by.set(u.name, new Set()).get(u.name)!).add(u.part);
  return [...by].map(([b, parts]) => `${b} (${[...parts].join(", ")})`).join(", ");
}

/** The page of a use, in the tool that owns it. */
export const useLink = (u: Pick<AssetUse, "domain" | "name" | "part">): string =>
  `/${u.domain}/#${encodeURIComponent(u.name)}/${encodeURIComponent(u.part)}`;
