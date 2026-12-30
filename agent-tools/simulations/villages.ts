/**
 * The people without work, before and after "Envoyer du monde" (settlers.ts): the robot plays one age from
 * its kept save, sending its groups like in the whole game, or with `alone` keeping everybody at the camp,
 * and prints the length of the age and the jobless.
 *
 *   deno run -A --no-lock agent-tools/simulations/villages.ts <age> [alone]
 */
import { checkRules } from "../../libs/engine/game/rules.ts";
import { destinations, jobless } from "../../libs/engine/game/towns/settlers.ts";
import { readGameText } from "../../libs/server/rules/gameRules.ts";
import { playthrough } from "../../apps/game-rules/tools/playthrough.ts";
import { recall } from "../../apps/game-rules/tools/robot/checkpoints.ts";
import { shopClosed } from "../../libs/engine/game/roads/street.ts";
import { SHOP_BUILDS } from "../../libs/engine/game/mayor/act/idle.ts";
import { realWorld } from "../../apps/game-rules/tools/robot/world.ts";

const age = Number(Deno.args[0] ?? 5), alone = Deno.args[1] === "alone";
const { rules } = checkRules(JSON.parse(await readGameText()));
// FETE=0: no feast asked, to see what the feast alone changes
if (Deno.env.get("FETE") === "0") for (const b of rules.builds) delete b.fete;
const run = playthrough(rules, realWorld(rules), { from: recall(rules, `age${age}`), lastAge: age, alone });
const s = run.player.s, row = run.rows[0];
console.log(JSON.stringify({
  age,
  alone,
  minutes: row?.minutes,
  result: run.result,
  people: s.citizens.length,
  jobless: jobless(s).length,
  crew: row?.crew,
  brakes: row?.brakes,
  fete: s.city?.fete,
  shops: s.placed.filter((p) => SHOP_BUILDS.includes(p.build)).map((p) => `${p.build} ${p.built ? shopClosed(s, p) ?? "open" : "site"}`),
  sent: destinations(s, rules).map((d) => `${d.id} ${d.people}`),
}));
