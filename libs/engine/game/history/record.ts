/** The one place where what is done and what happens goes into the history: `reduce` tells it each accepted action. */
import type { Action, GameState } from "../types.ts";
import type { Ctx } from "../ctx.ts";
import type { Deed, Happening } from "./types.ts";

/** Moves, gestures by hand, the passing of time, and what is no decision of anyone. */
const SKIP = new Set<Action["type"]>(["move", "tick", "work", "harvest", "calm", "atlas", "mayorPlan", "grown", "deposit", "take", "growFlag", "siteBring", "riseBring"]);

/** Added to the last entry when it is the same one, made less than `step` seconds ago. */
function add<T extends Deed | Happening>(list: T[], e: T, step: number): T[] {
  const last = list.at(-1);
  if (last && e[0] - last[0] < step && last.slice(1, -1).join(" ") === e.slice(1, -1).join(" ")) {
    return [...list.slice(0, -1), [...last.slice(0, -1), (last.at(-1) as number) + (e.at(-1) as number)] as T];
  }
  return [...list, e];
}

/** Something a mayor did with no action of its own (cityMayor/): one more line of the log. */
export function noted(c: Ctx, type: string, what: string, n = 1, who: 0 | 1 = 1): void {
  const h = c.s.history;
  if (h && c.rules.settings.history.step) c.s.history = { ...h, log: add<Deed>(h.log, [Math.round(c.s.time), who, type, what, n], c.rules.settings.history.step) };
}

function happened(c: Ctx, kind: string, what: string, n = 1): void {
  const h = c.s.history!;
  c.s.history = { ...h, events: add<Happening>(h.events, [Math.round(c.s.time), kind, what, n], c.rules.settings.history.step) };
}

/** What an action is about, and how much of it. */
function deed(a: Action, before: GameState): [type: string, what: string, n: number] | null {
  const o = a as unknown as Record<string, unknown>;
  const at = typeof o.id === "number" ? before.placed.find((p) => p.id === o.id)?.build : undefined;
  const tiles = Array.isArray(o.tiles) ? o.tiles.length : 1;
  switch (a.type) {
    case "path":
      return [a.on ? "path" : "unpath", a.kind ?? "earth", tiles];
    case "road":
    case "repave":
      return [a.type, a.kind ?? "earth", tiles];
    case "canal":
      return [a.type, a.on ? "dig" : "fill", tiles];
    case "ground":
      return [a.type, a.tool, tiles];
    case "growOrder":
      return [a.type, `${at} ${a.units.map((u) => u.kind).join("+")}`, a.units.reduce((n, u) => n + u.n, 0)];
    case "growRemove":
      return [a.type, at ?? "", a.units.length];
    case "configure": {
      const set = Object.entries(a.set).map(([k, v]) => typeof v === "object" ? k : `${k}:${v}`);
      return [a.type, `${at} ${set.join(" ")}`, 1];
    }
    case "upgrade":
      return [a.type, `${at}>${a.build}`, 1];
    case "reconvert":
      return [a.type, `${at}>${a.into}`, 1];
    case "mayor": {
      const what = a.order?.do ?? a.mode ?? (a.pull !== undefined ? "pull" : a.drop !== undefined ? "drop" : null);
      return what === null || a.taken ? null : [a.type, what, 1];
    }
    case "craft":
      return [a.type, a.recipe, a.n ?? 1];
    case "mono":
      return [a.type, a.op, 1];
  }
  const what = at ?? o.build ?? o.unlock ?? o.order ?? o.plan ?? o.item ?? o.option ?? o.id ?? o.on ?? o.give ?? "";
  return [a.type, String(what), 1];
}

/** After an action the rules accepted; `before`: the state it was given. */
export function recorded(c: Ctx, a: Action, before: GameState): void {
  if (!c.s.history || !c.rules.settings.history.step) return;
  const done = SKIP.has(a.type) ? null : deed(a, before);
  if (done) noted(c, ...done, a.who === "mayor" ? 1 : 0);
  for (const e of c.events) {
    if (e.type === "ageUp") happened(c, "age", String(e.age));
    else if (e.type === "objectiveDone") happened(c, "quest", e.id);
    else if (e.type === "unlocked") happened(c, "research", e.unlock);
    else if (e.type === "built") happened(c, "built", e.build);
    else if (e.type === "citizenArrived") happened(c, "arrived", "");
    else if (e.type === "citizenLeft") happened(c, "left", e.why);
    else if (e.type === "plantTaken" && e.done && e.regrow === null) happened(c, "emptied", e.item);
    // the works of the town hall's mayor go on inside the tick: its roads have no action
    else if (e.type === "roadOrdered" && e.by === "mayor" && a.type === "tick") noted(c, "road", "");
  }
  if (!!before.famine !== !!c.s.famine) happened(c, "famine", c.s.famine ? "on" : "off");
}
