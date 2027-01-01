/**
 * The plant of « La Fonderie » on an arena: its buildings become shops, stores, depots, a burner and the great work, and
 * each order gets all the ways in and out it needs (same arena, seed and rank: same plant). Pure.
 */
import type { ArenaGround, ArenaHouse } from "../decks/types.ts";
import type { Book } from "../haul/book.ts";
import type { Grid } from "../walk.ts";
import { type Asked, chance, deal, LAST, needsOf, poolOf, stepOfOrder, wrapOf } from "./deal.ts";
import { farOf, shown } from "./ground.ts";
import { addMachine, addPort, edgeTile, gatePost, hosts, kiosk, mainGround, portTiles } from "./place.ts";
import { START } from "./money.ts";
import { type Kind, type Order, type Parcel, type Plant, type Supply, SUPPLY_NAMES, type Want } from "./types.ts";

export { shown };
type Ground = Pick<ArenaGround, "houses" | "out" | "yard" | "doors">;
type Names = Pick<Book, "recipes" | "items">;
const made = new WeakMap<Plant, { arena: Ground; book: Names; seed: number; faces?: readonly Asked[] }>();

export function plantOf(grid: Grid, arena: Ground, book: Names, seed: number, rank: number, faces?: readonly Asked[]): Plant {
  const p: Plant = { grid, machines: [], house: new Map(), ports: [], portAt: new Map(), tracks: [], nextId: 1, orders: [], rank, time: 0, delivered: 0, earned: START, last: [], events: [], ...(arena.yard && { yard: new Set(arena.yard) }) };
  made.set(p, { arena, book, seed, faces });
  build(p, arena, book, seed, faces);
  return p;
}
/** The same plant for another rank: for a save made when the player knew less, or more. */
export function rankedAgain(p: Plant, rank: number): void {
  const from = made.get(p);
  if (from) Object.assign(p, plantOf(p.grid, from.arena, from.book, from.seed, rank, from.faces), { rank }), made.set(p, from);
}
/** Opens the next order to come; its ways appear. */
export function openOrder(p: Plant): Order | undefined {
  const o = p.orders.find((o) => o.state === "shut");
  if (o) o.state = "open";
  return o;
}

function build(p: Plant, arena: Ground, book: Names, seed: number, faces?: readonly Asked[]): void {
  const R = chance(seed);
  // (a copy of the houses: cells off the ground are left out)
  const houses: ArenaHouse[] = arena.houses.map((h) => ({ ...h, cells: h.cells.filter((c) => c >= 0 && p.grid.level[c] >= 0) })).filter((h) => h.cells.length);
  for (const h of houses) addMachine(p, "other", h.target, h.cells, h.top);
  const main = mainGround(p);
  if (!main.size) return;
  const used = new Set<number>(), at = (m: number) => p.machines[m].cells[0];
  const centre = [...main][main.size >> 1];
  const landmarks = houses.map((_, i) => i).sort((a, b) => Number(houses[b].roles.includes("landmark")) - Number(houses[a].roles.includes("landmark")) || houses[b].cells.length - houses[a].cells.length);
  // (within a fence, things come in by its first door and go out by the second)
  const doors = arena.doors, [way, off] = doors ?? [];
  if (way) landmarks.sort((a, b) => bad(a) - bad(b));
  function bad(m: number): number { return Math.abs(farOf(p.grid, at(m), way[0]) - 13) - (houses[m].roles.includes("landmark") ? 6 : 0); }
  const goal = landmarks.find((m) => hosts(p, main, m, 2)) ?? kiosk(p, main, centre, 0, "goal", R, 2);
  if (goal === undefined) return;
  // (a sector of the map has no store: all it makes leaves by an exit gate)
  if (!faces) used.add(goal), p.machines[goal].kind = "goal", p.machines[goal].name = "Entrepôt";
  const makes = (m: number) => houses[m]?.does.find((e) => e.id === "makes")?.what;
  const pool = poolOf(book, houses.flatMap((_, i) => makes(i) ?? []), R);
  const count = faces ? faces.length : houses.length < 4 ? 3 : houses.length < 8 ? 4 : houses.length < 14 ? 6 : houses.length < 24 ? 7 : 8;
  // (the raw things come in by one side of the town, and the last order leaves by another)
  const entry = way ? way[0] : edgeTile(p, main, (c) => Math.abs(farOf(p.grid, c, at(goal)) - 12));
  const exit = off ? off[0] : edgeTile(p, main, (c) => Math.abs(farOf(p.grid, c, at(goal)) - 10) - farOf(p.grid, c, entry) / 2);
  const gate = (near: number, kind: Kind, name: string): number | undefined => {
    const m = gatePost(p, main, near, R, near === entry ? way : off);
    if (m !== undefined) used.add(m), p.machines[m].kind = kind, p.machines[m].name = name;
    return m;
  };
  /** The products of the orders dealt, and the shop each leaves. */
  const made: string[] = [], out: number[] = [];
  /** Depots and burners, by what they are for. */
  const kept = new Map<string, number>(), spared = new Set<string>();

  for (let n = 1; n <= count; n++) {
    const step = faces ? n : stepOfOrder(n, count), asked: Asked = faces?.[n - 1] ?? deal(pool, step, n, made, R), reach = 5 + Math.min(8, n);
    // (`ships`: it leaves the town by the exit gate; `shipping`: the last order of an arena of its own)
    const ships = !!faces || step === LAST, shipping = !faces && step === LAST;
    const mark = { machines: p.machines.length, ports: p.ports.length, used: new Set(used), kept: new Map(kept), spared: new Set(spared) };
    const ports: number[] = [];
    let ok = true;
    const put = (m: number | undefined, port: { out: boolean; gives?: Parcel; wants?: Want | "any" }): number => {
      const i = m === undefined ? undefined : addPort(p, main, m, { ...port, order: n });
      if (i === undefined) return ok = false, -1;
      ports.push(i);
      return i;
    };
    const mould = (item: string): Parcel => ({ item, wrap: wrapOf(item), paint: 0, stamp: false, ribbon: false, pep: 0 });
    /** A building not yet taken that has `room` ways, the best by `bad`. */
    const pick = (room: number, fits: (m: number) => boolean, bad: (m: number) => number): number | undefined =>
      houses.map((_, m) => m).filter((m) => !used.has(m) && fits(m))
        .map((m) => ({ m, s: bad(m) + R() })).sort((a, b) => a.s - b.s)
        .find(({ m }) => hosts(p, main, m, room))?.m;
    const take = (m: number | undefined, kind: Kind, name?: string) => {
      if (m === undefined) return m;
      used.add(m), p.machines[m].kind = kind, p.machines[m].name = name;
      return m;
    };
    const shopAt = (near: number, room: number, far: number, name: string, work?: string): number | undefined => {
      const decor = (m: number) => houses[m].roles.includes("decor") ? 20 : 0;
      const m = pick(room, () => true, (m) => Math.abs(farOf(p.grid, at(m), near) - far) + decor(m) - (work && makes(m) === work ? 30 : 0));
      const got = take(m ?? kiosk(p, main, near, far, "shop", R, room), "shop", name);
      if (got !== undefined) p.machines[got].seconds = Math.max(2, Math.min(6, asked.recipe.seconds || 3));
      return got;
    };
    // (a way more on a shop whose product a later order takes again)
    const shop = shopAt(shipping ? exit : at(goal), asked.inputs.length + (asked.then || faces ? 1 : 2), shipping ? 6 : reach, asked.recipe.name, asked.recipe.id);
    if (shop === undefined) break;
    const then = asked.then ? shopAt(at(shop), 3, 4, "Atelier de finition") : undefined;
    if (asked.then && then === undefined) break;

    /** A building for a way out or in that is not the shop's: one already of that use if near, else a new one, else a kiosk. */
    const other = (kind: Kind, key: string, far: number, likes: (m: number) => number, name?: string): number | undefined => {
      const old = kept.get(key);
      if (old !== undefined && portTiles(p, main, old).length && farOf(p.grid, at(old), at(shop)) <= reach + 14) return old;
      const m = pick(1, () => true, (m) => likes(m) + Math.abs(farOf(p.grid, at(m), at(shop)) - far) + (farOf(p.grid, at(m), at(shop)) > reach + 10 ? 100 : 0));
      const near = m !== undefined && farOf(p.grid, at(m), at(shop)) <= reach + 14;
      const got = take(near ? m : kiosk(p, main, at(shop), far, kind, R) ?? m, kind, name);
      if (got !== undefined) kept.set(key, got);
      return got;
    };
    const stores = (m: number) => houses[m].roles.includes("store") || houses[m].does.some((e) => e.id === "keeps") ? 0 : houses[m].roles.includes("decor") ? 12 : 6;
    const decor = (m: number) => houses[m].roles.includes("decor") ? 0 : 5 + 3 * houses[m].cells.length;

    // (the shop's own ways first, before stores come to stand around it)
    for (const want of asked.inputs) put(shop, { out: false, wants: want });
    put(shop, { out: true, gives: mould(asked.out) });
    if (asked.then) put(then, { out: false, wants: asked.then.want }), put(then, { out: true, gives: mould(asked.then.out) });
    // (a raw thing comes in by the entry gate, dirty if it is to be washed; a product again from its own shop)
    const raw = (item: string, dirty = false) => put(gate(entry, "source", "Porte d’entrée"), { out: true, gives: dirty ? { ...mould(item), dirty: true } : mould(item) });
    asked.inputs.forEach(({ item, clean, with: tied }, i) => {
      if (asked.from[i]) put(out[asked.from[i] - 1], { out: true, gives: mould(item) });
      else raw(item, clean);
      if (tied) raw(tied);
    });

    const supplies: Supply[] = [];
    let unwraps = 0;
    for (const want of [...asked.inputs, ...(asked.then ? [asked.then.want] : []), asked.goal]) {
      const need = needsOf(want);
      supplies.push(...need.supplies), unwraps += Number(need.unwrap);
    }
    for (const s of supplies) {
      // (one more the first time: a second station, or a mistake)
      for (let k = spared.has(s) ? 1 : 0; k < 2; k++) {
        put(other("depot", `@${s}`, 5, decor, SUPPLY_NAMES[s]), { out: true, gives: { item: `@${s}`, paint: 0, stamp: false, ribbon: false, pep: 0 } });
      }
      spared.add(s);
    }
    for (let k = 0; k < unwraps + (unwraps && !spared.has("burner") ? 1 : 0); k++) put(other("burner", "burner", 5, decor, "Incinérateur"), { out: false, wants: "any" });
    if (unwraps) spared.add("burner");

    // (the last order ships by the exit gate; the others go to the store, by a door on the ground when its sides are full)
    let door: number | undefined = ships ? gate(exit, "goal", "Sortie") : goal;
    if (door === goal && !portTiles(p, main, goal).length) {
      door = kept.get("goal");
      if (door === undefined || !portTiles(p, main, door).length) {
        door = take(kiosk(p, main, at(goal), 3, "goal", R), "goal", "Entrepôt");
        if (door !== undefined) kept.set("goal", door);
      }
    }
    const end = put(door, { out: false, wants: asked.goal });

    if (!ok) {
      // (no room left: this order and the next ones are not dealt)
      for (const q of p.ports.splice(mark.ports)) p.portAt.delete(q.cell);
      for (const m of p.machines.splice(Math.max(mark.machines, houses.length))) for (const c of m.cells) p.house.delete(c);
      for (const m of used) if (!mark.used.has(m) && p.machines[m]) p.machines[m].kind = "other", p.machines[m].name = undefined;
      break;
    }
    const title = shipping ? "Expédition" : book.items[asked.then?.out ?? asked.out]?.name ?? asked.recipe.name;
    made.push(asked.then?.out ?? asked.out), out.push(then ?? shop);
    p.orders.push({ n, title, teaches: asked.teaches, shop, then, ports, goal: end, wanted: asked.wanted, got: 0, pep: 0, star: asked.star, state: "shut", wild: false, top: asked.top });
  }
  openOrder(p);
}
