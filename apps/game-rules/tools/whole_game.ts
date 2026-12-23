/**
 * One whole game, from the wreck to the rocket, with the real rules and nothing given. Run by hand (it takes
 * about 20 minutes of the PC); the suite only plays its first ages (tests/full_game_test.ts).
 *
 *   deno run -A --no-lock apps/game-rules/tools/whole_game.ts [land code]
 *
 * Fails when an age is not reached, when the rocket does not leave (the end screen) or when the actions of the
 * robot, played again, do not give the same game (something was given or edited).
 */
import { checkRules } from "../../../libs/engine/game/rules.ts";
import type { Action } from "../../../libs/engine/game/types.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { playthrough } from "./playthrough.ts";
import { sameGame } from "./robot/proof.ts";
import { realWorld } from "./robot/world.ts";

const { rules } = checkRules(JSON.parse(await readGameText()));
const world = realWorld(rules, undefined, undefined, Deno.args[0] ?? "");
const log: Action[] = [];
const run = playthrough(rules, world, { log, onRow: (row) => console.log(JSON.stringify(row)) });
const problems: string[] = [];
for (let age = 1; age <= 9; age++) if (!run.rows.some((r) => r.age === age)) problems.push(`age ${age} not reached`);
if (run.result !== "launched" || !run.player.s.ended) problems.push(`no end screen: ${run.result}`);
if (!sameGame(rules, world, log, run.player.s)) problems.push("the actions played again give another game");
console.log(problems.length ? `FAILED: ${problems.join("; ")}` : `whole game finished in ${(run.player.s.ended!.time / 60).toFixed(0)} min of game`);
if (problems.length) Deno.exit(1);
