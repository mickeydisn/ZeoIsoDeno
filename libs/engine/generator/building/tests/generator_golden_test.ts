/**
 * Golden tests: fixed configs + seeds -> stats and a hash of every cell.
 *
 *   deno test --allow-read --allow-write @iso-engine/generator/building/tests/
 *
 * After an intended behavior change, rewrite the snapshot with:
 *
 *   UPDATE_GOLDEN=1 deno test --allow-read --allow-write --allow-env @iso-engine/generator/building/tests/
 */
import { assertEquals } from "@std/assert";
import { normalizeConfig } from "../config/normalize.ts";
import type { BuildingConfig } from "../types.ts";
import { generateLayout } from "../generate/generator.ts";
import { faceKey } from "../generate/faces.ts";
import { scenarioConfig, SCENARIOS } from "./scenarios.ts";

const GOLDEN = new URL("./golden/generator.json", import.meta.url);

interface Snapshot {
  stats: string;
  cells: string;
}

async function sha(text: string): Promise<string> {
  const buf = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text),
  );
  return [...new Uint8Array(buf)].slice(0, 12).map((b) =>
    b.toString(16).padStart(2, "0")
  ).join("");
}

/** Order-independent description of the result. */
async function snapshot(
  cfg: BuildingConfig,
  s: (typeof SCENARIOS)[number],
): Promise<Snapshot> {
  const blocked = new Set(s.blocked);
  const r = generateLayout(cfg, {
    seed: s.seed,
    isBlocked: (x, y) => blocked.has(`${x},${y}`),
    start: s.start,
    startTile: s.startTile,
  });
  if (!r.ok) return { stats: r.error, cells: "" };
  // deno-lint-ignore no-explicit-any
  const t = (r as any).totals ?? (r as any).stats;
  const stats =
    `grow ${t.grown}/${t.growSteps} close ${t.closed}/${t.closeSteps} unresolved ${t.unresolved} errors ${t.errors} cells ${t.cells}`;
  // deno-lint-ignore no-explicit-any
  const sig = [...(r.cells as Map<string, any>).entries()]
    .map(([k, c]) => {
      const face = c.face !== undefined ? c.face : c.possible[0];
      const options = c.options ?? c.possible.length;
      return `${k}|${c.type}|${c.configured}|${
        c.configured && face ? faceKey(face) : "-"
      }|${options}`;
    })
    .sort()
    .join(";");
  return { stats, cells: await sha(sig) };
}

const update = (() => {
  try {
    return Deno.env.get("UPDATE_GOLDEN") === "1";
  } catch {
    return false;
  }
})();

Deno.test("generator golden snapshots", async () => {
  const actual: Record<string, Snapshot> = {};
  for (const s of SCENARIOS) {
    actual[s.id] = await snapshot(
      normalizeConfig(scenarioConfig(s) as unknown as BuildingConfig),
      s,
    );
  }

  if (update) {
    await Deno.mkdir(new URL("./golden/", import.meta.url), {
      recursive: true,
    });
    await Deno.writeTextFile(GOLDEN, JSON.stringify(actual, null, 1) + "\n");
    console.log(`golden updated: ${Object.keys(actual).length} scenarios`);
    return;
  }

  const expected: Record<string, Snapshot> = JSON.parse(
    await Deno.readTextFile(GOLDEN),
  );
  const diffs = Object.keys(expected).filter(
    (id) => JSON.stringify(expected[id]) !== JSON.stringify(actual[id]),
  );
  for (const id of diffs.slice(0, 20)) {
    console.log(
      `DIFF ${id}\n  expected ${expected[id].stats}\n  actual   ${
        actual[id]?.stats
      }`,
    );
  }
  assertEquals(
    diffs.length,
    0,
    `${diffs.length}/${Object.keys(expected).length} scenarios differ`,
  );
});
