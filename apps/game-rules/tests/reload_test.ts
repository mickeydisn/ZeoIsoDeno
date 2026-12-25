/**
 * A save read back is the same game: at many moments of the robot's games on the REAL rules,
 * `parse(serialize(s))` equals `s`, and playing on from both gives the same state.
 *
 *   deno test -A apps/game-rules/tests/reload_test.ts
 */
import { assert, assertEquals } from "@std/assert";
import { checkRules } from "@iso-engine/game/rules.ts";
import { parse, serialize } from "@iso-engine/game/save.ts";
import { reduce } from "@iso-engine/game/state.ts";
import { weatherAt } from "@iso-engine/game/weather.ts";
import type { GameState, Rules, WorldView } from "@iso-engine/game/types.ts";
import { Bot } from "./bot.ts";
import { playFirstGame } from "./game1.ts";
import { playAge2 } from "./game2.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";

/** Plays on for `seconds`, in steps of half a second. */
function playOn(s: GameState, rules: Rules, view: WorldView, seconds: number): GameState {
  for (let t = 0; t < seconds; t += 0.5) s = reduce(s, { type: "tick", dt: 0.5 }, rules, view).state;
  return s;
}

/** The state as written: what `JSON` cannot hold (an `undefined`) is not a difference. */
const written = (s: GameState) => JSON.parse(serialize(s));

function same(s: GameState, rules: Rules, view: WorldView, at: string) {
  const { state, problems } = parse(serialize(s));
  assertEquals(problems, [], at);
  assertEquals(written(state!), written(s), `${at}: read back`);
  assertEquals(written(playOn(state!, rules, view, 300)), written(playOn(s, rules, view, 300)), `${at}: played on`);
}

Deno.test("reload: saves made all along the robot's games give the same game", async () => {
  const { rules } = checkRules(JSON.parse(await readGameText()));
  const moments: GameState[] = [];
  const send = Bot.prototype.send;
  let n = 0;
  Bot.prototype.send = function (a) {
    const events = send.call(this, a);
    if (++n % 400 === 0) moments.push(this.s);
    return events;
  };
  let bot: Bot;
  try {
    bot = playFirstGame(rules);
    playAge2(bot);
  } finally {
    Bot.prototype.send = send;
  }
  moments.push(bot.s);
  assert(moments.length > 10, `${moments.length} moments`);
  const step = Math.max(1, Math.floor(moments.length / 12));
  for (let i = 0; i < moments.length; i += step) same(moments[i], rules, bot.view, `moment ${i}, ${moments[i].time.toFixed(0)} s`);
  same(moments.at(-1)!, rules, bot.view, "the end");
});

Deno.test("reload: in bad weather, with a second town founded", async () => {
  const { rules } = checkRules(JSON.parse(await readGameText()));
  const bot = playFirstGame(rules);
  playAge2(bot);
  const s = structuredClone(bot.s);
  s.age = 5;
  s.unlocks.push(...rules.unlocks.filter((u) => u.effects.towns).map((u) => u.id));
  const level = rules.townLevels!.find((l) => l.id === 1)!;
  const depot = s.placed.find((p) => p.built && rules.builds.find((b) => b.id === p.build)?.role === "depot")!;
  depot.store = [...depot.store.filter((x) => !level.wants.some((w) => w.id === x.id)), ...level.wants.map((w) => ({ ...w }))];
  // the first moment from now when the sky is not clear
  while (weatherAt(s.seed, s.time, rules, s.clockStart).kind === "clear") s.time += 60;
  // six inhabitants leave to found the town and four stay: the camp of the robot is filled up to ten
  while (s.citizens.length < 10) s.citizens.push({ ...structuredClone(s.citizens[0]), id: s.nextId++, job: null, phase: "idle", carry: null, route: [], leg: 0 });
  const biome = rules.biomes!.find((b) => !b.home && !b.world)!.id;
  const home = s.home ?? { x: 0, y: 0 };
  const founded = reduce(s, { type: "foundTown", x: home.x + 200, y: home.y, biome, name: "Port-Sel" }, rules, bot.view);
  assertEquals(founded.state.towns?.length, 1, JSON.stringify(founded.events));
  same(playOn(founded.state, rules, bot.view, 30), rules, bot.view, "town and weather");
});
