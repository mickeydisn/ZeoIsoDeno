/**
 * One whole game, from the wreck to the rocket, with the real rules and nothing given. Run by hand (about 20
 * minutes of the PC); the suite only plays the start (tests/full_game_test.ts).
 *
 *   deno run -A --no-lock agent-tools/simulations/whole_game.ts [land code] [iso] [last age]
 *
 * `iso` plays with the rules of Iso game 2 (its isoRules.ts, without its quests of the water:
 * they give nothing, and the robot digs no canal), a last age stops there (no replay then).
 *
 * In pieces: with PIECE=900 it stops after 900 s, keeps its actions in GAME_FILE and goes on at the next run
 * (from the save; a replay at each piece took longer than the piece). At the end all the actions of all the
 * pieces are played once again from a new game, so a save that lost something is seen.
 * Fails when an age is not reached, when the rocket does not leave (the end screen) or when the replay gives
 * another game (something was given or edited). Also prints the empty moments of the game.
 */
import { parse, serialize } from "../../libs/engine/game/saves/save.ts";
import { checkRules } from "../../libs/engine/game/rules.ts";
import type { Action, Point } from "../../libs/engine/game/types.ts";
import { readGameText } from "../../libs/server/rules/gameRules.ts";
import { withHandHelp } from "../../libs/engine/game/work/handHelp.ts";
import { livelyRules } from "../../libs/engine/game/people/lively.ts";
import { shorterGame } from "../../libs/engine/game/day/pace.ts";
import { type AgeRow, playthrough } from "../../apps/game-rules/tools/playthrough.ts";
import { replay, type ReplayMark, worst } from "../../apps/game-rules/tools/robot/proof.ts";
import { freeShare, longest, watch, type Watched, watching } from "../../apps/game-rules/tools/robot/watch.ts";
import { realWorld } from "../../apps/game-rules/tools/robot/world.ts";

interface Piece {
  log: Action[];
  save: string;
  pos: Point;
  rows: AgeRow[];
  seen?: Watched;
  /** The game is over: only the replay is left, itself in pieces (its state goes through the save). */
  over?: boolean;
  mark?: Omit<ReplayMark, "state"> & { save: string };
}

const t0 = performance.now(), iso = Deno.args.includes("iso");
const code = Deno.args.find((a) => a.includes("-")) ?? "", lastAge = Number(Deno.args.find((a) => /^\d$/.test(a)) ?? 9);
const { rules: plain } = checkRules(JSON.parse(await readGameText())), rules = iso ? shorterGame(withHandHelp(livelyRules(plain))) : plain;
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
const log: Action[] = kept?.log ?? [], seen = kept?.seen ?? watching();
const stop = () => limit > 0 && performance.now() - t0 > limit * 1000;
const keep = (p: Piece) => Deno.writeTextFileSync(file, JSON.stringify(p));
const run = kept?.over ? { result: "launched", rows: [], player: { s: parse(kept.save).state!, pos: kept.pos } } : playthrough(rules, world, {
  log,
  lastAge,
  // the game as it stands at the start of each age, to look at it or to play one age again
  onAge: (age, at) => Deno.writeTextFileSync(`${file}.age${age}`, JSON.stringify(at)),
  onStep: watch(seen),
  resume: kept && { s: parse(kept.save).state!, pos: kept.pos },
  stop,
  onRow: (row) => console.log(`${JSON.stringify(row)}\n  nothing to do: ${freeShare(seen, row.age)} % of the people; only waiting: ${longest(seen.idle, row.age, 4) || "-"}; nothing new: ${longest(seen.dull, row.age, 4) || "-"}`),
});
// an age cut by a pause has its full time in the row of the next piece
const rows = [...new Map([...kept?.rows ?? [], ...run.rows].map((r) => [r.age, r])).values()];
if (run.result === "paused") {
  keep({ log, save: serialize(run.player.s), pos: run.player.pos, rows, seen });
  console.log(`paused at ${(run.player.s.time / 60).toFixed(0)} min of game, age ${run.player.s.age}: run again`);
  Deno.exit(3);
}
if (lastAge < 9 && run.result !== "launched") {
  console.log(`${run.result} at ${(run.player.s.time / 60).toFixed(0)} min of game`);
  Deno.writeTextFileSync(`${file}.end`, JSON.stringify({ save: serialize(run.player.s), pos: run.player.pos }));
  Deno.exit(run.result.startsWith("stuck") ? 1 : 0);
}
const problems: string[] = [];
for (let age = 1; age <= 9; age++) if (!rows.some((r) => r.age === age)) problems.push(`age ${age} not reached`);
if (run.result !== "launched" || !run.player.s.ended) problems.push(`no end screen: ${run.result}`);
const done: Piece = { log, save: serialize(run.player.s), pos: run.player.pos, rows, seen, over: true, mark: kept?.mark };
if (limit && !kept?.over) keep(done);
const again = replay(rules, world, log, { from: done.mark && { ...done.mark, state: parse(done.mark.save).state! }, stop });
if (again.next < log.length) {
  const { state, ...mark } = again;
  keep({ ...done, mark: { ...mark, save: serialize(state) } });
  console.log(`replay paused: ${again.next} of ${log.length} actions: run again`);
  Deno.exit(3);
}
/** The same content, whatever the order of its names: a game read back from a piece lists them in another order. */
const content = (s: Parameters<typeof serialize>[0]) => JSON.stringify(JSON.parse(serialize(s)), (_, v) => v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a < b ? -1 : 1)) : v);
if (content(again.state) !== content(run.player.s)) problems.push("the actions played again give another game");
for (const [name, gaps] of [["without an action", again.idle], ["without a news", again.dull]] as const) {
  console.log(`${name}: ${gaps.filter((g) => g.seconds > 240).length} moments over 4 min; worst: ${worst(gaps).map((g) => `${(g.seconds / 60).toFixed(1)} min (age ${g.age}, at ${(g.from / 60).toFixed(0)} min)`).join(", ")}`);
}
console.log(problems.length ? `FAILED: ${problems.join("; ")}` : `whole game finished in ${(run.player.s.ended!.time / 60).toFixed(0)} min of game, ${log.length} actions replayed`);
if (problems.length) Deno.exit(1);
