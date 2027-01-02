/** The mayor read back from a save: what is not sound is dropped, and he then thinks again. Pure. */
import { isNum, isObject } from "../../core/json.ts";
import { PATH_ORDER } from "../roads/roads.ts";
import type { PathKind, Point, Stack } from "../types/shared.ts";
import type { Job as Craft } from "../types/state.ts";
import type { MayorSelf } from "./self.ts";
import { KINDS, type Task, type TaskKind } from "./task.ts";
import { type Job, type MayorMode, type MayorOrder, type MayorState, MODES, newMayor, PHASES, type Phase, type Section, type Skipped, type Work } from "./types.ts";

const WORKS: readonly Work[] = ["place", "widen", "spur", "street", "quarter"];
const list = (v: unknown): unknown[] => Array.isArray(v) ? v : [];
const point = (v: unknown): v is Point => isObject(v) && isNum(v.x) && isNum(v.y);
const points = (v: unknown): Point[] => list(v).filter(point).map(({ x, y }) => ({ x, y }));

function savedSection(v: unknown): Section | undefined {
  if (!isObject(v) || !WORKS.includes(v.what as Work) || typeof v.path !== "string" || !(PATH_ORDER as readonly string[]).includes(v.path)) return undefined;
  const q = v.quarter, quarter = isObject(q) && point(q) && typeof q.build === "string" ? { build: q.build as string, x: q.x, y: q.y, corners: points(q.corners) } : undefined;
  if (v.what === "quarter" && !quarter) return undefined;
  return { what: v.what as Work, path: v.path as PathKind, roads: list(v.roads).map(points).filter((r) => r.length), width: v.width === 2 ? 2 : 1, ...(quarter ? { quarter } : {}) };
}

function savedJob(v: unknown): Job | undefined {
  const section = savedSection(v);
  if (!section || !isObject(v) || !isNum(v.planted) || !isNum(v.ordered)) return undefined;
  return { ...section, stakes: points(v.stakes), planted: v.planted, ordered: v.ordered, ...(isNum(v.road) ? { road: v.road } : {}), ...(isNum(v.id) ? { id: v.id } : {}) };
}

function savedOrder(v: unknown): MayorOrder[] {
  if (!isObject(v)) return [];
  if (v.do === "extend") return [{ do: "extend", ...(isNum(v.left) ? { left: v.left } : {}) }];
  if (v.do === "mend") return [{ do: "mend" }];
  if (v.do === "quarter" && typeof v.build === "string") return [{ do: "quarter", build: v.build }];
  return v.do === "enlarge" && isNum(v.id) ? [{ do: "enlarge", id: v.id }] : [];
}

const stacks = (v: unknown): Stack[] => list(v).flatMap((e) => isObject(e) && typeof e.id === "string" && isNum(e.n) && e.n > 0 ? [{ id: e.id, n: Math.floor(e.n) }] : []);

/** His body and his bag: what he holds is of the game, it is lost no more than the player's. */
function savedSelf(v: unknown): { self?: MayorSelf } {
  if (!isObject(v) || !point(v.at) || !isObject(v.bag)) return {};
  const queue: Craft[] = list(v.queue).flatMap((e) => isObject(e) && typeof e.recipe === "string" ? [{ recipe: e.recipe, t: isNum(e.t) ? e.t : 0, paid: stacks(e.paid), owed: stacks(e.owed) }] : []);
  return { self: { at: { x: v.at.x, y: v.at.y }, bag: { size: isNum(v.bag.size) ? v.bag.size : 12, slots: stacks(v.bag.slots) }, queue, gesture: isNum(v.gesture) ? v.gesture : -1e9 } };
}

function savedTask(v: unknown): Task | undefined {
  if (!isObject(v) || !KINDS.includes(v.do as TaskKind) || !isNum(v.n) || !isNum(v.was)) return undefined;
  const text = (k: "what" | "item") => typeof v[k] === "string" ? { [k]: v[k] as string } : {}, r = v.reason;
  const tiles = list(v.tiles).filter((k): k is string => typeof k === "string");
  if ((v.do === "street" || v.do === "clearStreet" || v.do === "pave") && !tiles.length && v.tiles) return undefined;
  const reason = isObject(r) && typeof r.topic === "string" ? { reason: { topic: r.topic, ...(typeof r.quest === "string" ? { quest: r.quest } : {}), ...(typeof r.item === "string" ? { item: r.item } : {}) } } : {};
  return { do: v.do as TaskKind, n: v.n, was: v.was, ...(point(v.at) ? { at: { x: v.at.x, y: v.at.y } } : {}), ...(isNum(v.id) ? { id: v.id } : {}), ...text("what"), ...text("item"), ...(tiles.length ? { tiles } : {}), ...reason, ...(isNum(v.ended) ? { ended: v.ended } : {}) };
}

export function savedMayor(v: unknown): { mayor?: MayorState } {
  if (!isObject(v)) return {};
  const job = savedJob(v.job), ahead = list(v.ahead).map(savedSection).filter((e): e is Section => !!e), phase = PHASES.includes(v.phase as Phase) ? v.phase as Phase : "idle";
  const skipped = list(v.skipped).filter((e) => point(e) && isObject(e) && WORKS.includes(e.what as Work) && typeof e.why === "string") as Skipped[];
  return {
    mayor: {
      ...newMayor(isNum(v.seed) ? v.seed : 1),
      mode: MODES.includes(v.mode as MayorMode) ? v.mode as MayorMode : "off",
      ...(typeof v.config === "string" ? { config: v.config } : {}),
      ...(isObject(v.mind) && isObject(v.mind.daily) ? { mind: v.mind as unknown as MayorState["mind"] } : {}),
      ...savedSelf(v.self),
      ...(savedTask(v.task) ? { task: savedTask(v.task) } : {}),
      ...(list(v.told).some(savedTask) ? { told: list(v.told).flatMap((t) => savedTask(t) ?? []) } : {}),
      ...(list(v.dropped).some(savedTask) ? { dropped: list(v.dropped).flatMap((t) => savedTask(t) ?? []) } : {}),
      ...(point(v.pull) ? { pull: { x: v.pull.x, y: v.pull.y } } : {}),
      ...(point(v.at) ? { at: { x: v.at.x, y: v.at.y } } : {}),
      // without its section, he thinks again
      phase: job || phase === "idle" || phase === "home" ? phase : "think",
      timer: isNum(v.timer) ? v.timer : 0,
      route: points(v.route),
      orders: list(v.orders).flatMap(savedOrder),
      ...(job ? { job } : {}),
      ...(ahead.length ? { ahead } : {}),
      skipped,
      ...(v.rest === "size" || v.rest === "room" ? { rest: v.rest } : {}),
      ...(v.lost === true ? { lost: true } : {}),
      ...(typeof v.why === "string" ? { why: v.why } : {}),
      asks: isNum(v.asks) ? v.asks : 0,
      ...(typeof v.seen === "string" ? { seen: v.seen } : {}),
    },
  };
}
