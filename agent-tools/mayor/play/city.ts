/**
 * The living city seen by the robot: 30 minutes of play from the start of each age (1 to 6), in a town of the last round (`--town=` for another), with the
 * rank reached, the people of each kind and what the next rank lacks.
 *   deno run -A --no-lock agent-tools/mayor/play/city.ts [ages...] [--town=<round>/<town>]     (MINUTES=120: a longer game)
 */
import { askState } from "../../../libs/engine/game/towns/city.ts";
import { peopleByKind } from "../../../libs/engine/game/towns/cityNeeds.ts";
import { RANKS } from "../../../libs/engine/game/towns/cityRules.ts";
import { LAND, playRules } from "../../../libs/server/play/playRules.ts";
import { playthrough } from "../../../libs/server/play/playthrough.ts";
import { atAge, positional } from "../common.ts";
import { realWorld } from "../../../libs/server/play/world.ts";

const rules = await playRules(), ages = positional().map(Number);
for (const age of ages.length ? ages : [1, 2, 3, 4, 5]) {
  const kept = age > 1 ? atAge(age) : undefined, world = realWorld(rules, undefined, undefined, kept?.land ?? LAND);
  let rank = -1, start: number | null = null, said = 0;
  const run = playthrough(rules, world, {
    minutes: Number(Deno.env.get("MINUTES") ?? 30),
    from: kept?.from,
    onStep: (p) => {
      start ??= p.s.time;
      const now = p.s.city?.rank ?? 0;
      if (now !== rank) console.log(`age ${age} | minute ${((p.s.time - start) / 60).toFixed(0).padStart(2)} | ${RANKS[rank = now].name} (age ${p.s.age}, ${p.s.citizens.length} people)`);
      if (p.s.time - said > 900) {
        said = p.s.time;
        const c = peopleByKind(p.s), n = (id: string) => p.s.placed.filter((q) => q.build === id && q.built).length;
        console.log(`  .. ${((p.s.time - start) / 60).toFixed(0)} min, age ${p.s.age}: ${c.craftsman} craftsmen, ${c.townsman} townsmen, ${p.s.stats.produced.bread ?? 0} bread, ${p.s.stats.produced.glass ?? 0} glass, ${n("timberhouse")} timbered, ${n("townblock")} blocks, ${n("bakery")} bakery, ${n("grainpicker")} wheat pickers, ${n("field")} fields, known ${p.s.unlocks.filter((u) => ["pain", "semailles", "colombages"].includes(u))}, studying ${p.s.research?.unlock}`);
      }
    },
  });
  const s = run.player.s, k = peopleByKind(s), next = RANKS[(s.city?.rank ?? 0) + 1];
  const lack = next?.asks.map((a) => ({ a, ...askState(s, rules, a) })).filter((x) => x.have < x.need).map((x) => `${x.a.text} (${x.have}/${x.need})`);
  console.log(`age ${age} | end: age ${s.age}, ${s.citizens.length} people (${k.villager} villagers, ${k.craftsman} craftsmen, ${k.townsman} townsmen), rank ${RANKS[s.city?.rank ?? 0].name}` +
    (next ? `, for ${next.name}: ${lack!.join(", ") || "all there"}` : ""));
}
