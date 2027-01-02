/**
 * Growing buildings (growing/types.ts): the order, its delivery, the seconds of growth, what the generator is asked and
 * what is kept of its answer. The tiles of `grown` and `closed` are part of `Placed.cells`, so every rule that keeps
 * off a building keeps off them. The flat ground under them is worked out from the state (`growGround`), never
 * written in `earth`. Pure.
 */
import { lampFirst } from "../quarters/lamps.ts";
import { addGift, lessGift } from "./gift.ts";
import { placedOf, Refusal } from "../common.ts";
import { keptOf } from "../conf.ts";
import type { Ctx } from "../ctx.ts";
import { extractorOf, sizeOf } from "../sites/levels.ts";
import { grownSeats } from "../people/seats.ts";
import { priceFactor } from "../sites/building.ts";
import { capacityFactor } from "../quarters/bonus.ts";
import { roomContext, type RoomContext } from "../quarters/room.ts";
import type { GrowAnswer, GrowsDef } from "./types.ts";
import { orderFirst, turnBack, turned } from "./from.ts";
import { cutDone, stepCut } from "./remove.ts";
import { redoDone, stepRedo } from "./redo.ts";
import { itemOf, nameOf, unlockOf } from "../rules/lookup.ts";
import type { Placed, Rules, Stack } from "../types.ts";
import { defOf, growsOf, kindOf, sum, unitsOf, merged, growCost, growSeconds } from "./lookup.ts";
import { type GrowRoom, growRoom } from "./room.ts";
import { growMissing, settlePaid, take, payUnits, shiftUnit, endOrder, openFor, dropUnits, stowStacks, giveBack, heldOf, settledOf } from "./pay.ts";
import { SIDES, askStart, askOf } from "./land.ts";
import { fits, tune, resupply, openPart, takeTiles, clearPlants } from "./parts.ts";

export { growGround, growRange, growStamp, levelsOf } from "../quarters/ground.ts";

/** The pieces brought to the input pay the order unit by unit; the seconds of the first one run, then the page is asked for it alone. */
export function stepGrow(c: Ctx, dt: number): void {
  // how many work at each part (nobody takes a place during this step): only a part with too many looks for whom to send away
  const crews = new Map<number, number>();
  for (const z of c.s.citizens) if (z.job !== null) crews.set(z.job, (crews.get(z.job) ?? 0) + 1);
  for (const p of c.s.placed) {
    if (p.part) tune(c, p, crews.get(p.id) ?? 0);
    // a post with too little around counts again now and then: the camp's nursery may have planted since
    if (p.part && p.supply !== null && c.s.planted && Math.floor(c.s.time / 5) !== Math.floor((c.s.time - dt) / 5)) {
      const need = extractorOf(defOf(c.rules, p.build), p)?.need ?? 0;
      if (p.supply < need) resupply(c, p);
    }
    const g = p.grow && p.built ? growsOf(c.rules, p) : undefined;
    if (!g) continue;
    const grow = p.grow!;
    setShares(c, p);
    if (grow.redo) {
      stepRedo(c, p);
      continue;
    }
    // a save of before, whose rocks and trees still lie under it
    if (grow.grown.length && !grow.cleared && c.view?.near) clearPlants(c, p);
    if (grow.cut && !grow.order?.asked && !grow.cut.after) stepCut(c, p, dt);
    // a building just finished grows its start: an order of nothing
    if (!grow.order && !grow.grown.length) grow.order = { units: [], got: [] };
    const o = grow.order;
    if (!o) continue;
    if (!o.units.length) {
      if (grow.grown.length) endOrder(c, p);
      else askStart(c, p, dt);
      continue;
    }
    settlePaid(g, grow);
    if (o.units.some((u) => !kindOf(g, u.kind))) {
      // a save ordered what the building no longer grows: it is taken out, its pieces given back
      const all = unitsOf(o.units), known = all.filter((k) => kindOf(g, k)), had = o.paid!;
      const back = had.filter((_, i) => !kindOf(g, all[i])).flat();
      if (!kindOf(g, all[0])) delete o.asked, had.length > 1 ? o.since = 0 : delete o.since;
      o.paid = had.filter((_, i) => kindOf(g, all[i]));
      o.units = merged(known);
      if (!o.paid.length) delete o.since;
      if (!known.length) {
        endOrder(c, p);
        giveBack(c, p, back);
        continue;
      }
      const need = growCost(g, merged(known.slice(o.paid.length)), merged([...unitsOf(grow.done), ...known.slice(0, o.paid.length)]), grow.price);
      for (const s of o.got) back.push(...take(o, s.id, s.n - (need.find((x) => x.id === s.id)?.n ?? 0)));
      giveBack(c, p, back);
    }
    // a reserve serves its own order first, but for what it is told to keep
    for (const want of growMissing(c.rules, p, p.input)) {
      const slot = p.store.find((s) => s.id === want.id), n = Math.min(want.n, (slot?.n ?? 0) - keptOf(p, want.id));
      if (n <= 0) continue;
      const input = p.input.find((s) => s.id === want.id);
      if (input) input.n += n;
      else p.input.push({ id: want.id, n });
      slot!.n -= n;
      if (slot!.n <= 0) p.store = p.store.filter((s) => s !== slot);
    }
    for (const slot of [...p.input]) {
      const want = growMissing(c.rules, p).find((s) => s.id === slot.id)?.n ?? 0, n = Math.min(want, slot.n);
      if (n <= 0) continue;
      const got = o.got.find((s) => s.id === slot.id);
      if (got) got.n += n;
      else o.got.push({ id: slot.id, n });
      slot.n -= n;
      if (slot.n <= 0) p.input = p.input.filter((s) => s !== slot);
    }
    payUnits(g, grow);
    if (!o.paid!.length) continue;
    // the seconds of the paid units, one after another: with no page to grow them they are not lost
    o.since = Math.min(growSeconds(g, merged(unitsOf(o.units).slice(0, o.paid!.length))), (o.since ?? 0) + dt);
    if (o.asked || (grow.cut && !grow.cut.after) || o.since < growSeconds(g, [{ kind: o.units[0].kind, n: 1 }])) continue;
    o.asked = true;
    c.events.push({ type: "growReady", id: p.id, ask: askOf(c, p) });
  }
}

/** What the state changes of its prices and of its room, kept on it for those that have no state (`growCost`, `capacityOf`). */
function setShares(c: Ctx, p: Placed): void {
  const grow = p.grow!, price = priceFactor(c.s, c.rules), room = capacityFactor(c.s, c.rules, p);
  if (price !== 1) grow.price = price;
  else delete grow.price;
  if (room !== 1) grow.room = room;
  else delete grow.room;
}

/** The refusal of an order, in the words of its reason. */
function refuse(c: Ctx, g: GrowsDef, no: NonNullable<GrowRoom["refused"]>, had: { kind: string; n: number }[], rest: string[], max: number, open: string[], at?: RoomContext): never {
  const k = kindOf(g, no.kind)!, before = merged(rest.slice(0, no.at)), named = (ids: string[]) => ids.map((id) => `« ${kindOf(g, id)?.name ?? id} »`).join(" ou ");
  if (no.why === "locked") throw new Refusal("grow_locked", { name: k.name, need: unlockOf(c.rules, k.unlock!)?.name ?? k.unlock! });
  if (no.why === "full") throw new Refusal(max < g.max ? "grow_level" : "grow_full", { n: max });
  if (no.why === "near") throw new Refusal(k.near === "water" ? "grow_near_water" : "grow_near_ore", { name: k.name });
  if (no.why !== "ratio") {
    // the counts as they were just before the refused unit
    const q = growRoom(g, had, before, open, max, at).quarter, branch = k.branch ? (g.family && at?.settings.branches[g.family]?.[k.branch]) || k.branch : "";
    throw new Refusal(`grow_${no.why}`, {
      name: k.name, branch, used: q?.places.used ?? 0, max: q?.places.max ?? max, n: q?.trades?.used ?? 0,
      asks: (no.asks ?? []).map((n) => `« ${n} »`).join(" ou "), keys: named(g.kinds.filter((x) => x.opens === "branch").map((x) => x.id)),
    });
  }
  // what could stand at that place instead
  const can = growRoom(g, had, before, c.s.unlocks, max).next;
  // in the first tier, with one kind only to begin with, it is said so
  const start = can.length === 1 && no.at + had.reduce((n, d) => n + d.n, 0) < (g.tiers?.[0].upTo ?? 0);
  // nothing may stand there before more pieces are researched: name the first of them
  const shut = can.length ? undefined : g.kinds.find((x) => x.unlock && !c.s.unlocks.includes(x.unlock));
  if (shut) throw new Refusal("grow_locked", { name: shut.name, need: unlockOf(c.rules, shut.unlock!)?.name ?? shut.unlock! });
  throw new Refusal(start ? "grow_start" : "grow_ratio", { kinds: named(can) });
}

/**
 * The action `growOrder`: the whole order anew, in the player's order (edit, remove a unit, reorder; none: cancel). The
 * unit that grows stays its first one, whatever is asked. What was brought and is no longer needed is given back.
 */
export function growOrder(c: Ctx, id: number, units: { kind: string; n: number }[]): void {
  const p = placedOf(c.s, id), g = p && growsOf(c.rules, p);
  if (!p?.grow || !g || !p.built || !Array.isArray(units)) throw new Refusal("unknown");
  if (!p.grow.grown.length && !p.grow.order?.asked) throw new Refusal("grow_busy"); // its start is not there yet
  for (const u of units) {
    if (!kindOf(g, u?.kind) || !Number.isInteger(u.n) || u.n < 1) throw new Refusal("unknown");
    if (u.n > g.max) throw new Refusal("grow_full", { n: g.max });
  }
  setShares(c, p);
  const o = p.grow.order;
  if (o) settlePaid(g, p.grow);
  const held = heldOf(o), rest = unitsOf(units);
  if (held && rest[0] === held) rest.shift();
  const next = merged(rest), had = merged(settledOf(p)), max = sizeOf(defOf(c.rules, p.build), p);
  const was = unitsOf(o?.units ?? []).slice(held ? 1 : 0), open = openFor(g, c.s.unlocks, was, rest);
  const at = roomContext(c.s, c.rules, p, c.view), near = at?.near, barred = at?.barred;
  // what was ordered already is not judged again on the land round it
  if (at && near) at.near = (k) => was.includes(k.id) || near(k);
  // nor is what was ordered already refused for its age: only one more of it is
  if (at && barred) at.barred = (k) => !was.includes(k.id) && barred(k);
  const more = g.kinds.find((k) => barred?.(k) && rest.filter((u) => u === k.id).length > was.filter((u) => u === k.id).length);
  if (more) throw new Refusal("grow_age", { name: more.name });
  const no = growRoom(g, had, next, open, max, at).refused;
  if (no) refuse(c, g, no, had, rest, max, open, at);
  // a monument starts only in a town large enough
  for (const k of g.kinds) {
    const short = rest.includes(k.id) && !was.includes(k.id) ? at?.short?.(k) : undefined;
    if (short) throw new Refusal("grow_people", { name: k.name, ...short });
  }
  const paid = held ? o!.paid!.slice(0, 1) : [];
  // the units paid ahead are paid again in their new order, from the same pieces
  let got = o ? sum([...o.got, ...o.paid!.slice(paid.length).flat()]) : [];
  const all = [...held ? [held] : [], ...rest];
  const cost = growCost(g, next, held ? [...p.grow.done, { kind: held, n: 1 }] : p.grow.done, p.grow.price), back: Stack[] = [];
  got = got.flatMap((s) => {
    const n = Math.min(s.n, cost.find((x) => x.id === s.id)?.n ?? 0);
    if (s.n > n) back.push({ id: s.id, n: s.n - n });
    return n > 0 ? [{ id: s.id, n }] : [];
  });
  if (!all.length) delete p.grow.order;
  else {
    p.grow.order = { units: merged(all), got, ...(paid.length ? { paid } : {}), ...(o?.since !== undefined && held ? { since: o.since } : {}), ...(o?.asked && held ? { asked: true as const } : {}) };
    if (held) payUnits(g, p.grow);
  }
  const { left } = stowStacks(c, back);
  if (left.length) throw new Refusal("bag_full");
  c.events.push({ type: "growOrdered", id });
}

/** The player's hands bring a piece of the order. False: the order does not want this item. */
export function growDeposit(c: Ctx, p: Placed, item: string, n: number, have: number): number {
  const want = growMissing(c.rules, p, p.input).find((s) => s.id === item)?.n ?? 0, put = Math.min(Math.floor(n), have, want);
  if (put <= 0) return 0;
  const slot = p.input.find((s) => s.id === item);
  if (slot) slot.n += put;
  else p.input.push({ id: item, n: put });
  if (!itemOf(c.rules, item)) throw new Refusal("not_input", { item: nameOf(c.rules, item) });
  return put;
}

/** The action `grown`: the generator's answer to the `growReady` of building `id`: one unit of its order, or one taken out. */
export function grown(c: Ctx, id: number, answer: GrowAnswer): void {
  const p = placedOf(c.s, id), o = p?.grow?.order;
  if (p?.grow?.redo && p.grow.asked) return redoDone(c, p, answer);
  if (p?.grow?.cut?.asked) return cutDone(c, p, answer);
  if (!p?.grow || !o?.asked) throw new Refusal("unknown");
  const defs = growsOf(c.rules, p)!, unit = o.units[0]?.kind;
  delete o.asked;
  if (p.grow.cut) delete p.grow.cut.after;
  if (!answer?.ok || !fits(c, p, answer) || (unit && !answer.steps.length)) {
    const why = answer && !answer.ok ? answer.why : "no_room";
    if (p.grow.was) return turnBack(c, p, why === "no_room");
    // a start that fails keeps its empty order: asked again once the ground has changed (askStart), not at every step
    if (!unit) o.asked = true, o.got = [];
    // the unit leaves the order with its price, and those that needed it; the others go on
    else c.events.push({ type: "growFailed", id, why, units: dropUnits(c, p, why === "config" ? unitsOf(o.units).length : 1) });
    return;
  }
  const g = p.grow, sat = g.grown.length ? grownSeats(c.rules, p) : [];
  if (!g.grown.length && answer.gate !== undefined && SIDES[answer.gate]) g.gate = answer.gate;
  const lamp = unit ? lampFirst(c.rules, p) : undefined;
  const lit = lamp ? answer.steps.filter((t) => t.unit === 0) : [], own = lamp ? answer.steps.filter((t) => t.unit === 1) : answer.steps;
  takeTiles(c, p, answer);
  if (unit) {
    // the lamps of the quarter, free: a unit of their own, before this one
    if (lit.length) g.done = merged([...unitsOf(g.done), lamp!.id]), g.tiles = [...g.tiles ?? [], lit.length];
    const paid = o.paid?.shift() ?? [], used = growCost(defs, [{ kind: unit, n: 1 }], g.done, g.price);
    // a saved order may have been paid at an older price
    giveBack(c, p, paid.map((x) => ({ id: x.id, n: x.n - (used.find((y) => y.id === x.id)?.n ?? 0) })));
    // nobody paid it: the mayor gave it (gift.ts)
    if (!paid.length && used.length) addGift(p, unit);
    g.done = merged([...unitsOf(g.done), unit]);
    // the count of a building grown before there was one covers its last units only
    g.tiles = [...g.tiles ?? [], own.length];
    shiftUnit(defs, o);
    const cells = own.map((t): [number, number] => [t.cell[0], t.cell[1]]);
    // where people will sit: the first tile of each unit (the older units first, as read from their tiles)
    if (kindOf(defs, unit)?.seats) g.seats = [...sat, [unit, ...cells[0]]];
    else if (g.seats) g.seats = sat;
  }
  if (!o.units.length) endOrder(c, p);
  clearPlants(c, p);
  if (lit.length) openPart(c, p, lamp!.id, lit.map((t) => t.cell));
  if (unit) openPart(c, p, unit, own.map((t) => t.cell)), turned(c, p);
  else orderFirst(p, defs);
  c.events.push({ type: "grown", id, refunded: [] });
}

/** What a growing building took besides its own cost: given back when it is dismantled. */
export function growSpent(rules: Rules, p: Placed): Stack[] {
  const g = growsOf(rules, p);
  return g && p.grow ? sum([...lessGift(g, p.gift, growCost(g, p.grow.done, [], p.grow.price)), ...p.grow.order?.got ?? [], ...p.grow.order?.paid?.flat() ?? []]) : [];
}
