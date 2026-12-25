/** The free yards: what grows twice as big, and no cell left empty between the workshops and the ways. */
import { assert, assertEquals } from "@std/assert";
import type { GrowAnswer, GrowAsk } from "../../../game/growTypes.ts";
import { tileLayer } from "../config/model.ts";
import { grow } from "../grow/grow.ts";
import { BUILDINGS } from "./buildings.ts";

type Ok = GrowAnswer & { ok: true };
const unit = (target: string, steps: number) => ({ target, bias: "radial" as const, targetFirst: true, steps });
const layers = (id: string) => new Map([...BUILDINGS[id].startTileOptions, ...BUILDINGS[id].listFaceKey].map((t) => [t.name!, tileLayer(t)]));

/** A building grown order after order, at the reach of the rules. */
function grown(config: string, seed: number, units: GrowAsk["units"], each: (a: Ok, i: number) => void = () => {}): Ok {
  let a!: Ok;
  const done = (n: number) => n ? [{ kind: "x", n }] : [];
  [null, ...units].forEach((u, n) => {
    const from = a && { from: { names: a.names, grown: a.grown, closed: a.closed, done: done(n - 1) } };
    const next = grow(BUILDINGS[config], { config, seed, units: u ? [u] : [], blocked: [], reach: 16, footprint: ["0,0"], ...from });
    assert(next.ok, `${config} ${seed}: unit ${n}`);
    a = next;
    if (u) each(a, n - 1);
  });
  return a;
}

/** The empty cells no way out reaches, and those with three sides taken. */
function holes(config: string, a: Ok): string[] {
  const layer = layers(config);
  const taken = new Set([...a.grown, ...a.closed].filter((c) => !["X", "0"].includes(layer.get(a.names[c[2]])!) && a.names[c[2]] !== "Prop").map((c) => `${c[0]},${c[1]}`)).add("0,0");
  const around = (k: string) => {
    const [x, y] = k.split(",").map(Number);
    return [`${x + 1},${y}`, `${x - 1},${y}`, `${x},${y + 1}`, `${x},${y - 1}`];
  };
  const inside = (k: string) => k.split(",").every((v) => Math.abs(Number(v)) <= 18);
  const out = new Set(["-18,-18"]);
  for (const c of out) for (const n of around(c)) if (inside(n) && !taken.has(n)) out.add(n);
  const bad: string[] = [];
  for (let x = -16; x <= 16; x++) {
    for (let y = -16; y <= 16; y++) {
      const k = `${x},${y}`;
      if (!taken.has(k) && (!out.has(k) || around(k).filter((n) => taken.has(n)).length >= 3)) bad.push(k);
    }
  }
  return bad;
}

Deno.test("the farm: plantations grow twice as big, and 32 orders find room", () => {
  const twice = ["field", "goat", "sheep", "henhouse", "grove", "garden", "reaper"], once = ["kitchen", "stable"];
  const all = [...twice, ...once];
  for (let seed = 1; seed <= 4; seed++) {
    const units = Array.from({ length: 32 }, (_, i) => {
      const kind = i % 4 === 3 ? "FP" : all[(seed + i - Math.floor(i / 4)) % all.length];
      return unit(kind, kind === "FP" || twice.includes(kind) ? 2 : 1);
    });
    const count = new Map<string, number[]>();
    grown("grow_farm2", seed, units, (a, i) => count.set(units[i].target, [...count.get(units[i].target) ?? [], a.steps.length]));
    for (const k of ["garden", "reaper"]) assertEquals(new Set(count.get(k)), new Set([2]), `${seed} ${k}`);
    for (const k of ["field", "goat", "sheep", "henhouse", "grove"]) {
      assertEquals(count.get(k)![0], 8, `${seed} ${k}`);
      assert(count.get(k)!.every((n) => n === 4 || n === 8), `${seed} ${k}: ${count.get(k)}`);
    }
    assertEquals(count.get("kitchen")![0], 4);
  }
});

Deno.test("free yards: nothing is left empty inside", () => {
  const parts: Record<string, string[]> = { grow_farm2: ["field", "kitchen", "garden", "goat", "grove"], grow_craft2: ["carpenter", "loom", "kiln", "tarpit"], grow_craft3: ["smelter", "forge", "framer", "bakery"] };
  for (const [id, kinds] of Object.entries(parts)) {
    for (let seed = 1; seed <= 4; seed++) {
      const units = Array.from({ length: 12 }, (_, i) => i % 4 === 3 ? unit("FP", 2) : unit(kinds[(seed + i) % kinds.length], 1));
      grown(id, seed, units, (a, i) => assertEquals(holes(id, a), [], `${id} ${seed} after ${i}`));
    }
  }
});
