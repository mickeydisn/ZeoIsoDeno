/**
 * The whole game, played by a robot with the player's actions only, on the real map: no gift, no state edited.
 * Shared by the apps and the scripts; the command line is apps/game-rules/tools/playthrough.ts (`deno task game:play`).
 */
import { parse, serialize } from "../../engine/game/saves/save.ts";
import type { Action, GameState, Rules } from "../../engine/game/types.ts";
import type { Brain, Mind } from "../../engine/game/mayor/brain.ts";
import { forMatch, Mayor, mayorConfig } from "../../engine/game/mayor/mayor.ts";
import { idlePeople } from "../../engine/game/mayor/act/idle.ts";
import { Player } from "./player.ts";
import { realWorld, type RobotWorld } from "./world.ts";

export interface AgeRow {
  age: number;
  minutes: number;
  people: number;
  buildings: number;
  /** What was waited for the longest. */
  brakes: string;
  /** Share of the people, over the age: at work, carrying or walking to work, without a job, stopped. */
  crew: string;
}

export interface Run {
  rows: AgeRow[];
  /** "launched", or where it stopped and why. */
  result: string;
  player: Player;
  brain: Brain;
}

/** A game taken up again from a save. */
export interface Checkpoint {
  save: string;
  pos: { x: number; y: number };
  /** What the mayor knew; without it, it learns again. */
  mind?: Mind;
}

/** With nothing new for this long the robot gives up and says why. */
const STUCK_MINUTES = 40;

/** What moved: the same for long = stuck. */
const progress = () => {
  let people = 0;
  // a city that still draws people in is not stuck
  return (s: GameState) => {
    people = Math.max(people, s.citizens.length);
    return `${s.age} ${s.placed.length} ${s.unlocks.length} ${s.placed.map((q) => q.stage ?? 0).join("")} ${s.done.length} ${people}`;
  };
};

export interface Options {
  /** Which mayor plays (`settings.mayors`), on the terms of a match. Default: the builder. */
  mayor?: string;
  difficulty?: GameState["difficulty"];
  lastAge?: number;
  from?: Checkpoint;
  /** Gives up after this many minutes of game with no research, monument stage or new building (else STUCK_MINUTES, new people count too). */
  stuck?: number;
  /** Stops after this many minutes of game. */
  minutes?: number;
  /** A game rebuilt from its actions, to go on with (whole_game.ts). */
  resume?: { s: GameState; pos: { x: number; y: number } };
  /** Asked before each decision: true stops there, the result is "paused". */
  stop?: () => boolean;
  /** Gets every action of the robot (see whole_game.ts). */
  log?: Action[];
  onAge?: (age: number, at: Checkpoint) => void;
  onRow?: (row: AgeRow) => void;
  /** Every ten minutes of game: a run cut by the clock goes on from there (first age `now`). */
  onMinutes?: (at: Checkpoint) => void;
  /** Nobody is sent to the villages (to measure what sending changes). */
  alone?: boolean;
  /** Before each decision of the robot: something more it does (play outings, say). */
  onStep?: (p: Player, brain: Brain) => void;
  /** After each second of game: only to look (council.ts). */
  watch?: (s: GameState) => void;
  /** What was lacked at a decision, and the seconds it took. */
  onLack?: (lack: string, seconds: number) => void;
}

export const checkpointOf = (p: Player, brain?: Brain): Checkpoint => ({ save: serialize(p.s), pos: p.pos, mind: brain?.mind });

/** The stricter count of `stuck`: only what was never reached before moves it (a building pulled down and made again does not). */
function reached() {
  let built = 0;
  return (s: GameState) => {
    built = Math.max(built, s.placed.filter((q) => q.built).length);
    return `${s.age} ${s.unlocks.length} ${s.placed.reduce((n, q) => n + (q.stage ?? 0), 0)} ${built}`;
  };
}

export function playthrough(rules: Rules, world: RobotWorld, o: Options = {}): Run {
  const p = new Player(rules, world, o.difficulty), brain = new Mayor(forMatch(rules, mayorConfig(rules, o.mayor ?? "builder")), p), rows: AgeRow[] = [];
  [p.log, p.watch] = [o.log, o.watch];
  if (Deno.env.get("ROBOT_LOG")) p.note = (text) => console.log(`    ${text}`);
  if (o.from) {
    const back = parse(o.from.save);
    if (!back.state) throw new Error(`the checkpoint cannot be read: ${back.problems?.join(", ")}`);
    p.s = back.state;
    p.pos = o.from.pos;
    if (o.from.mind) brain.mind = o.from.mind;
  } else if (o.resume) [p.s, p.pos] = [o.resume.s, o.resume.pos];
  else p.run(p.salvage());
  const begin = p.s.time, moved = o.stuck ? reached() : progress();
  let seenDone = p.s.done.length, seenUnlocks = p.s.unlocks.length; // ids already there when the game was loaded
  let result = p.s.ended ? "launched" : ""; // a game taken up again after the launch: only the colony is left
  while (!result) {
    const age = p.s.age, start = p.s.ageAt?.[age] ?? p.s.time, waited = new Map<string, number>(), crew = { work: 0, walk: 0, idle: 0, stopped: 0 };
    let mark = "", since = p.s.time, all = 0;
    while (p.s.age === age && !p.launched && !result) {
      o.onStep?.(p, brain);
      p.run(idlePeople(p, o.alone || !brain.crowded()));
      if (o.stop?.()) {
        result = "paused";
        break;
      }
      const before = p.s.time, lack = p.run(brain.step());
      if (p.s.time === before) p.run(p.wait(1));
      if (Deno.env.get("ROBOT_LOG")) { // goals and researches appended since the last decision
        const at = (p.s.time / 60).toFixed(1);
        for (const id of p.s.done.slice(seenDone)) console.log(`  + goal ${id} at ${at} min`);
        for (const id of p.s.unlocks.slice(seenUnlocks)) console.log(`  + research ${id} at ${at} min`);
      }
      [seenDone, seenUnlocks] = [p.s.done.length, p.s.unlocks.length];
      o.onLack?.(lack, p.s.time - before);
      if (lack) waited.set(lack, (waited.get(lack) ?? 0) + p.s.time - before);
      for (const z of p.s.citizens) {
        all++;
        if (z.job === null) crew.idle++;
        else if (z.why) crew.stopped++;
        else if (["work", "gather", "cut", "toPlant", "fromPlant"].includes(z.phase)) crew.work++;
        else crew.walk++;
      }
      const now = moved(p.s);
      if (now !== mark) [mark, since] = [now, p.s.time];
      if (p.s.time - since > (o.stuck ?? STUCK_MINUTES) * 60) result = `stuck at age ${age}: ${lack || brain.lack}`;
      if (o.minutes && p.s.time - begin > o.minutes * 60) result = `stopped after ${o.minutes} minutes`;
      if (o.onMinutes && Math.floor(p.s.time / 600) !== Math.floor(before / 600)) o.onMinutes(checkpointOf(p));
      if (Deno.env.get("ROBOT_LOG") && Math.floor(p.s.time / 300) !== Math.floor(before / 300)) log(p, brain);
    }
    if (p.launched) result = "launched";
    const row: AgeRow = {
      age,
      minutes: Math.round((p.s.time - start) / 6) / 10,
      people: p.s.citizens.length,
      buildings: p.s.placed.filter((q) => q.built).length,
      brakes: [...waited].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => `${k} ${(v / 60).toFixed(0)} min`).join(", "),
      crew: Object.entries(crew).map(([k, n]) => `${k} ${Math.round(100 * n / Math.max(1, all))} %`).join(", "),
    };
    rows.push(row);
    o.onRow?.(row);
    if (result) break;
    o.onAge?.(p.s.age, checkpointOf(p, brain));
    if (p.s.age > (o.lastAge ?? 9)) result = `stopped after age ${o.lastAge}`;
  }
  return { rows, result, player: p, brain };
}

/** One line every five minutes of game (ROBOT_LOG=1). */
function log(p: Player, b: Brain) {
  const big = [...b.bill.need].sort((x, y) => y[1] - x[1]).slice(0, 9).map(([k, n]) => `${k} ${n}/${p.have(k)}`).join(" ");
  const why = new Map<string, number>();
  for (const z of p.s.citizens) if (z.why) why.set(z.why.code, (why.get(z.why.code) ?? 0) + 1);
  console.log(`  ${(p.s.time / 60).toFixed(0)} min, age ${p.s.age}, ${p.s.citizens.length} people, ${p.s.placed.length} buildings, ${p.s.research?.unlock ?? "-"} (${b.bill.unlocks.length} left) | lacks ${b.lack} | to make (n/held): ${big} | ${[...why].map(([k, n]) => `${k} ${n}`).join(" ")}`);
}
