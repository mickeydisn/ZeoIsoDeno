/**
 * One whole game, from the wreck to the rocket, with the real rules and nothing given. Run by hand (about 20
 * minutes of the PC); the suite only plays the start (tests/full_game_test.ts).
 *
 *   deno run -A --no-lock apps/game-rules/tools/whole_game.ts [land code]
 *
 * In pieces: with PIECE=900 it stops after 900 s, keeps its actions in GAME_FILE and goes on at the next run
 * (from the save; a replay at each piece took longer than the piece). At the end all the actions of all the
 * pieces are played once again from a new game, so a save that lost something is seen.
 * Fails when an age is not reached, when the rocket does not leave (the end screen) or when the replay gives
 * another game (something was given or edited). Also prints the empty moments of the game.
 */
import { parse, serialize } from "../../../libs/engine/game/save.ts";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import type { Action, Point } from "../../../libs/engine/game/types.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { type AgeRow, playthrough } from "./playthrough.ts";
import { replay, type ReplayMark, worst } from "./robot/proof.ts";
import { realWorld } from "./robot/world.ts";

interface Piece {
  log: Action[];
  save: string;
  pos: Point;
  rows: AgeRow[];
  /** The game is over: only the replay is left, itself in pieces (its state goes through the save). */
  over?: boolean;
  mark?: Omit<ReplayMark, "state"> & { save: string };
}

const t0 = performance.now(), code = Deno.args[0] ?? "";
const { rules } = checkRules(JSON.parse(await readGameText()));
const world = realWorld(rules, undefined, undefined, code);
const limit = Number(Deno.env.get("PIECE") ?? 0);
const file = Deno.env.get("GAME_FILE") ?? `${Deno.env.get("TEMP") ?? "/tmp"}/zeoiso-whole-${code || "base"}.json`;
let kept: Piece | undefined;
if (limit) {
  try {
    kept = JSON.parse(Deno.readTextFileSync(file));
  } catch (e) {
    if (!(e instanceof Deno.errors.NotFound)) throw e;
  }
}
const log: Action[] = kept?.log ?? [];
const stop = () => limit > 0 && performance.now() - t0 > limit * 1000;
const keep = (p: Piece) => Deno.writeTextFileSync(file, JSON.stringify(p));
const run = kept?.over ? { result: "launched", rows: [], player: { s: parse(kept.save).state!, pos: kept.pos } } : playthrough(rules, world, {
  log,
  resume: kept && { s: parse(kept.save).state!, pos: kept.pos },
  stop,
  onRow: (row) => console.log(JSON.stringify(row)),
});
// an age cut by a pause has its full time in the row of the next piece
const rows = [...new Map([...kept?.rows ?? [], ...run.rows].map((r) => [r.age, r])).values()];
if (run.result === "paused") {
  keep({ log, save: serialize(run.player.s), pos: run.player.pos, rows });
  console.log(`paused at ${(run.player.s.time / 60).toFixed(0)} min of game, age ${run.player.s.age}: run again`);
  Deno.exit(3);
}
const problems: string[] = [];
for (let age = 1; age <= 9; age++) if (!rows.some((r) => r.age === age)) problems.push(`age ${age} not reached`);
if (run.result !== "launched" || !run.player.s.ended) problems.push(`no end screen: ${run.result}`);
const done: Piece = { log, save: serialize(run.player.s), pos: run.player.pos, rows, over: true, mark: kept?.mark };
if (limit && !kept?.over) keep(done);
const again = replay(rules, world, log, { from: done.mark && { ...done.mark, state: parse(done.mark.save).state! }, stop });
if (again.next < log.length) {
  const { state, ...mark } = again;
  keep({ ...done, mark: { ...mark, save: serialize(state) } });
  console.log(`replay paused: ${again.next} of ${log.length} actions: run again`);
  Deno.exit(3);
}
if (serialize(again.state) !== serialize(run.player.s)) problems.push("the actions played again give another game");
for (const [name, gaps] of [["without an action", again.idle], ["without a news", again.dull]] as const) {
  console.log(`${name}: ${gaps.filter((g) => g.seconds > 240).length} moments over 4 min; worst: ${worst(gaps).map((g) => `${(g.seconds / 60).toFixed(1)} min (age ${g.age}, at ${(g.from / 60).toFixed(0)} min)`).join(", ")}`);
}
console.log(problems.length ? `FAILED: ${problems.join("; ")}` : `whole game finished in ${(run.player.s.ended!.time / 60).toFixed(0)} min of game, ${log.length} actions replayed`);
if (problems.length) Deno.exit(1);
