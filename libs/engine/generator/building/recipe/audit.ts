/**
 * Audit of a compiled recipe: generates it on a flat, empty map for many seeds at each size,
 * then reads every pair of neighbour cells back:
 * - link errors: two touching labels with no link (the generator should never do it);
 * - rule violations: two touching sockets a rule of the recipe forbids (must be 0: proves the
 *   compiler);
 * - label mismatches: a placed tile whose label is not the one of its socket (compiler bug);
 * and counts per size: failed seeds, unresolved cells, repairs, layer presence, cells, time.
 * Pure (no Deno): runs in tests, the CLI and a worker.
 */
import type { BuildingConfig, BuildingSize } from "../types.ts";
import { generateWithRetries, withSteps } from "../place.ts";
import { buildingSizes } from "../assets/model.ts";
import { compileRecipe, type CompileReport, socketKey } from "./compile.ts";
import { RULES } from "./rules.ts";
import type { Recipe, Socket, TileKind } from "./types.ts";

/** A main layer present in fewer buildings than this share fails the audit. */
export const PRESENCE_MIN = 0.9;
/** Share of seeds allowed to leave unresolved cells (hand-made tunnel_hub_a: 2/40 at large). */
export const UNRESOLVED_MAX = 0.02;

export interface Violation {
  size: string;
  seed: number;
  at: [number, number];
  /** "rule <id>", "link", "label". */
  what: string;
  sides: [string, string];
}

export interface SizeAudit {
  name: string;
  grow: number;
  seeds: number;
  failed: number;
  /** Unresolved cells, all seeds together, and the seeds that have some. */
  unresolved: number;
  unresolvedSeeds: number;
  repairs: number;
  /** Per layer: the share of built seeds that have at least one cell of it. */
  presence: Record<string, number>;
  /** Per pair of layers (`A+B`, sorted): among the built seeds that have both, the share where they touch. */
  contacts: Record<string, number>;
  /** Per touchAny entry (`CL+H|H2`): among the buildings that have both sides, the share where they touch. */
  touchAny: Record<string, number>;
  /** Per house layer: the median number of separate pieces (houses) in a building. */
  pieces: Record<string, number>;
  cells: { min: number; median: number; max: number };
  msPerSeed: number;
}

export interface AuditReport {
  id: string;
  sizes: SizeAudit[];
  violations: number;
  linkErrors: number;
  mismatches: number;
  /** The first violations found (any kind), to show. */
  examples: Violation[];
  /** One line per problem; empty = passes. */
  problems: string[];
  pass: boolean;
}

export interface AuditOptions {
  seeds?: number;
  /** Layers that must be present in PRESENCE_MIN of the buildings (default: the first grow target). */
  required?: string[];
  /** Pairs of layers that must touch in at least `touchMin` of the buildings (a wing, a tunnel dock). */
  touch?: [string, string][];
  /** Like touch, with any of several layers: [CL, [H, H2]] = a tunnel touches one of the houses. */
  touchAny?: [string, string[]][];
  /** Default 0.5. */
  touchMin?: number;
  /** Share of seeds that may leave unresolved cells (default UNRESOLVED_MAX). */
  unresolvedMax?: number;
  /** Sizes to run (default: the config's). */
  sizes?: BuildingSize[];
  now?: () => number;
}

/** Compiles then audits a recipe. */
export function auditRecipe(recipe: Recipe, opts: AuditOptions = {}): AuditReport {
  const { config, report } = compileRecipe(recipe);
  return auditLayout(config, report, opts);
}

/** Audits a compiled layout (`report` from compileRecipe). */
export function auditLayout(cfg: BuildingConfig, report: CompileReport, opts: AuditOptions = {}): AuditReport {
  const seeds = opts.seeds ?? 20;
  const now = opts.now ?? (() => performance.now());
  const kinds = new Map<string, TileKind>(report.tiles.map((t) => [t.name, t]));
  const layerOfTile = new Map(report.tiles.map((t) => [t.name, t.layer]));
  const rules = report.rules.map((id) => [id, RULES[id].forbid] as const);
  const labelOf = new Map<string, string>();
  report.groups.forEach((g) => g.sockets.forEach((s) => labelOf.set(socketKey(s), g.label)));
  const linked = new Set(cfg.faceLinks.flatMap(([a, b]) => [`${a}|${b}`, `${b}|${a}`]));
  const firstTarget = cfg.phases.find((p) => p.kind === "grow" && p.target && p.count > 0);
  const required = opts.required ?? (firstTarget?.kind === "grow" ? [firstTarget.target] : []);
  const layers = report.layers.map((l) => l.id);

  let violations = 0, linkErrors = 0, mismatches = 0;
  const examples: Violation[] = [];
  const note = (v: Violation) => examples.length < 10 && examples.push(v);
  const sizes: SizeAudit[] = [];

  for (const size of opts.sizes ?? buildingSizes(cfg)) {
    const stepped = withSteps(cfg, size.grow);
    let failed = 0, unresolved = 0, unresolvedSeeds = 0, repairs = 0;
    const present = Object.fromEntries(layers.map((l) => [l, 0]));
    const contacts: Record<string, number> = {};
    /** Per pair: seeds that have both layers. */
    const together: Record<string, number> = {};
    const houseLayers = report.layers.filter((l) => l.kind === "house").map((l) => l.id);
    const anyKey = ([a, bs]: [string, string[]]) => `${a}+${bs.join("|")}`;
    const anyHit: Record<string, number> = {}, anyBoth: Record<string, number> = {};
    const pieceCounts: Record<string, number[]> = Object.fromEntries(houseLayers.map((l) => [l, []]));
    const counts: number[] = [];
    const t0 = now();
    for (let seed = 1; seed <= seeds; seed++) {
      // As the game places it (retries on unresolved cells); seeds spaced so retries do not overlap.
      const { result: r } = generateWithRetries(stepped, { isBlocked: () => false, start: { x: 0, y: 0 }, startTile: null }, seed * 101);
      if (!r.ok) {
        failed++;
        continue;
      }
      unresolved += r.totals.unresolved;
      if (r.totals.unresolved) unresolvedSeeds++;
      repairs += r.phases.reduce((a, p) => a + (p.repairs ?? 0), 0);

      // Each placed cell: its face, and its sockets (when it is a tile of the recipe, not cleaned).
      type Placed = { face: (string | null)[]; sockets: (Socket | null)[] | null };
      const placed = new Map<string, Placed>();
      const seen = new Set<string>();
      for (const [key, c] of r.cells) {
        if (!c.configured || !c.face) continue;
        const kind = !c.cleaned && c.conf?.t?.name ? kinds.get(c.conf.t.name) : undefined;
        const sockets = kind ? [0, 1, 2, 3].map((i) => kind.sides[(i - c.conf!.r + 4) % 4]) : null;
        placed.set(key, { face: c.face, sockets });
        if (kind) seen.add(layerOfTile.get(kind.name)!);
        sockets?.forEach((s, i) => {
          if ((s ? labelOf.get(socketKey(s)) : null) !== c.face![i]) {
            mismatches++;
            note({ size: size.name, seed, at: [c.x, c.y], what: "label", sides: [String(c.face![i]), s ? socketKey(s) : "null"] });
          }
        });
      }
      counts.push(placed.size);
      for (const l of houseLayers) {
        const cellsOf = new Set([...placed].filter(([, p]) => p.sockets?.some((s) => s?.layer === l)).map(([k]) => k));
        pieceCounts[l].push(countPieces(cellsOf));
      }
      seen.forEach((l) => present[l]++);

      // Pairs: east (side 1 / 3) and south (side 2 / 0) neighbours.
      const touching = new Set<string>();
      for (const [key, a] of placed) {
        const [x, y] = key.split(",").map(Number);
        for (const [dx, dy, sa, sb] of [[1, 0, 1, 3], [0, 1, 2, 0]] as const) {
          const b = placed.get(`${x + dx},${y + dy}`);
          if (!b) continue;
          const la = a.face[sa], lb = b.face[sb];
          if (la !== null && lb !== null && !linked.has(`${la}|${lb}`)) {
            linkErrors++;
            note({ size: size.name, seed, at: [x, y], what: "link", sides: [la, lb] });
          }
          const ka = a.sockets?.[sa], kb = b.sockets?.[sb];
          if (!ka || !kb) continue;
          if (ka.layer !== kb.layer) touching.add([ka.layer, kb.layer].sort().join("+"));
          for (const [id, forbid] of rules) {
            if (forbid(ka, kb) || forbid(kb, ka)) {
              violations++;
              note({ size: size.name, seed, at: [x, y], what: `rule ${id}`, sides: [socketKey(ka), socketKey(kb)] });
            }
          }
        }
      }
      touching.forEach((k) => (contacts[k] = (contacts[k] ?? 0) + 1));
      for (const t of opts.touchAny ?? []) {
        const [a, bs] = t;
        if (!seen.has(a) || !bs.some((b) => seen.has(b))) continue;
        anyBoth[anyKey(t)] = (anyBoth[anyKey(t)] ?? 0) + 1;
        if (bs.some((b) => touching.has([a, b].sort().join("+")))) anyHit[anyKey(t)] = (anyHit[anyKey(t)] ?? 0) + 1;
      }
      const have = [...seen].sort();
      have.forEach((a, i) => have.slice(i + 1).forEach((b) => (together[`${a}+${b}`] = (together[`${a}+${b}`] ?? 0) + 1)));
    }
    const built = seeds - failed;
    counts.sort((a, b) => a - b);
    sizes.push({
      name: size.name,
      grow: size.grow,
      seeds,
      failed,
      unresolved,
      unresolvedSeeds,
      repairs,
      presence: Object.fromEntries(layers.map((l) => [l, built ? present[l] / built : 0])),
      touchAny: Object.fromEntries((opts.touchAny ?? []).map((t) => [anyKey(t), anyBoth[anyKey(t)] ? (anyHit[anyKey(t)] ?? 0) / anyBoth[anyKey(t)] : 0])),
      pieces: Object.fromEntries(houseLayers.map((l) => [l, median(pieceCounts[l])])),
      contacts: Object.fromEntries(Object.entries(contacts).map(([k, n]) => [k, together[k] ? n / together[k] : 0])),
      cells: { min: counts[0] ?? 0, median: counts[counts.length >> 1] ?? 0, max: counts.at(-1) ?? 0 },
      msPerSeed: Math.round((now() - t0) / seeds),
    });
  }

  const problems: string[] = [];
  if (report.dead.length) problems.push(`sides that never close: ${report.dead.map(socketKey).join(", ")}`);
  if (violations) problems.push(`${violations} rule violations`);
  if (linkErrors) problems.push(`${linkErrors} unlinked neighbours`);
  if (mismatches) problems.push(`${mismatches} tiles placed with a label not of their socket`);
  // Unresolved: all sizes together (a few seeds per size would make 2 % mean 0).
  const allSeeds = sizes.reduce((n, s) => n + s.seeds, 0);
  const stuckSeeds = sizes.reduce((n, s) => n + s.unresolvedSeeds, 0);
  if (stuckSeeds > allSeeds * (opts.unresolvedMax ?? UNRESOLVED_MAX)) {
    problems.push(`${stuckSeeds}/${allSeeds} seeds leave cells unresolved (${sizes.map((s) => `${s.name} ${s.unresolvedSeeds}`).join(", ")})`);
  }
  for (const s of sizes) {
    if (s.failed) problems.push(`${s.name}: ${s.failed}/${s.seeds} seeds fail`);
    for (const [a, b] of opts.touch ?? []) {
      const k = [a, b].sort().join("+");
      const share = s.contacts[k] ?? 0;
      if (share < (opts.touchMin ?? 0.5)) problems.push(`${s.name}: ${a} touches ${b} in only ${Math.round(share * 100)}% of the buildings`);
    }
    for (const [k, share] of Object.entries(s.touchAny)) {
      if (share < (opts.touchMin ?? 0.5)) problems.push(`${s.name}: ${k.replace("+", " touches ")} in only ${Math.round(share * 100)}% of the buildings`);
    }
    for (const l of required) {
      if ((s.presence[l] ?? 0) < PRESENCE_MIN) {
        problems.push(`${s.name}: ${l} in only ${Math.round((s.presence[l] ?? 0) * 100)}% of the buildings`);
      }
    }
  }
  return { id: cfg.id, sizes, violations, linkErrors, mismatches, examples, problems, pass: !problems.length };
}

const median = (list: number[]) => [...list].sort((a, b) => a - b)[list.length >> 1] ?? 0;

/** Separate 4-connected pieces among cell keys `x,y`. */
function countPieces(cells: Set<string>): number {
  const left = new Set(cells);
  let n = 0;
  for (const start of cells) {
    if (!left.has(start)) continue;
    n++;
    const stack = [start];
    left.delete(start);
    while (stack.length) {
      const [x, y] = stack.pop()!.split(",").map(Number);
      for (const k of [`${x + 1},${y}`, `${x - 1},${y}`, `${x},${y + 1}`, `${x},${y - 1}`]) {
        if (left.delete(k)) stack.push(k);
      }
    }
  }
  return n;
}

/** The report as a few lines of text (CLI, test failures). */
export function auditText(a: AuditReport): string {
  const pct = (v: number) => `${Math.round(v * 100)}%`;
  const lines = [`${a.id}: ${a.pass ? "PASS" : "FAIL"}  violations ${a.violations}, link errors ${a.linkErrors}, mismatches ${a.mismatches}`];
  for (const s of a.sizes) {
    const layers = Object.entries(s.presence).map(([l, v]) => `${l} ${pct(v)}`).join(" ");
    const touch = Object.entries(s.contacts).map(([k, v]) => `${k} ${pct(v)}`).join(" ");
    lines.push(
      `  ${s.name} (${s.grow}): failed ${s.failed}/${s.seeds}, unresolved ${s.unresolved} in ${s.unresolvedSeeds} seeds, repairs ${s.repairs}, cells ${s.cells.min}/${s.cells.median}/${s.cells.max}, ${s.msPerSeed} ms/seed | ${layers} | touch ${touch} | pieces ${Object.entries(s.pieces).map(([l, n]) => `${l} ${n}`).join(" ")}`,
    );
  }
  a.problems.forEach((p) => lines.push(`  ! ${p}`));
  a.examples.slice(0, 3).forEach((v) => lines.push(`  e.g. ${v.what} seed ${v.seed} ${v.size} at ${v.at}: ${v.sides.join(" / ")}`));
  return lines.join("\n");
}
