/** What the rules make of the trial: `deno run -A --no-lock apps/game-iso2/essai/network/check.ts` */
import { beltState } from "../../../../libs/engine/game/belts.ts";
import { checkRules } from "../../../../libs/engine/game/rules.ts";
import { readGameText } from "../../../../libs/server/rules/gameRules.ts";
import { buildTrial } from "./build.ts";

const { rules } = checkRules(JSON.parse(await readGameText())), { state: s, refused } = buildTrial(rules);
console.log("trains", s.rail?.trains.map((t) => `${t.wagons}w ${t.speed.toFixed(1)}t/s on ${t.tiles.length}`).join(", "));
console.log("goods", s.belts?.map((b) => b.line?.length ?? 0).join("+"), "| graded", Object.keys(s.earth ?? {}).length, "| ramps", Object.keys(s.ramps ?? {}).length, "| bridges", Object.keys(s.bridges).length, "| paths", Object.keys(s.paths).length);
console.log(refused.slice(0, 8).join("\n"));
for (const b of s.belts ?? []) console.log("belt", JSON.stringify((({ from, to, why }) => ({ from: from?.id, to: to?.id, why }))(beltState(s, rules, b))));
