/**
 * Unit tests for the reviewed generator rules.
 *
 *   deno test --allow-read @iso-engine/generator/building/tests/
 */
import { assert, assertEquals } from "@std/assert";
import { LayerGraph } from "../config/layerGraph.ts";
import { createDefaultConfig } from "../config/defaultConfig.ts";
import { normalizeConfig } from "../config/normalize.ts";
import { generateLayout } from "../generate/generator.ts";
import { Solver } from "../generate/solver.ts";
import type { BuildingConfig } from "../types.ts";

/** Config whose only content is its cross-layer links. */
function graphOf(links: [string, string][]): BuildingConfig {
  return {
    ...createDefaultConfig(),
    faceLinks: links,
    faceLinkWeight: {},
    listFaceKey: [],
    layerColor: {},
  };
}

Deno.test("layer graph: inner = on a shortest X->target path, side branches excluded", () => {
  //  X - A - T - B        X - S (side branch, closer to X than T)
  const g = new LayerGraph(
    graphOf([["X", "A"], ["A", "T"], ["T", "B"], ["X", "S"]]),
  );
  assert(g.isInner("X", "T"));
  assert(g.isInner("A", "T"));
  assert(!g.isInner("S", "T"), "S is closer to X but not between X and T");
  assert(g.isOuter("B", "T"));
  assert(!g.isOuter("S", "T"));
});

Deno.test("layer graph: deeper side branch is not outer", () => {
  //  X - A - T      X - C - D - E (E deeper than T, not behind it)
  const g = new LayerGraph(
    graphOf([["X", "A"], ["A", "T"], ["X", "C"], ["C", "D"], ["D", "E"]]),
  );
  assert(!g.isOuter("E", "T"));
  // E is 5 steps from T (through X): 128 / 2^5 = 4, not damped to 128 / 4^5 -> 1.
  assertEquals(g.multipliers("T", "contain")!.E, 4);
});

Deno.test("layer graph: reach damps inner layers 4x per step", () => {
  const g = new LayerGraph(graphOf([["X", "A"], ["A", "T"], ["T", "B"]]));
  const m = g.multipliers("T", "reach")!;
  assertEquals(m.T, 128);
  assertEquals(m.A, 32); // inner: 128 / 4
  assertEquals(m.B, 64); // outer, not damped by reach: 128 / 2
  assertEquals(g.multipliers("T", "focus")!.B, 32);
});

Deno.test("close phase always ends and grows at most `margin` rings", () => {
  for (const seed of [1, 2, 7, 42, 1234]) {
    const cfg = createDefaultConfig();
    cfg.phases = [
      cfg.phases[0],
      cfg.phases[1],
      { kind: "close", maxSteps: 100_000, select: "nearestToNull", margin: 0 },
    ];
    const grown = generateLayout(
      normalizeConfig({
        ...structuredClone(cfg),
        phases: cfg.phases.slice(0, 2),
      }),
      { seed, isBlocked: () => false, start: { x: 0, y: 0 }, startTile: null },
    );
    const closed = generateLayout(normalizeConfig(cfg), {
      seed,
      isBlocked: () => false,
      start: { x: 0, y: 0 },
      startTile: null,
    });
    assert(grown.ok && closed.ok);
    const close = closed.phases[2];
    assert(close.steps < 100_000, `seed ${seed}: close phase ran to its limit`);
    // A repair may drop cells its refill no longer needs, never add any.
    assert(
      closed.totals.cells <= grown.totals.cells,
      `seed ${seed}: margin 0 must not add cells`,
    );
  }
});

Deno.test("nearestToNull closes X with sealing faces instead of spreading", () => {
  const cfg = createDefaultConfig();
  cfg.phases = [cfg.phases[0], cfg.phases[1], {
    kind: "close",
    maxSteps: 5000,
    select: "nearestToNull",
  }];
  for (let seed = 1; seed <= 5; seed++) {
    const r = generateLayout(normalizeConfig(cfg), {
      seed,
      isBlocked: () => false,
      start: { x: 0, y: 0 },
      startTile: null,
    });
    assert(r.ok);
    const close = r.phases[2];
    assert(
      close.kind === "close" && !close.stoppedAtMax,
      `seed ${seed}: close spread to its step limit`,
    );
    // Unresolved cells are contradictions, not cells left open by a stopped close.
    assertEquals(r.totals.unresolved, close.errors, `seed ${seed}`);
  }
});

Deno.test("a rolled-back placement removes the cells it created", () => {
  // Left behind, such cells sit between null edges: nothing needs them and
  // no tile can close them, so they end up unresolved.
  const original = Solver.prototype.place;
  let failed = 0;
  Solver.prototype.place = function (this: Solver, cell, faceId) {
    // deno-lint-ignore no-explicit-any
    const grid = (this as any).grid as { cells: Map<string, unknown> };
    const before = grid.cells.size;
    const changed = original.call(this, cell, faceId);
    if (!changed) {
      failed++;
      assertEquals(
        grid.cells.size,
        before,
        `rollback at ${cell.x},${cell.y} left cells behind`,
      );
    }
    return changed;
  };
  try {
    for (let seed = 1; seed <= 10; seed++) {
      const cfg = createDefaultConfig();
      cfg.phases = cfg.phases.filter((p) => p.kind === "grow");
      generateLayout(normalizeConfig(cfg), {
        seed,
        isBlocked: () => false,
        start: { x: 0, y: 0 },
        startTile: null,
      });
    }
  } finally {
    Solver.prototype.place = original;
  }
  assert(failed > 0, "no placement failed: the test checked nothing");
});

Deno.test("close repairs: fewer unresolved cells, and every placed tile still fits its neighbors", () => {
  const D = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const run = (seed: number, repairs: number) => {
    const cfg = createDefaultConfig();
    cfg.phases = cfg.phases.map((
      p,
    ) => (p.kind === "close" ? { ...p, repairs } : p));
    const c = normalizeConfig(cfg);
    const r = generateLayout(c, {
      seed,
      isBlocked: () => false,
      start: { x: 0, y: 0 },
      startTile: null,
    });
    assert(r.ok);
    return { c, r };
  };
  let with_ = 0, without = 0, repairs = 0;
  for (let seed = 1; seed <= 10; seed++) {
    const { c, r } = run(seed, 50);
    without += run(seed, 0).r.totals.unresolved;
    with_ += r.totals.unresolved;
    repairs += r.phases.reduce((a, p) => a + (p.repairs ?? 0), 0);
    // Faces before cleaning, replaying removals: the replay ends on the result.
    const faces = new Map<string, (string | null)[]>();
    for (const e of r.trace) {
      if (e.kind === "place") faces.set(`${e.x},${e.y}`, e.face);
      if (e.kind === "unplace") {
        e.cells.forEach((p) => faces.delete(`${p.x},${p.y}`));
      }
    }
    for (const cell of r.cells.values()) {
      assertEquals(
        faces.has(`${cell.x},${cell.y}`),
        cell.configured && !cell.blocked,
        `seed ${seed}: ${cell.x},${cell.y}`,
      );
    }
    const linked = new Set(
      c.faceLinks.flatMap(([a, b]) => [`${a}|${b}`, `${b}|${a}`]),
    );
    for (const [key, f] of faces) {
      const [x, y] = key.split(",").map(Number);
      D.forEach(([dx, dy], s) => {
        const g = faces.get(`${x + dx},${y + dy}`);
        if (!g) return;
        const a = f[s], b = g[(s + 2) % 4];
        assert(
          a === null ? b === null : b !== null && linked.has(`${a}|${b}`),
          `seed ${seed}: ${key} side ${s}: ${a} / ${b}`,
        );
      });
    }
  }
  assert(repairs > 0, "no repair ran: the test checked nothing");
  assert(
    with_ < without,
    `repairs should help: ${with_} vs ${without} unresolved`,
  );
});
