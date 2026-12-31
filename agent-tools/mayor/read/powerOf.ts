/**
 * The current of a saved town: machines without it, the poles and what they reach, the dark quarters.
 *   deno run -A --no-lock --no-check --config deno.json agent-tools/mayor/read/powerOf.ts <save.json>
 * Prints three lists; distances are measured from the centre of a pole to the nearest tile, as the game does.
 */
import { powerFactor } from "../../../libs/engine/game/machines/power.ts";
import { centerOf } from "../../../libs/engine/game/roads/graph.ts";
import type { Placed } from "../../../libs/engine/game/types.ts";
import { playRules } from "../../../libs/server/play/playRules.ts";
import { positional, readState } from "../common.ts";

const [file] = positional();
if (!file) throw new Error("powerOf.ts <save.json>");
const rules = await playRules(), s = readState(file)!;
const def = (id: string) => rules.builds.find((b) => b.id === id)!;
const label = (q: Placed) => `${q.build} #${q.id}`;
const gap = (at: { x: number; y: number }, q: Placed) => Math.min(...q.cells.map((c) => Math.hypot(at.x - c.x, at.y - c.y)));
/** A lamp (a build that gives light) is not a machine. */
const machine = (build: string) => def(build).power?.grid === "electric" && !!def(build).power!.needs && !def(build).light;

const machines = s.placed.filter((p) => p.built && machine(p.build));
const short = machines.map((p) => ({ p, f: powerFactor(s, rules, p) })).filter((x) => x.f < 1);
console.log(`Machines sans courant ou à court : ${short.length} sur ${machines.length}`);
for (const { p, f } of short) console.log(`  ${label(p)}${p.part ? ` (quartier ${p.part.of})` : ""} : ${Math.round(f * 100)} %${p.conf?.off ? ", éteinte" : ""}`);

const quarters = s.placed.filter((q) => q.grow);
const poles = s.placed.flatMap((p) => def(p.build).pole ? [{ p, at: centerOf(p), radius: def(p.build).pole!.radius }] : []);
console.log(`Poteaux : ${poles.length}`);
for (const { p, at, radius } of poles) {
  const near = [...quarters.filter((q) => gap(at, q) <= radius), ...machines.filter((m) => !m.part && gap(at, m) <= radius)];
  console.log(`  ${label(p)}${p.part ? ` (quartier ${p.part.of})` : ""}${p.built ? "" : " pas construit"}, rayon ${radius} : ${near.map(label).join(", ") || "rien"}`);
}

/** The quarters that have, or may take, a machine on current. */
const uses = (q: Placed) => def(q.build).grows!.kinds.some((k) => k.gives?.work && machine(k.gives.work.build));
const dark = quarters.filter((q) => uses(q) && !poles.some((x) => x.p.built && gap(x.at, q) <= x.radius));
console.log(`Quartiers à courant hors de portée d'un poteau : ${dark.length}`);
for (const q of dark) {
  const [best] = poles.filter((x) => x.p.built).map((x) => ({ ...x, d: gap(x.at, q) })).sort((a, b) => a.d - a.radius - (b.d - b.radius));
  console.log(`  ${label(q)} : ${best ? `${label(best.p)} à ${best.d.toFixed(1)} cases (rayon ${best.radius})` : "aucun poteau"}`);
}
