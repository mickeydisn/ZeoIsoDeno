/**
 * The living city seen by the robot: 30 minutes of play from the start of each age (1 to 6), with the
 * rank reached, the people of each kind and what the next rank lacks.
 *   deno run -A --no-lock apps/game-rules/tools/city.ts [ages...]
 */
import { askState } from "../../../libs/engine/game/city.ts";
import { peopleByKind } from "../../../libs/engine/game/cityNeeds.ts";
import { RANKS } from "../../../libs/engine/game/cityRules.ts";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { playthrough } from "./playthrough.ts";
import { recall } from "./robot/checkpoints.ts";
import { realWorld } from "./robot/world.ts";

const { rules } = checkRules(JSON.parse(await readGameText()));
const world = realWorld(rules);
for (const age of Deno.args.length ? Deno.args.map(Number) : [1, 2, 3, 4, 5, 6]) {
  let rank = -1, start: number | null = null;
  const run = playthrough(rules, world, {
    minutes: 30,
    from: age > 1 ? recall(rules, `age${age}`) : undefined,
    onStep: (p) => {
      start ??= p.s.time;
      const now = p.s.city?.rank ?? 0;
      if (now !== rank) console.log(`age ${age} | minute ${((p.s.time - start) / 60).toFixed(0).padStart(2)} | ${RANKS[rank = now].name}`);
    },
  });
  const s = run.player.s, k = peopleByKind(s), next = RANKS[(s.city?.rank ?? 0) + 1];
  const lack = next?.asks.map((a) => ({ a, ...askState(s, rules, a) })).filter((x) => x.have < x.need).map((x) => `${x.a.text} (${x.have}/${x.need})`);
  console.log(`age ${age} | end: age ${s.age}, ${s.citizens.length} people (${k.villager} villagers, ${k.craftsman} craftsmen, ${k.townsman} townsmen), rank ${RANKS[s.city?.rank ?? 0].name}` +
    (next ? `, for ${next.name}: ${lack!.join(", ") || "all there"}` : ""));
}
