/**
 * The people without work, before and after "Envoyer du monde" (settlers.ts): the robot plays one age from
 * a town of the last round (`--town=` for another), sending its groups like in the whole game, or with `alone` keeping everybody at the camp,
 * and prints the length of the age and the jobless.
 *
 *   deno run -A --no-lock agent-tools/mayor/play/villages.ts <age> [alone] [--town=<round>/<town>]
 */
import { destinations, jobless } from "../../../libs/engine/game/towns/settlers.ts";
import { playRules } from "../../../libs/server/play/playRules.ts";
import { playthrough } from "../../../libs/server/play/playthrough.ts";
import { atAge, positional } from "../common.ts";
import { shopClosed } from "../../../libs/engine/game/roads/street.ts";
import { SHOP_BUILDS } from "../../../libs/engine/game/mayor/act/idle.ts";
import { realWorld } from "../../../libs/server/play/world.ts";

const [first = "5", how] = positional(), age = Number(first), alone = how === "alone";
const rules = await playRules(), { from, land } = atAge(age);
// FETE=0: no feast asked, to see what the feast alone changes
if (Deno.env.get("FETE") === "0") for (const b of rules.builds) delete b.fete;
const run = playthrough(rules, realWorld(rules, undefined, undefined, land), { from, lastAge: age, alone });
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
