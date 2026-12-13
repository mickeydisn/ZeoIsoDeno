/**
 * Instant checks of the link graph, run on every edit (no generation).
 * They find what can never work; which link actually causes unresolved
 * cells is found by the link test (generator/linkTest.ts).
 */
import type { BuildingConfig } from "../types.ts";
import { layerOf } from "./labels.ts";
import { tileLayer } from "./model.ts";
import { LayerGraph } from "./layerGraph.ts";
import { EdgeGraph, NULL_EDGE } from "./edgeGraph.ts";

export type IssueLevel = "error" | "warn" | "info";

export interface GraphIssue {
  level: IssueLevel;
  text: string;
  /** Links the issue is about (they get a "disable" button). */
  links?: [string, string][];
}

const LEVELS: Record<IssueLevel, number> = { error: 0, warn: 1, info: 2 };

/** Labels used on tile faces, with the number of tiles using each. */
function tileLabels(cfg: BuildingConfig): Map<string, number> {
  const used = new Map<string, number>();
  for (const t of cfg.listFaceKey) {
    for (const l of new Set(t.face)) if (l) used.set(l, (used.get(l) ?? 0) + 1);
  }
  return used;
}

/** Edges on tiles with no enabled link: that side can never be matched. */
function unlinkedEdges(cfg: BuildingConfig, used: Map<string, number>): GraphIssue[] {
  const linked = new Set(cfg.faceLinks.flat());
  const disabled = new Set((cfg.disabledFaceLinks ?? []).flat());
  return [...used].filter(([l]) => !linked.has(l)).map(([l, n]) => ({
    level: "error",
    text: `Edge ${l} (on ${n} tile${n > 1 ? "s" : ""}) has no enabled link${
      disabled.has(l) ? " (its links are disabled)" : ""
    }: a tile placed with it leaves that side open forever.`,
  }));
}

/** Enabled links with an end on no tile: they never apply. */
function idleLinks(cfg: BuildingConfig, used: Map<string, number>): GraphIssue[] {
  return cfg.faceLinks
    .filter(([a, b]) => !used.has(a) || !used.has(b))
    .map(([a, b]) => ({
      level: "info",
      text: `Link ${a} ↔ ${b} is never used: no tile has ${[a, b].filter((l) => !used.has(l)).join(" or ")}.`,
      links: [[a, b]],
    }));
}

/** Edges from which no chain of links and tiles reaches a null edge: never closed. */
function unclosableEdges(cfg: BuildingConfig, used: Map<string, number>): GraphIssue[] {
  const dist = new EdgeGraph(cfg).distancesFrom([NULL_EDGE]);
  const lost = [...used.keys()].filter((l) => !dist.has(l));
  if (!lost.length) return [];
  return [{
    level: "error",
    text: `No chain of links and tiles leads from ${lost.join(", ")} to an undefined (null) edge: ` +
      `once placed, these edges can never be closed.`,
  }];
}

/** Layers with tiles that no enabled link joins to X: never placed. */
function unreachableLayers(cfg: BuildingConfig, layers: LayerGraph): GraphIssue[] {
  const dist = layers.distances();
  const withTiles = new Set(cfg.listFaceKey.map(tileLayer));
  return [...withTiles]
    .filter((l) => dist[l] === undefined)
    .map((l) => ({ level: "warn", text: `Layer ${l} is not linked to X: its tiles are never placed.` }));
}

/** Grow targets with no tile. */
function badTargets(cfg: BuildingConfig): GraphIssue[] {
  const withTiles = new Set(cfg.listFaceKey.map(tileLayer));
  return cfg.phases.flatMap((p, i) =>
    p.kind === "grow" && p.target && !withTiles.has(p.target)
      ? [{ level: "warn" as const, text: `Phase ${i + 1} targets ${p.target}, which has no tile.` }]
      : []
  );
}

/**
 * Links a ↔ b of walls with no end piece: a link (a ≠ b) inside a layer, used by
 * its tiles in pairs (a straight or corner piece), and no tile with only one
 * of them. Such a wall can only end by closing into a loop or meeting
 * another wall: a link that lets another layer cut it leaves it open.
 */
export function endlessWalls(cfg: BuildingConfig): [string, string][] {
  return cfg.faceLinks.filter(([a, b]) => {
    if (a === b || layerOf(a) !== layerOf(b)) return false;
    const counts = cfg.listFaceKey
      .filter((t) => tileLayer(t) === layerOf(a))
      .map((t) => t.face.filter((l) => l === a || l === b).length)
      .filter((n) => n > 0);
    return counts.length > 0 && !counts.includes(1);
  });
}

function endlessWallNote(cfg: BuildingConfig): GraphIssue[] {
  const walls = endlessWalls(cfg);
  if (!walls.length) return [];
  return [{
    level: "info",
    text: `Walls with no end piece (no tile with a single side edge): ${walls.map(([a, b]) => `${a} ↔ ${b}`).join(", ")}. ` +
      `Each must close into a loop; a link that lets another layer cut one leaves it open. "Test links" finds such links.`,
  }];
}

/** Every issue, errors first. */
export function checkGraph(cfg: BuildingConfig): GraphIssue[] {
  const used = tileLabels(cfg);
  return [
    ...unlinkedEdges(cfg, used),
    ...unclosableEdges(cfg, used),
    ...unreachableLayers(cfg, new LayerGraph(cfg)),
    ...badTargets(cfg),
    ...idleLinks(cfg, used),
    ...endlessWallNote(cfg),
  ].sort((x, y) => LEVELS[x.level] - LEVELS[y.level]);
}
