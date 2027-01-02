/**
 * The current of a saved town: quarters fed or not (and why), given and needed of each network, generators and fuel.
 *   deno run -A --no-lock --no-check --config deno.json agent-tools/mayor/read/powerOf.ts <save.json> [<save.json>...]
 * Prints one block a save.
 */
import { currentFactor, currentNets, givesOf, needOf } from "../../../libs/engine/game/current/current.ts";
import { gensOf } from "../../../libs/engine/game/current/network.ts";
import type { Placed } from "../../../libs/engine/game/types.ts";
import { playRules } from "../../../libs/server/play/playRules.ts";
import { positional, readState } from "../common.ts";

const files = positional();
if (!files.length) throw new Error("powerOf.ts <save.json>...");
const rules = await playRules();
const def = (id: string) => rules.builds.find((b) => b.id === id)!;
const label = (q: Placed) => `${q.build} #${q.id}`;

for (const file of files) {
  const s = readState(file)!, at = (id: number) => s.placed.find((p) => p.id === id)!;
  const needing = s.placed.filter((q) => q.built && !q.part && needOf(rules, q));
  const short = needing.filter((q) => currentFactor(s, rules, q) < 1), nets = currentNets(s, rules);
  console.log(`${file} (âge ${s.age}, ${Math.round(s.time / 60)} min) : ${needing.length - short.length} quartiers alimentés sur ${needing.length}, ${Object.keys(s.wires ?? {}).length} cases de ligne${s.unlocks.includes(rules.settings.current!.needs) ? "" : ", courant pas encore recherché"}`);
  for (const q of short) {
    const net = nets.find((n) => n.quarters.includes(q.id)), gens = net ? gensOf(s, rules, net) : [];
    const why = !q.grow?.pylon ? "sans rue (pas de pylône)" : !gens.length ? "sur aucun réseau à génératrice" : !net!.given ? "génératrices sans combustible ou de nuit" : "réseau trop faible";
    console.log(`  non alimenté : ${label(q)}, ${why}`);
  }
  for (const n of nets.filter((n) => n.given || n.needed)) {
    const gens = gensOf(s, rules, n).map(at);
    if (!gens.length) continue;
    const list = gens.map((p) => {
      const fuel = def(p.build).power!.fuel?.item;
      return `${p.build} ${givesOf(s, rules, p)}${fuel ? ` (${fuel} ${p.input.find((x) => x.id === fuel)?.n ?? 0})` : ""}`;
    });
    console.log(`  réseau de ${n.quarters.length} quartiers : donne ${n.given}, demandé ${n.needed} ; ${list.join(", ")}`);
  }
}
