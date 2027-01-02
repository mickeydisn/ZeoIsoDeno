/**
 * The rule of a quarter: one of its own, that asks for another way of playing, growing in technique with the age; and, in
 * some, a way of its own to search who hides or what to wake. A place names them, as the twists of the arena (beasts/twists.ts): any quarter may be given any of them, or none. What it uses of
 * chance comes from a stream of its own, so that homes, nooks and gifts stay where they are. Pure.
 */
import { subRng } from "@iso-engine/asset/voxelEnv/params.ts";
import { FAR, type Field, fieldTo, follow, middle, sees, tileAt, wayLeft } from "../beasts/field.ts";
import type { Door, Folk, Parade } from "./parade.ts";

/** Hide and seek, the ball, the cart of sweets, the band, the lantern that carries the music, the carpets of light. */
export type RuleId = "hides" | "ball" | "cart" | "band" | "spread" | "carpet";
/** A riddle, footprints, bushes that hide a grump, hot and cold. */
export type SearchId = "riddle" | "tracks" | "bushes" | "hotcold";

/** Who hides: from how near it runs off, how fast, how far to its other place (tiles). */
export const FLEE = { from: 2.6, speed: 9, least: 3.5, most: 9 };
/** The ball: points of a couple, a red and a blue one next to each other in the line. */
export const PAIR = 100;
/** The cart: tiles a second, from how near one goes beside it, seconds beside it for one gift. */
export const CART = { speed: 2.4, from: 2.2, every: 3.5 };
/** The band: tiles a second, from how near it joins, seconds it goes ahead, seconds before it may again; tiles more one wakes. */
export const BAND = { speed: 2.2, from: 1.6, lasts: 10, rests: 12, wider: 1.2 };
/** The music that spreads: seconds beyond the way there, points of each guest and link of the chain (up to so many). */
export const SPREAD = { more: 2.2, bonus: 20, most: 5, flies: 7 };
/** The riddle: points of the right house woken next. */
export const RIDDLE = 200;
/** Footprints: tiles of way they come from, seconds from one to the next, so many more before they begin again. */
export const TRACKS = { from: 11, every: 0.35, rest: 8 };
/** False bushes: how many, seconds before the grump that was in one goes after the line, seconds it stays. */
export const BUSHES = { many: 2, wakes: 1.2, stays: 10 };
/** Hot and cold: from how near one hears, seconds between two rings far off and close by. */
export const HOT = { heard: 14, slow: 1.6, fast: 0.25, seen: 2.5 };
/** The carpets: how much faster on them; how many strips, their length (tiles). */
export const CARPET = { fast: 1.5, strips: 8, long: 10 };

/** What goes its round through the streets, always the same way: the band, the cart. */
export interface Walker { x: number; y: number; z: number; look: number; round: Field[]; at: number }
export interface Band extends Walker { with: number; rests: number }
export interface Cart extends Walker { /** Seconds one went beside it, toward the next gift. */ beside: number; given: number }
/** Who is asked for: the friend of a guest; any of `homes` will do. */
export interface Riddle { says: string; homes: Door[] }
/** What a rule remembers. */
export interface Ruling {
  rng: () => number;
  band: Band | null;
  cart: Cart | null;
  /** The tiles of the carpets. */
  carpet: Set<number>;
  /** Houses lit in time, one after the other. */
  chain: number;
  /** The lantern on its way to the house it lights. */
  lantern: { from: { x: number; y: number; z: number }; to: Door; u: number; long: number } | null;
  riddle: Riddle | null;
  /** For each nook, the footprints that lead there. */
  tracks: { x: number; y: number; look: number }[][];
  /** Bushes with a grump in them. */
  traps: { x: number; y: number; z: number; sprung: boolean }[];
  /** Hot and cold: how far through the ring that goes out, 0 to 1; how near the nearest hidden one is, 0 to 1. */
  pulse: number;
  heat: number;
}
export const ruling = (p: Parade): Ruling => ({ rng: subRng(p.made.seed, "feast rule"), band: null, cart: null, carpet: new Set(), chain: 0, lantern: null, riddle: null, tracks: [], traps: [], pulse: 0, heat: 0 });

const gap = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
const some = <T>(all: T[], rng: () => number): T => all[Math.floor(rng() * all.length)];
const street = (p: Parade) => middle(p.grid, some(p.made.feast!.ways, p.ruling.rng));
/** A walker and its round: from a street to three others far from one another, and again. */
function walker(p: Parade): Walker {
  const stops = [street(p)];
  for (let k = 0; k < 40 && stops.length < 4; k++) {
    const to = street(p);
    if (stops.every((s) => gap(s, to) > 7)) stops.push(to);
  }
  return { ...stops[0], z: p.ground(stops[0].x, stops[0].y), look: 0, round: stops.map((s) => fieldTo(p.grid, s.x, s.y)), at: 1 % stops.length };
}
function goes(p: Parade, w: Walker, far: number): void {
  let to = follow(p.grid, w.round[w.at], w.x, w.y);
  if (!to) w.at = (w.at + 1) % w.round.length, to = follow(p.grid, w.round[w.at], w.x, w.y);
  if (!to) return;
  const d = gap(to, w), step = Math.min(d, far);
  w.x += (to.x - w.x) / Math.max(d, 1e-6) * step, w.y += (to.y - w.y) / Math.max(d, 1e-6) * step;
}

/** A game begins. */
export function begin(p: Parade): void {
  const r = p.ruling = ruling(p);
  if (p.rule === "ball") {
    // as many red houses as blue ones, or near
    const doors = [...p.homes, ...p.nooks].map((d) => ({ d, k: r.rng() })).sort((a, b) => a.k - b.k);
    doors.forEach(({ d }, i) => d.colour = i % 2 as 0 | 1);
  } else if (p.rule === "band") r.band = { ...walker(p), with: 0, rests: 0 };
  else if (p.rule === "cart") r.cart = { ...walker(p), beside: 0, given: 0 };
  else if (p.rule === "carpet") r.carpet = strips(p);
  if (p.search === "tracks") r.tracks = p.nooks.map((d) => footprints(p, d));
  else if (p.search === "bushes") {
    const free = p.hideouts.filter((o) => [...p.nooks, ...p.gifts].every((n) => gap(n, o) > 4) && [...p.homes, p.square].every((h) => gap(h, o) > 3.5));
    for (let k = 0; k < free.length && r.traps.length < BUSHES.many; k += 3) if (r.traps.every((t) => gap(t, free[k]) > 5)) r.traps.push({ ...free[k], z: p.ground(free[k].x, free[k].y), sprung: false });
  }
}

/** From some way off to the nook, left and right by turns. */
function footprints(p: Parade, d: Door): Ruling["tracks"][number] {
  const starts = p.made.feast!.ways.map((i) => middle(p.grid, i)).map((s) => ({ s, k: Math.abs(wayLeft(p.grid, d.field, s.x, s.y) - TRACKS.from) + p.ruling.rng() })).sort((a, b) => a.k - b.k);
  const out: Ruling["tracks"][number] = [];
  if (!starts.length) return out;
  let { x, y } = starts[0].s;
  for (let n = 0; n < 60; n++) {
    const to = follow(p.grid, d.field, x, y);
    if (!to) break;
    const far = Math.hypot(to.x - x, to.y - y), k = Math.min(1, 0.7 / Math.max(far, 0.01)), look = Math.atan2(to.y - y, to.x - x), side = n % 2 ? 0.14 : -0.14;
    x += (to.x - x) * k, y += (to.y - y) * k, out.push({ x: x - Math.sin(look) * side, y: y + Math.cos(look) * side, look });
  }
  return out;
}

/** Straight runs of the streets, away from one another. */
function strips(p: Parade): Set<number> {
  const { grid: g } = p, streets = new Set(p.made.feast!.ways), runs: number[][] = [], out = new Set<number>(), mids: { x: number; y: number }[] = [];
  for (const step of [1, g.w]) for (const i of streets) {
    const along = (a: number, b: number) => streets.has(b) && (step > 1 || Math.floor(a / g.w) === Math.floor(b / g.w));
    if (along(i, i - step)) continue;
    const run = [i];
    while (along(run[run.length - 1], run[run.length - 1] + step)) run.push(run[run.length - 1] + step);
    for (let k = 0; k < run.length; k += CARPET.long) runs.push(run.slice(k, k + CARPET.long));
  }
  const all = runs.map((run) => ({ run, k: run.length + p.ruling.rng() * 3 })).sort((a, b) => b.k - a.k);
  for (const { run } of all) {
    if (mids.length >= CARPET.strips || run.length < 3) continue;
    const mid = middle(g, run[run.length >> 1]);
    if (mids.some((o) => gap(o, mid) < 5)) continue;
    mids.push(mid), run.forEach((i) => out.add(i));
  }
  return out;
}

export const onCarpet = (p: Parade, at: { x: number; y: number }): boolean => p.ruling.carpet.has(tileAt(p.grid, at.x, at.y));
/** Tiles more about a door from which one wakes it. */
export const wider = (p: Parade): number => (p.ruling.band?.with ?? 0) > 0 ? BAND.wider : 0;

/** One step of the game. */
export function tick(p: Parade, dt: number): void {
  if (p.rule === "hides") { for (const d of p.nooks) dashes(p, d, dt); }
  else if (p.rule === "cart") sells(p, dt);
  else if (p.rule === "band") plays(p, dt);
  else if (p.rule === "spread") {
    const l = p.ruling.lantern;
    if (l) l.u = Math.min(1, l.u + dt / l.long);
    for (const d of p.homes) if (d.lit > 0 && (d.lit -= dt) <= 0) d.lit = 0, p.ruling.chain = 0, p.ruling.lantern = null;
  }
  if (p.search === "bushes") springs(p);
  else if (p.search === "hotcold") listens(p, dt);
}

/** A bush one comes to that held a grump: it is up, and goes after the line for a while. */
function springs(p: Parade): void {
  for (const t of p.ruling.traps) {
    if (t.sprung || gap(t, p.hero!) >= 1.25 * p.scale) continue;
    t.sprung = true, p.grumps.push({ x: t.x, y: t.y, z: t.z, look: 0, goes: 0, field: fieldTo(p.grid, t.x, t.y), sulks: BUSHES.wakes, sees: false, think: 0, leads: null, stays: BUSHES.wakes + BUSHES.stays });
    p.tells("Un grognon !", "Il dormait dans le buisson", true), p.events.push("grump");
  }
}
function listens(p: Parade, dt: number): void {
  const r = p.ruling, near = Math.min(HOT.heard, ...p.nooks.filter((d) => d.folk > 0).map((d) => gap(d, p.hero!)));
  r.heat = 1 - near / HOT.heard;
  r.pulse = r.heat > 0 ? (r.pulse + dt / (HOT.slow - (HOT.slow - HOT.fast) * r.heat)) % 1 : 0;
}

/** Somebody came near who hides: it runs to another place in sight, once. */
export function flees(p: Parade, d: Door): boolean {
  const hero = p.hero!;
  if (p.rule !== "hides" || !p.nooks.includes(d) || d.fled || d.dash || gap(d, hero) >= FLEE.from * p.scale) return false;
  const free = p.hideouts.filter((o) => {
    const far = gap(o, d);
    return far >= FLEE.least && far <= FLEE.most && gap(o, hero) > gap(d, hero) + 1.5 && [...p.nooks, ...p.gifts].every((n) => n === d || gap(n, o) > 2) && p.homes.every((h) => gap(h, o) > 3);
  });
  const seen = free.filter((o) => sees(p.grid, d, d.z + 1, o, p.ground(o.x, o.y) + 1)), to = some((seen.length ? seen : free).slice(0, 5), p.ruling.rng);
  if (!to) return false;
  d.fled = true, d.dash = fieldTo(p.grid, to.x, to.y), p.events.push("found");
  p.tells("Il file !", "Rattrape-le dans sa cachette");
  return true;
}
function dashes(p: Parade, d: Door, dt: number): void {
  if (!d.dash) return;
  const to = follow(p.grid, d.dash, d.x, d.y);
  if (to) {
    const far = gap(to, d), step = Math.min(far, FLEE.speed * p.scale * dt);
    d.x += (to.x - d.x) / Math.max(far, 1e-6) * step, d.y += (to.y - d.y) / Math.max(far, 1e-6) * step;
  } else d.field = d.dash, d.dash = null;
  d.z = p.ground(d.x, d.y), d.roof = { x: d.x, y: d.y, z: d.z + 1 };
}

/** The couples of the line: a red and a blue one next to each other, each in one couple only. */
export function pairs(line: Folk[]): number {
  let n = 0;
  for (let i = 0; i + 1 < line.length; i++) if (line[i].door.colour !== line[i + 1].door.colour) n++, i++;
  return n;
}

/** It goes its round; who goes beside it long enough gets a gift of the place. */
function sells(p: Parade, dt: number): void {
  const c = p.ruling.cart!, was = { x: c.x, y: c.y };
  goes(p, c, CART.speed * p.scale * dt);
  if (gap(was, c) > 0.005) c.look = Math.atan2(c.y - was.y, c.x - was.x);
  c.z = p.ground(c.x, c.y);
  if (gap(c, p.hero!) >= CART.from * p.scale) return void (c.beside = Math.max(0, c.beside - dt));
  if ((c.beside += dt) < CART.every) return;
  c.beside = 0;
  if (p.bought) return p.bought(c);
  const id = p.place.gifts[c.given++ % p.place.gifts.length];
  p.takes(id, c);
}

function plays(p: Parade, dt: number): void {
  const b = p.ruling.band!, hero = p.hero!, was = { x: b.x, y: b.y };
  if (b.with > 0) {
    b.with = Math.max(0, b.with - dt);
    const k = 1 - Math.exp(-9 * dt), x = hero.x + Math.cos(hero.look) * 1.1 * p.scale, y = hero.y + Math.sin(hero.look) * 1.1 * p.scale;
    b.x += (x - b.x) * k, b.y += (y - b.y) * k;
    if (!b.with) {
      // it goes on its round from where the player left it
      b.rests = BAND.rests, b.x = hero.x, b.y = hero.y;
    }
  } else {
    b.rests = Math.max(0, b.rests - dt);
    goes(p, b, BAND.speed * p.scale * dt);
    if (!b.rests && gap(b, hero) < BAND.from * p.scale) b.with = BAND.lasts, p.tells("La fanfare !", "Rien ne coupe la file"), p.events.push("gift");
  }
  if (gap(was, b) > 0.005) b.look = Math.atan2(b.y - was.y, b.x - was.x);
  b.z = p.ground(b.x, b.y);
}

/** A house woke. */
export function woke(p: Parade, d: Door): void {
  if (d.nook) return;
  if (p.search === "riddle") asks(p, d);
  if (p.rule === "spread") carries(p, d);
}

/** The right house woken next counts a bonus; else another friend is asked for. */
function asks(p: Parade, d: Door): void {
  const r = p.ruling, had = r.riddle;
  if (had) {
    r.riddle = null;
    if (had.homes.includes(d)) p.extra += RIDDLE, p.score += RIDDLE, p.tells("Le bon copain !", `+${RIDDLE}`);
    return;
  }
  const colour = r.rng() < 0.5 ? 0 : 1, of = p.homes.filter((o) => o.folk > 0 && !o.nook && (p.rule !== "ball" || o.colour === colour));
  if (of.length < 2) return;
  const fire = (o: Door) => Math.round(gap(o, p.square)), [what, rank] = some<[string, (o: Door) => number]>([["au toit le plus haut", (o) => Math.round(o.roof.z * 10)], ["la plus loin du feu", fire], ["la plus près du feu", (o) => -fire(o)]], r.rng), most = Math.max(...of.map(rank));
  r.riddle = { says: `Mon copain dort dans la maison ${p.rule === "ball" ? colour ? "bleue " : "rouge " : ""}${what}`, homes: of.filter((o) => rank(o) === most) };
  p.tells("Une devinette !", r.riddle.says);
}

/** Lit in time, it counts a bonus; and a lantern goes off to the nearest house that sleeps. */
function carries(p: Parade, d: Door): void {
  const r = p.ruling;
  if (d.lit > 0) {
    d.lit = 0, r.chain++, r.lantern = null;
    const points = d.lives * SPREAD.bonus * Math.min(SPREAD.most, r.chain);
    p.extra += points, p.score += points, p.tells(`La musique passe ! ×${r.chain}`, `+${points}`);
  }
  if (p.homes.some((o) => o.lit > 0)) return;
  const next = p.homes.filter((o) => o.folk > 0 && !o.nook).sort((a, b) => gap(a, d) - gap(b, d))[0];
  if (!next) return void (r.lantern = null);
  next.lit = wayLeft(p.grid, next.field, d.x, d.y) / p.speed + SPREAD.more;
  r.lantern = { from: { ...d.roof }, to: next, u: 0, long: Math.max(0.6, gap(d, next) / SPREAD.flies) };
}
