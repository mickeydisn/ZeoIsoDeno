/**
 * The problems of a building's drawing: unknown asset labels, directions out of
 * 0..3, tile types whose every variant weighs 0, missing or duplicate tile names.
 * Issues are warnings: a save is never refused for them. Each has its path
 * (tile, variant, asset), so the app can select what it is about.
 */
import { asList, asObj, drawnParts } from "./usage.ts";
import { itemAsset } from "../../../asset/assetLabel.ts";

export interface TileIssue {
  /** "error": the game cannot draw it as meant; "warning": worth a look. */
  level: "error" | "warning";
  message: string;
  /** The tile type's name ("" when unnamed), its list and index there. */
  tile: string;
  list: "startTileOptions" | "listFaceKey";
  at: number;
  variant?: number;
  asset?: number;
}

type Obj = Record<string, unknown>;

/**
 * The issues of building config `config`. `labels`: every label of the Asset
 * Manager configs (null: don't check the keys).
 */
export function checkTileAssets(config: unknown, labels: ReadonlySet<string> | null): TileIssue[] {
  const cfg = asObj(config);
  const issues: TileIssue[] = [];
  const seen = new Map<string, string>();
  for (const list of ["startTileOptions", "listFaceKey"] as const) {
    asList(cfg[list]).forEach((t, at) => {
      const tile = asObj(t);
      const name = typeof tile.name === "string" ? tile.name : "";
      const where = { tile: name, list, at };
      const push = (level: TileIssue["level"], message: string, more: Partial<TileIssue> = {}) =>
        issues.push({ level, message, ...where, ...more });

      if (!name) push("error", `${list}[${at}]: tile has no name`);
      else if (seen.has(name)) push("error", `${name}: name used twice (${seen.get(name)} and ${list})`);
      else seen.set(name, list);
      const label = name || `${list}[${at}]`;

      if (tile.pick !== undefined && tile.pick !== "cell" && tile.pick !== "building") {
        push("warning", `${label}: pick "${tile.pick}" is not cell or building`);
      }
      const variants = asList(tile.variants);
      if (tile.variants !== undefined && !Array.isArray(tile.variants)) push("error", `${label}: variants is not a list`);
      let total = 0;
      variants.forEach((v, variant) => {
        const vo = asObj(v);
        const vLabel = `${label} / ${typeof vo.name === "string" && vo.name ? vo.name : `variant ${variant + 1}`}`;
        const w = vo.weight === undefined ? 1 : vo.weight;
        if (typeof w !== "number" || !Number.isFinite(w) || w < 0) {
          push("error", `${vLabel}: weight ${JSON.stringify(vo.weight)} is not a number ≥ 0`, { variant });
        } else total += w;
        asList(vo.assets).forEach((a, asset) => {
          const ao = asObj(a);
          const at = { variant, asset };
          if (typeof ao.key !== "string" || !ao.key) {
            push("error", `${vLabel}: asset ${asset + 1} has no key`, at);
            return;
          }
          const key = itemAsset(ao.key);
          if (key !== ao.key) push("warning", `${vLabel}: key "${ao.key}" holds a direction or a # part`, at);
          if (labels && !labels.has(key)) push("warning", `${vLabel}: unknown asset "${key}"`, at);
          const r = ao.keyR ?? 0;
          if (!Number.isInteger(r) || (r as number) < 0 || (r as number) > 3) {
            push("error", `${vLabel}: ${key} keyR ${JSON.stringify(ao.keyR)} is not 0..3`, at);
          }
          if (ao.h !== undefined && (typeof ao.h !== "number" || !Number.isFinite(ao.h))) {
            push("error", `${vLabel}: ${key} h ${JSON.stringify(ao.h)} is not a number`, at);
          }
        });
      });
      if (variants.length && !(total > 0)) push("warning", `${label}: every variant weighs 0 (nothing drawn)`);
    });
  }
  return issues;
}

/** One line per issue, for the pipeline's report. */
export const issueLines = (issues: readonly TileIssue[]): string[] => issues.map((i) => i.message);

/** The same check on what a 2D kit or a building draws itself: its pieces or its own tiles. */
export const checkDrawn = (config: unknown, labels: ReadonlySet<string> | null): TileIssue[] =>
  checkTileAssets({ listFaceKey: drawnParts(config).map(([name, p]) => ({ ...p, name })) }, labels);
