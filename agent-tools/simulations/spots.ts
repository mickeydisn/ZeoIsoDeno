/**
 * The place the robot would take for a building, for a trial of another app (its page has the same land): one line of
 * JSON in, { state, build }, one line out, { cells, road, cost } or null. Goes on until its input closes.
 *
 *   deno run -A --no-lock agent-tools/simulations/spots.ts
 */
import { TextLineStream } from "jsr:@std/streams@1/text-line-stream";
import { checkRules } from "../../libs/engine/game/rules.ts";
import { readGameText } from "../../libs/server/rules/gameRules.ts";
import { Player } from "../../apps/game-rules/tools/robot/player.ts";
import { realWorld } from "../../apps/game-rules/tools/robot/world.ts";

const { rules } = checkRules(JSON.parse(await readGameText())), robot = new Player(rules, realWorld(rules));
for await (const line of Deno.stdin.readable.pipeThrough(new TextDecoderStream()).pipeThrough(new TextLineStream())) {
  if (!line) continue;
  const { state, build } = JSON.parse(line), def = robot.def(build);
  robot.s = state;
  // a vein far from the camp is an outpost, as for the robot
  const vein = def.extractor && robot.land.source(def.extractor.item);
  const spot = robot.land.spot(def, robot.land.camp) ?? (vein ? robot.land.spot(def, vein, true) : null);
  console.log(JSON.stringify(spot && { ...spot, cost: robot.cost(def) }));
}
