/**
 * What the mayor thinks of the outposts in a saved town: for each thing that lacks, the exchanges that bring it, against the
 * city's own work (know/trades.ts). Plays a few minutes on a copy.
 *   deno run -A --no-check agent-tools/mayor/read/villageWeights.ts <land> <save.json> [--minutes=2]
 */
import { playthrough } from "../../../libs/server/play/playthrough.ts";
import { playRules } from "../../../libs/server/play/playRules.ts";
import { realWorld } from "../../../libs/server/play/world.ts";
import { canOpen } from "../../../libs/engine/game/trade/outposts.ts";
import { flag, positional } from "../common.ts";

const [land, file] = positional(), rules = await playRules(), world = realWorld(rules, undefined, undefined, land);
let end = Infinity, over = false;
const { brain } = playthrough(rules, world, {
  from: JSON.parse(Deno.readTextFileSync(file)), lastAge: 9, stop: () => over,
  onStep(p) {
    if (end === Infinity) end = p.s.time + 60 * Number(flag("minutes") ?? 2);
    over = p.s.time >= end;
  },
});
const k = brain.know, { p, trades } = k, one = (n: number) => Math.round(n * 100) / 100;
console.log(`âge ${p.s.age}, ${Math.round(p.s.time / 60)} min`);
for (const v of trades.villages()) {
  const no = v.def.age > p.s.age ? "âge" : p.s.tradeRoads?.[v.def.id] ? "ouverte" : canOpen(p.s, p.rules, v.def.id, p.world.view)?.code ?? "payable";
  console.log(`${v.def.id} âge ${v.def.age}, ${Math.round(v.d)} cases, ${no}`);
  if (v.def.age > p.s.age) continue;
  for (const x of v.def.exchanges) {
    const o = trades.offer(v.def, x);
    console.log(`   ${o.pays} ${o.want} > ${o.load} ${o.give} (taille ${o.size}) : ${one(o.work)} min par pièce, en ville ${one(trades.work(o.give))} ; débit ${one(o.flow)}/min ; manque ${Math.round(trades.lack(o.give))} ; à donner ${one(trades.spare(o.want))}/min ; trajet ${one(o.minutes)} min${o.crowded ? " (marchands)" : ""}`);
  }
}
