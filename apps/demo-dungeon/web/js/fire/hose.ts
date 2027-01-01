/**
 * What the player does in a quarter that burns (blaze.ts): the walk, the jet and what it wets, the gifts taken.
 */
import { stroll } from "../walk.ts";
import type { Blaze } from "./blaze.ts";
import { type Cell, type Gift, HELPS, type Input, JET, NEAR, SPEED, SPLASH, STEP_IN, THROWS, TURNS, WAVE, WET } from "./blazeRules.ts";
import { type GiftId, giftName, GIFTS } from "./gifts.ts";

/** The flame in reach nearest to the way one looks, no farther from it than `open`; -1: none. */
function flame(w: Blaze, look: number, open: number, reach = w.reach): number {
  const hero = w.hero!;
  let best = Infinity, on = -1;
  w.cells.forEach((c, i) => {
    if (!w.burns(i)) return;
    const d = Math.hypot(c.x - hero.x, c.y - hero.y), a = Math.atan2(c.y - hero.y, c.x - hero.x), off = Math.abs(Math.atan2(Math.sin(a - look), Math.cos(a - look)));
    // (what strikes back comes last)
    const cost = off + d * 0.35 + (c.is.does === "shock" && w.switches.some((s) => s.lot === c.lot && !s.off) ? 4 : 0) - (hero.sprays && i === hero.on ? 0.35 : 0);
    if (d < reach && off < open && cost < best) best = cost, on = i;
  });
  return on;
}
/** Turns the jet: where the pointer is, where the keys push, else it stays on its flame until it is out, then takes the next. */
function aims(w: Blaze, dt: number, input: Input): void {
  const hero = w.hero!, { cells, reach } = w, far = (c: { x: number; y: number }) => Math.hypot(c.x - hero.x, c.y - hero.y), toward = (c: { x: number; y: number }) => Math.atan2(c.y - hero.y, c.x - hero.x);
  let to = hero.look;
  if (input.view !== undefined) hero.on = flame(w, to = input.view, HELPS);
  else if (input.aim) {
    const { aim } = input;
    hero.on = cells.reduce((best, c, i) => w.burns(i) && far(c) < reach && Math.hypot(c.x - aim.x, c.y - aim.y) < (best < 0 ? 3 : Math.hypot(cells[best].x - aim.x, cells[best].y - aim.y)) ? i : best, -1);
    if (far(aim) > 0.2) to = toward(aim);
  } else if (Math.hypot(input.dx, input.dy) > 0.3) hero.on = flame(w, to = Math.atan2(input.dy, input.dx), 4);
  else if (!w.burns(hero.on) || far(cells[hero.on]) > reach) hero.on = flame(w, hero.look, 4);
  if (hero.on >= 0) to = toward(cells[hero.on]);
  const off = Math.atan2(Math.sin(to - hero.look), Math.cos(to - hero.look));
  hero.look += Math.max(-TURNS * dt, Math.min(TURNS * dt, off));
}
/** `stays`: who calls moves the player itself, the jet does not walk to its flame. */
export type Asked = Input & { stays?: boolean };
export function act(w: Blaze, dt: number, input: Asked): void {
  const hero = w.hero!, gifts = hero.held;
  for (const s of ["hurt", "shocked", "fell", "row"] as const) hero[s] += dt;
  for (const id of Object.keys(gifts) as GiftId[]) gifts[id] = Math.max(0, gifts[id]! - dt);
  hero.sprays = false;
  if (hero.back > 0) {
    if ((hero.back -= dt) <= 0) hero.x = w.gate.x, hero.y = w.gate.y, hero.life = 1, hero.water = hero.holds, hero.look = Math.PI / 2;
    return;
  }
  const stunned = hero.shocked < 0.7, own = input.sprays && !input.aim && input.view === undefined && flame(w, input.facing, 4) < 0 ? flame(w, input.facing, 1.3, w.reach + STEP_IN) : -1, held = w.cells[input.aim?.to ?? own] as Cell | undefined;
  let { dx, dy } = input, wants = input.sprays;
  // the flame one asks for is a little too far: there first
  if (wants && held && Math.hypot(held.x - hero.x, held.y - hero.y) > w.reach - 0.6) {
    const d = Math.hypot(held.x - hero.x, held.y - hero.y);
    dx = (held.x - hero.x) / d, dy = (held.y - hero.y) / d, wants = false;
  }
  if (input.stays) dx = dy = 0;
  if (wants && hero.water <= 0 && !hero.dry) hero.dry = true, w.tell("Plus d’eau : suis les flèches jusqu’au puits");
  if (wants && !stunned && hero.water > 0) {
    // the feet stay where they are: what moves is the jet
    hero.sprays = true, dx = dy = 0;
    aims(w, dt, input), spray(w, dt, hero.look);
  } else {
    hero.look = Math.hypot(dx, dy) > 0.05 ? Math.atan2(dy, dx) : input.facing;
    const over = input.aim?.to ?? -1, c = w.cells[over];
    hero.on = c && w.burns(over) && Math.hypot(c.x - hero.x, c.y - hero.y) < w.reach ? over : input.view === undefined ? flame(w, hero.look, 4) : flame(w, input.view, HELPS);
  }
  if (input.wave && hero.power >= 1) {
    hero.power = 0, hero.water = hero.holds, hero.dry = false, w.wave = { x: hero.x, y: hero.y, age: 0, points: 0 };
    w.flashes.push({ kind: "wave", x: hero.x, y: hero.y, z: w.ground(hero.x, hero.y), r: WAVE.reach, age: 0, long: WAVE.takes + 0.35 }), w.tell("Grande vague !");
  }
  const pace = stunned ? 0 : SPEED * w.scale * (w.has("boots") ? 1.35 : 1), to = stroll(w.grid, hero, dx * pace * dt, dy * pace * dt);
  hero.x = to.x, hero.y = to.y;
  // the heat of what burns close by
  let hot = 0;
  for (const c of w.cells) if (c.state === "fire" && Math.abs(c.x - hero.x) < 1.5 && Math.abs(c.y - hero.y) < 1.5) hot += c.fire * Math.max(0, 1.5 - Math.hypot(c.x - hero.x, c.y - hero.y));
  if (hot > 0.1 && !w.has("coat") && !w.has("shield") && !w.has("freeze")) w.harm(Math.min(0.42, hot * 0.2) * dt);
  else if (hero.hurt > 1.5) hero.life = Math.min(1, hero.life + dt * 0.12);
  if (w.wells.some((o) => Math.hypot(o.x - hero.x, o.y - hero.y) < NEAR.well * w.scale)) hero.water = Math.min(hero.holds, hero.water + dt / JET.fills), hero.dry = false;
  for (const s of w.switches) {
    if (s.off) continue;
    s.held = Math.hypot(s.x - hero.x, s.y - hero.y) < NEAR.gift * w.scale ? s.held + dt / THROWS : 0;
    if (s.held >= 1) s.off = true, w.tell("Courant coupé : tu peux arroser");
  }
  for (const g of w.gifts) {
    if (g.away > 0) { g.away -= dt; continue; }
    if (Math.hypot(g.x - hero.x, g.y - hero.y) < NEAR.gift * w.scale) take(w, g);
  }
}

function spray(w: Blaze, dt: number, a: number): void {
  const hero = w.hero!, strong = w.has("jet"), foam = w.has("foam"), { reach } = w, on = w.cells[hero.on] as Cell | undefined;
  // (a thin jet on nothing uses half as much)
  hero.water = Math.max(0, hero.water - dt / JET.lasts * (on ? 1 : 0.5));
  for (const f of w.fuses) if (f.barrel) {
    const d = Math.hypot(f.x - hero.x, f.y - hero.y);
    if (on && Math.hypot(f.x - on.x, f.y - on.y) < SPLASH + 0.5 || d < reach && Math.cos(Math.atan2(f.y - hero.y, f.x - hero.x) - a) > Math.cos(JET.open)) f.barrel.wet = 8;
  }
  for (const c of w.cells) {
    const dx = c.x - hero.x, dy = c.y - hero.y, d = Math.hypot(dx, dy);
    const drowned = !!on && Math.hypot(c.x - on.x, c.y - on.y) < SPLASH;
    if ((d > reach + 0.4 && !drowned) || c.state === "ash" || c.state === "gone") continue;
    const off = Math.atan2(dy, dx) - a;
    if (!drowned && d > 0.8 && Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) > JET.open) continue;
    if (c.is.does === "shock" && !foam && w.switches.some((s) => s.lot === c.lot && !s.off)) {
      // the current comes back along the water; what does not burn there is out of the way
      if (c.state !== "fire") continue;
      if (hero.shocked > 1.6) hero.shocked = 0, w.harm(0.22), w.flashes.push({ kind: "shock", x: hero.x, y: hero.y, z: w.ground(hero.x, hero.y), r: 0.7, age: 0, long: 0.6 }), w.tell("Électrocuté ! Coupe d’abord le disjoncteur (colonne jaune)", true);
      continue;
    }
    if (foam) c.foam = true, c.coals = 0;
    if (c.state === "fire") {
      c.fire -= JET.force * (strong ? 2 : 1) * dt * (c.stuff === "fuel" || c.stuff === "dome" ? 0.75 : 1);
      if (c.fire <= 0) w.quench(c), w.scores(c), c.wet = c.coals > 0 ? 0 : WET;
    } else if (c.coals > 0) {
      // coals ask for water once more
      if ((c.coals -= dt * 14) <= 0) c.coals = 0, c.wet = WET;
    } else c.wet = WET, c.heat = 0;
  }
}

function take(w: Blaze, g: Gift): void {
  const hero = w.hero!, kind = GIFTS[g.id], { gifts } = w.conf;
  w.tell(`${giftName(g.id, w.conf.age)} : ${kind.says}`);
  if (kind.holds) hero.held[g.id] = kind.holds;
  if (g.id === "tank") hero.holds = 2, hero.water = 2;
  if (g.id === "bell") for (const f of w.folk) if (f.state === "calls" || f.state === "follows") f.state = "flees";
  if (g.id === "bomb") drop(w);
  if (g.id === "helper") Object.assign(w.helper, { x: hero.x, y: hero.y, z: w.ground(hero.x, hero.y) + 2.4, on: -1 });
  // the next one is of another kind, somewhere else (one tank is enough)
  const rest = gifts.filter((id) => id !== g.id && !(id === "tank" && hero.holds > 1)), others = w.gifts.filter((o) => o !== g);
  const [at] = w.apart(1, [...others, hero, ...w.wells], w.rng);
  Object.assign(g, { id: rest[Math.floor(w.rng() * rest.length)], away: 16 + w.rng() * 8, ...(at === undefined ? {} : w.placed(at)) });
}
/** Water from above on the thickest of the fire. */
function drop(w: Blaze): void {
  const fires = w.cells.filter((c) => c.state === "fire"), R = 3.6;
  if (!fires.length) return;
  const about = (c: Cell) => fires.reduce((s, o) => s + (Math.hypot(o.x - c.x, o.y - c.y) < R ? o.fire : 0), 0), c = fires.reduce((a, b) => about(b) > about(a) ? b : a);
  w.flashes.push({ kind: "drop", x: c.x, y: c.y, z: c.z, r: R, age: 0, long: 1.1 });
  for (const o of w.cells) if (Math.hypot(o.x - c.x, o.y - c.y) < R && (o.state === "fire" || o.state === "whole")) {
    if (o.state === "fire") w.quench(o);
    o.wet = WET, o.heat = o.coals = 0;
  }
}
