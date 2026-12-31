/**
 * The colonies after a game that was launched, by the robot: the hold filled at home, the flight, the goals there; then
 * home again and the next planet. The rules of Iso game 2 without its quests (whole_game.ts); its goals after a beacon
 * are played by the mouse trial. Keeps the game as it stands before each flight and at the end of each colony.
 *
 *   deno run -A --no-lock agent-tools/mayor/play/colonyRun.ts <file of whole_game.ts> [planet...]
 */
import { withHandHelp } from "../../../libs/engine/game/work/handHelp.ts";
import { withLandings } from "../../../libs/engine/game/water/landings.ts";
import { livelyRules } from "../../../libs/engine/game/people/lively.ts";
import { shorterGame } from "../../../libs/engine/game/day/pace.ts";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { parse } from "../../../libs/engine/game/saves/save.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { checkpointOf, playthrough } from "../../../libs/server/play/playthrough.ts";
import { Brain } from "../../../libs/engine/game/mayor/brain.ts";
import { colony } from "../../../apps/game-rules/tools/robot/colony.ts";
import { Player } from "../../../libs/server/play/player.ts";
import { realWorld } from "../../../libs/server/play/world.ts";

const [file, ...planets] = Deno.args, rules = withLandings(shorterGame(withHandHelp(livelyRules(checkRules(JSON.parse(await readGameText())).rules))));
const { save, pos } = JSON.parse(Deno.readTextFileSync(file)), home = realWorld(rules);
let { player, brain } = playthrough(rules, home, { resume: { s: parse(save).state!, pos } });
for (const planet of planets.length ? planets : ["lune", "oceane"]) {
  const c = colony(rules, player, brain, (r, map) => realWorld(r, 144, map), 60, planet, (at) => Deno.writeTextFileSync(`${file}.before-${planet}`, JSON.stringify(checkpointOf(at))));
  Deno.writeTextFileSync(`${file}.after-${planet}`, JSON.stringify(checkpointOf(c.player)));
  console.log(JSON.stringify({ planet, result: c.result, home: c.home, goals: c.goals, people: c.people }));
  if (!c.player.s.flag) Deno.exit(1);
  const refused = c.player.send({ type: "travel", planet: "home", cargo: [] }).find((e) => e.type === "refused");
  if (refused) throw new Error(JSON.stringify(refused));
  player = new Player(rules, home), player.s = c.player.s, player.pos = { ...pos }, brain = new Brain(player);
}
