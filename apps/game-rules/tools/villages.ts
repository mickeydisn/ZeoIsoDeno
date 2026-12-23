/**
 * The people without work, before and after "Envoyer du monde" (settlers.ts): the robot plays one age from
 * its kept save, alone or also sending every group it can, and prints the length of the age and the jobless.
 *
 *   deno run -A --no-lock apps/game-rules/tools/villages.ts <age> [send]
 */
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { cannotSend, jobless, villagePeople } from "../../../libs/engine/game/settlers.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { playthrough } from "./playthrough.ts";
import { recall } from "./robot/checkpoints.ts";
import type { Player } from "./robot/player.ts";
import { realWorld } from "./robot/world.ts";

const age = Number(Deno.args[0] ?? 5), send = Deno.args[1] === "send";
const { rules } = checkRules(JSON.parse(await readGameText()));
// GIFTS=0: the villages send nothing, to see what the gifts alone change
if (Deno.env.get("GIFTS") === "0") rules.settings.villageSeconds = 36000;
const why = new Map<string, number>();

/** What a player does with the button, once every ten seconds of game. */
let next = 0;
function sendAll(p: Player) {
  if (p.s.time < next) return;
  next = p.s.time + 10;
  for (const v of rules.neighbours ?? []) {
    const no = cannotSend(p.s, rules, v);
    if (no) why.set(no.code, (why.get(no.code) ?? 0) + 1);
    else p.send({ type: "sendPeople", id: v.id });
  }
}

const from = recall(rules, `age${age}`);
const run = playthrough(rules, realWorld(rules), { from, lastAge: age, onStep: send ? sendAll : undefined });
const s = run.player.s, row = run.rows[0];
console.log(JSON.stringify({
  age,
  send,
  minutes: row?.minutes,
  result: run.result,
  people: s.citizens.length,
  jobless: jobless(s).length,
  crew: row?.crew,
  brakes: row?.brakes,
  villages: (rules.neighbours ?? []).map((v) => `${v.id} ${villagePeople(s, v.id)}`),
  refused: send ? Object.fromEntries(why) : undefined,
}));
