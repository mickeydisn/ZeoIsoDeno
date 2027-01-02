/**
 * A task of the mayor, as a player understands it: put up a building, order a block, bring what a site waits for. It is
 * read from the actions he rehearsed (his small gestures are part of it), and done when the game says so, whoever did it.
 */
import type { Ctx } from "../ctx.ts";
import { growMissing } from "../growing/pay.ts";
import { kindOf } from "../roads/roads.ts";
import type { Action, GameEvent, GameState, Placed, Point, Rules } from "../types.ts";
import type { MayorState } from "./types.ts";

export const KINDS = ["build", "grow", "level", "study", "bonus", "street", "clearStreet", "pave", "site", "supply", "herd", "remove", "village", "leave", "rail", "wire", "part", "launch", "gather", "craft", "help"] as const;
export type TaskKind = typeof KINDS[number];

/** Why he does it: the wish or the job of his mind (mayor/choose/arbiter.ts, mayor/act/jobs.ts). */
export interface Reason {
  topic: string;
  /** The quest it serves, for a wish of the age. */
  quest?: string;
  item?: string;
}

export interface Task {
  do: TaskKind;
  /** Where. */
  at?: Point;
  /** The building it is done at. */
  id?: number;
  /** The building, block, research, bonus, village or recipe it is about. */
  what?: string;
  item?: string;
  /** How many more it takes, and how many there were when it was given (`countOf`). */
  n: number;
  was: number;
  tiles?: string[];
  reason?: Reason;
  /** When it was done (game seconds), once it is. */
  ended?: number;
}

/** The gestures by hand: a task of their own only when nothing larger comes after them. */
export const SMALL: ReadonlySet<TaskKind> = new Set(["gather", "craft", "help"]);
/** Orders he gives from where he is: what his hands did before one of them is not part of it. */
export const SPOKEN: ReadonlySet<TaskKind> = new Set(["study", "bonus", "street", "clearStreet", "pave", "rail", "wire", "village", "leave", "grow", "level"]);
const TOLD = 24, DROPPED = 4;

/** The last tasks, and of the gestures by hand the very last one only: they never push a task out. */
const recent = (told: Task[]): Task[] => {
  const large = told.filter((t) => !SMALL.has(t.do)).slice(-TOLD), last = told.at(-1);
  return last && SMALL.has(last.do) ? [...large, last] : large;
};

const middle = (cells: readonly Point[]): Point => ({ x: Math.round(cells.reduce((n, c) => n + c.x, 0) / cells.length), y: Math.round(cells.reduce((n, c) => n + c.y, 0) / cells.length) });
const keys = (tiles: readonly Point[]) => tiles.map((t) => `${t.x},${t.y}`);

/** What the building still waits for. */
const due = (rules: Rules, p: Placed) => p.due ?? p.rise?.due ?? (p.grow ? growMissing(rules, p, p.input) : []);

/** The task this action is, or null: a small thing of his own (a walk, a setting, a piece put away). `s`: the game before it. */
export function taskOf(a: Action, events: readonly GameEvent[], s: GameState, rules: Rules): Omit<Task, "was"> | null {
  const id = "id" in a && typeof a.id === "number" ? a.id : undefined, p = id === undefined ? undefined : s.placed.find((q) => q.id === id), at = p && middle(p.cells), here = { ...(at ? { at } : {}), ...(id === undefined ? {} : { id }), n: 1 };
  switch (a.type) {
    case "place":
      return { do: "build", what: a.build, at: middle(a.cells), n: 1 };
    case "growOrder":
      // (the whole order anew: what is added is the task)
      return a.units.length ? { do: "grow", ...here, what: a.units.at(-1)!.kind, n: 1 } : null;
    case "levelUp":
      return { do: "level", ...here };
    case "research":
    case "study":
      return { do: "study", what: a.unlock, n: 1 };
    case "chooseBonus":
      return { do: "bonus", what: a.build, item: a.option, n: 1 };
    case "path": {
      const tiles = keys(a.tiles).filter((k) => a.on !== k in s.paths);
      return tiles.length ? { do: a.on ? "street" : "clearStreet", at: middle(a.tiles), tiles, n: Math.ceil(tiles.length * 0.8) } : null;
    }
    case "road":
    case "repave": {
      const tiles = keys(a.tiles);
      return { do: a.type === "road" ? "street" : "pave", at: middle(a.tiles), tiles, item: a.kind ?? "earth", n: Math.max(1, Math.ceil(tiles.length * 0.8)) };
    }
    case "work":
      return !p ? null : p.built ? { do: "help", ...here } : { do: "site", ...here };
    case "deposit": {
      const lacks = p && due(rules, p).find((d) => d.id === a.item);
      return lacks ? { do: "supply", ...here, item: a.item, n: lacks.n } : null;
    }
    case "siteBring":
    case "riseBring": {
      const [first] = p ? due(rules, p) : [];
      return first ? { do: "supply", ...here, item: first.id, n: first.n } : null;
    }
    case "stock":
      return { do: "herd", ...here };
    case "dismantle":
      return { do: "remove", ...here };
    case "openRoute":
    case "growOutpost":
    case "tradeLine":
      return { do: "village", what: a.id, n: 1 };
    case "sendPeople":
      return { do: "leave", what: a.id, n: 1 };
    case "mono":
      return a.op === "track" || a.op === "station" || a.op === "train" || a.op === "depot" ? { do: "rail", ...("x" in a ? { at: { x: a.x, y: a.y } } : {}), what: a.op, n: 1 } : null;
    case "wire": {
      if (a.op !== "lay") return null;
      // (`s` is the game before it: only the new tiles count)
      const tiles = a.steps.map((x) => x.key).filter((k) => !(k in (s.wires ?? {})));
      return tiles.length ? { do: "wire", at: middle(tiles.map((k) => ({ x: Number(k.split(",")[0]), y: Number(k.split(",")[1]) }))), tiles, n: tiles.length } : null;
    }
    case "findPart":
      return { do: "part", what: String(a.id), n: 1 };
    case "launch":
      return { do: "launch", n: 1 };
    case "craft":
      return { do: "craft", what: a.recipe, n: a.n ?? 1 };
    case "harvest": {
      const got = events.find((e) => e.type === "gesture");
      return got?.type === "gesture" ? { do: "gather", item: got.item, at: { x: a.x, y: a.y }, n: got.n } : null;
    }
  }
  return null;
}

/** How far the game is in what the task counts: it is done `n` further than `was`. */
export function countOf(s: GameState, rules: Rules, t: Omit<Task, "was" | "n">): number {
  const p = t.id === undefined ? undefined : s.placed.find((q) => q.id === t.id), has = (yes: unknown) => yes ? 1 : 0;
  switch (t.do) {
    case "build":
      return s.placed.filter((q) => q.build === t.what).length;
    case "grow":
      return [...p?.grow?.done ?? [], ...p?.grow?.order?.units ?? []].reduce((n, u) => n + (u.kind === t.what ? u.n : 0), 0);
    case "level":
      return p ? (p.level ?? 1) + has(p.rise) : 0;
    case "study":
      return has(s.unlocks.includes(t.what!) || s.research?.unlock === t.what || s.studies.includes(t.what!));
    case "bonus":
      return has(s.choices?.[t.what!]);
    case "street":
      return (t.tiles ?? []).filter((k) => k in s.paths).length;
    case "clearStreet":
      return (t.tiles ?? []).filter((k) => !(k in s.paths)).length;
    case "pave":
      return (t.tiles ?? []).filter((k) => k in s.paths && kindOf(s.paths[k]) === t.item).length;
    case "site":
      return has(!p || p.built);
    case "supply":
      return -(p && due(rules, p).find((d) => d.id === t.item)?.n || 0);
    case "herd":
      return p?.heads ?? 0;
    case "remove":
      return has(!p);
    case "village":
      return has(s.tradeRoads?.[t.what!]) + (s.neighbours?.[t.what!]?.size ?? 1) + (s.mono?.lines.length ?? 0);
    case "leave":
      return -s.citizens.length;
    case "rail":
      return s.mono ? s.mono.stations.length + s.mono.trains.length + Object.keys(s.mono.track).length : 0;
    case "wire":
      return (t.tiles ?? []).filter((k) => s.wires?.[k] !== undefined).length;
    case "part":
      return s.found?.[t.what!] ?? 0;
    case "launch":
      return has(s.launch || s.ended);
    case "gather":
      return s.stats.produced[t.item!] ?? 0;
    case "craft":
      return s.stats.crafted[t.what!] ?? 0;
    case "help":
      return p?.helped ?? 0;
  }
}

/** What it is done on is there no more: it was for nothing, and is not told as done. */
const gone = (s: GameState, t: Task): boolean => t.id !== undefined && t.do !== "remove" && t.do !== "site" && !s.placed.some((p) => p.id === t.id);
export const taskDone = (s: GameState, rules: Rules, t: Task): boolean => !gone(s, t) && countOf(s, rules, t) - t.was >= (t.do === "help" ? 0.01 : t.n);
/** Pieces still to come before it is done, for the line of the panel. */
export const taskLeft = (s: GameState, rules: Rules, t: Task): number => Math.max(0, Math.ceil(t.n - (countOf(s, rules, t) - t.was)));

export const sameTask = (a: Omit<Task, "was">, b: Omit<Task, "was">): boolean => a.do === b.do && a.id === b.id && a.what === b.what && a.item === b.item && (a.tiles?.[0] === b.tiles?.[0]);

/** Looks whether the task in hand is done: told so, and the next one may come. */
function settle(c: Ctx, m: MayorState): void {
  const { task } = m;
  if (!task || !gone(c.s, task) && !taskDone(c.s, c.rules, task)) return;
  if (!gone(c.s, task)) {
    const { tiles: _, ...told } = task;
    m.told = recent([...m.told ?? [], { ...told, ended: c.s.time }]);
    c.events.push({ type: "mayorTask" });
  }
  delete m.task, delete m.doing;
}

/** Each second of the game. */
export function stepTask(c: Ctx): void {
  const m = c.s.mayor;
  if (m?.task && m.mode !== "off" && Math.floor(c.s.time) !== Math.floor(c.s.time - 0.25)) settle(c, m);
}

/** A new task from his thread; the same one again keeps its count. Null: he has none. */
export function giveTask(c: Ctx, m: MayorState, t: Omit<Task, "was"> | null): void {
  settle(c, m);
  if (!t || !KINDS.includes(t.do)) return void delete m.task;
  if (m.task && sameTask(m.task, t)) return;
  // alone, he leaves a task he did nothing of for another: given up (an advice that changes is not)
  const left = m.task;
  if (left && m.mode === "auto" && !SMALL.has(left.do) && !SMALL.has(t.do) && countOf(c.s, c.rules, left) <= left.was) {
    const { tiles: _, ...dropped } = left;
    m.dropped = [...m.dropped ?? [], dropped].slice(-DROPPED);
  }
  m.task = { ...t, was: countOf(c.s, c.rules, t) };
}
