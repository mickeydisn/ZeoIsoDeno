// Audit of the demo-dungeon mini-games: the constants of each loop (imported) and short headless runs with simple bots.
// Command: nice -n 15 deno run -A --no-lock --no-check --config deno.json agent-tools/dungeon/audit/loops.ts
// Output: JSON on stdout, a Loop[] (game, name, constants, measured, unmeasured).
import { deckPack, feastPack, haulPack } from "../../../apps/demo-dungeon/kits.ts";
import { Arena } from "../../../apps/demo-dungeon/web/js/beasts/arena.ts";
import { GROUPS } from "../../../apps/demo-dungeon/web/js/beasts/catalog.ts";
import { FAR, fieldTo, follow, tileAt } from "../../../apps/demo-dungeon/web/js/beasts/field.ts";
import { HERO_LIFE, LEVELS, LIFE } from "../../../apps/demo-dungeon/web/js/beasts/hero.ts";
import { Heist, type Pressed as CityPressed } from "../../../apps/demo-dungeon/web/js/city/heist.ts";
import { LEVELS as CITY, N } from "../../../apps/demo-dungeon/web/js/city/table.ts";
import { DECK_IDS } from "../../../apps/demo-dungeon/web/js/decks/decks.ts";
import { BLOCKS_MOST, type DeckId, SIZES_AT } from "../../../apps/demo-dungeon/web/js/decks/types.ts";
import { deal, fill, KINDS_MOST, PER_DECK, THROWN } from "../../../apps/demo-dungeon/web/js/decks/fill.ts";
import { ArenaGrowing, kitDecksOf } from "../../../apps/demo-dungeon/web/js/decks/ground.ts";
import { completeOf, groundOf } from "../../../apps/demo-dungeon/web/js/decks/needs.ts";
import { LEAST } from "../../../apps/demo-dungeon/web/js/decks/hand.ts";
import { MOST_ARENAS } from "../../../apps/demo-dungeon/web/js/meta/arenas.ts";
import { Parade, COUNTS as FEAST_COUNTS, HARD as FEAST_HARD } from "../../../apps/demo-dungeon/web/js/feast/parade.ts";
import { FEAST_IDS } from "../../../apps/demo-dungeon/web/js/feast/places.ts";
import { feastDrawings, feastStage, growFeast } from "../../../apps/demo-dungeon/web/js/feast/stage.ts";
import { Blaze } from "../../../apps/demo-dungeon/web/js/fire/blaze.ts";
import { COUNTS as FIRE_COUNTS, HARD as FIRE_HARD, JET } from "../../../apps/demo-dungeon/web/js/fire/blazeRules.ts";
import { QUARTER_IDS } from "../../../apps/demo-dungeon/web/js/fire/quarters.ts";
import { drawings, growQuarter, type Kits, quarterStage } from "../../../apps/demo-dungeon/web/js/fire/stage.ts";
import { COST, MADE, MORE as MORE_PAY, SERVED, START } from "../../../apps/demo-dungeon/web/js/foundry/money.ts";
import { linksOf } from "../../../apps/demo-dungeon/web/js/foundry/chain.ts";
import { plantOf } from "../../../apps/demo-dungeon/web/js/foundry/plant.ts";
import { step as foundryStep } from "../../../apps/demo-dungeon/web/js/foundry/run.ts";
import { begin, lay, remove, route } from "../../../apps/demo-dungeon/web/js/foundry/track.ts";
import { RANKS } from "../../../apps/demo-dungeon/web/js/foundry/types.ts";
import { Contest, NIGHT, type Pressed } from "../../../apps/demo-dungeon/web/js/grand/contest.ts";
import { LIMITS } from "../../../apps/demo-dungeon/web/js/grand/limits.ts";
import { about } from "../../../apps/demo-dungeon/web/js/grand/plan.ts";
import { up } from "../../../apps/demo-dungeon/web/js/grand/night.ts";
import { AGES as MAP_AGES, ALL_CARDS, FIRST_SECTORS, NEXT_BY_AGE, SIXTH_BY_AGE } from "../../../apps/demo-dungeon/web/js/linked/core.ts";
import { BOMB, COSTS, HEART, MOST, Rempart, wavesOf, WEAPON_IDS, WEAPONS } from "../../../apps/demo-dungeon/web/js/rempart/rules.ts";
import { BORED, FIGS, FINE, LONGEST, SHORTEST, SICK } from "../../../apps/demo-dungeon/web/js/foyers/loop.ts";
import { bookOf } from "../../../apps/demo-dungeon/web/js/haul/book.ts";
import { HAUL_IDS } from "../../../apps/demo-dungeon/web/js/haul/places.ts";
import { ARMS, COUNTS as HAUL_COUNTS, HARD as HAUL_HARD, type Input, Round } from "../../../apps/demo-dungeon/web/js/haul/round.ts";
import { growHaul, haulDrawings, haulStage } from "../../../apps/demo-dungeon/web/js/haul/stage.ts";
import { Field } from "../../../apps/demo-dungeon/web/js/horde/field.ts";
import { Growing } from "../../../apps/demo-dungeon/web/js/horde/growing.ts";
import { Night } from "../../../apps/demo-dungeon/web/js/horde/night.ts";
import { planOf } from "../../../apps/demo-dungeon/web/js/horde/plan.ts";
import { BLOCKS, HERO, WAVE } from "../../../apps/demo-dungeon/web/js/horde/table.ts";
import { Run } from "../../../apps/demo-dungeon/web/js/metro/run.ts";
import { Line } from "../../../apps/demo-dungeon/web/js/metro/line.ts";
import { AGE_BARS, AGES, BAR, PACE as METRO_PACE } from "../../../apps/demo-dungeon/web/js/metro/score.ts";
import { growOutpost, PEOPLES } from "../../../apps/demo-dungeon/web/js/outpost.ts";
import { packArena, packDungeon, packFeast, packHaul, type Packed, packOutpost, packQuarter } from "../../../apps/demo-dungeon/web/js/pack.ts";
import { COUNTS as SPY_COUNTS, HARD as SPY_HARD, PACE as SPY_PACE, SNEAK } from "../../../apps/demo-dungeon/web/js/stealth/guards.ts";
import { Watch } from "../../../apps/demo-dungeon/web/js/stealth/watch.ts";
import { walk } from "../../../apps/demo-dungeon/web/js/walk.ts";

export interface Loop {
  game: string;
  name: string;
  constants: { label: string; value: string; source: string }[];
  measured: { label: string; value: string; how: string }[];
  unmeasured: string[];
}

const CONFIG = new URL("../../../iso-config", import.meta.url).pathname, KITS = `${CONFIG}/asset-voxel-building-kit`;
const DT = 1 / 30;
const num = (n: number) => String(Math.round(n * 10) / 10).replace(".", ",");
const secs = (n: number) => `${num(n)} s`;
/** "easy a, normal b, hard c", in French. */
const byLevel = (f: (l: "easy" | "normal" | "hard") => string | number) => `facile ${f("easy")}, normal ${f("normal")}, difficile ${f("hard")}`;
const bySize = (f: (s: "small" | "medium" | "large") => string | number) => `petit ${f("small")}, moyen ${f("medium")}, grand ${f("large")}`;

function loop(game: string, name: string): Loop {
  return { game, name, constants: [], measured: [], unmeasured: [] };
}
const fixed = (l: Loop, source: string, ...all: [string, string | number][]) => all.forEach(([label, value]) => l.constants.push({ label, value: String(value), source }));
const told = (l: Loop, label: string, value: string, how: string) => l.measured.push({ label, value, how });
async function tries(l: Loop, what: string, f: () => unknown): Promise<void> {
  try {
    await f();
  } catch (e) {
    l.unmeasured.push(`${what} : la mesure a échoué (${String((e as Error)?.message ?? e).slice(0, 160)}).`);
  }
}

// ---- worlds and bots ----

const kitsHad = new Map<DeckId, Kits>();
async function kitsOf(decks: DeckId[]): Promise<Kits> {
  const all: Kits = {};
  for (const id of decks) Object.assign(all, kitsHad.get(id) ?? kitsHad.set(id, (await deckPack(id, KITS)).kits as Kits).get(id));
  return all;
}
/** As grand_test builds an arena. */
async function builtArena(decks: DeckId[], seed: number, size: "small" | "medium" = "small") {
  const own = new ArenaGrowing({ seed, relief: "gentle", decks, pieces: deal(decks, Object.fromEntries(decks.map((d) => [d, "gold"])), seed) });
  const draw = own.drawings(await kitsOf(decks), 0.0015);
  let n = seed;
  fill(own, () => (n = (n * 48271 + 1) % 2147483647) / 2147483647, draw, size);
  return { own, draw };
}
const packedArena = (a: Awaited<ReturnType<typeof builtArena>>, seed: number): Packed => packArena(a.own.stage(a.draw, true), seed, "medium", a.own.decks).packed;
function book() {
  const rules = [...Deno.readDirSync(`${CONFIG}/game-rules`)].map((f) => f.name).filter((n) => /^age\d+_.*\.json$/.test(n)).sort();
  return bookOf(rules.map((n) => JSON.parse(Deno.readTextFileSync(`${CONFIG}/game-rules/${n}`))));
}

/** haul_test: follows the way, presses where it ends. */
function haulPlays(r: Round): void {
  const still: Input = { dx: 0, dy: 0, held: false, press: false };
  while (!r.won && !r.lost && r.time < 900) {
    const g = r.goal(), hero = r.hero!, input = { ...still };
    if (r.can()) input.held = true;
    else if (g) {
      const w = r.way(g.site, hero), to = w[1] ?? g.site, a = Math.atan2(to.y - hero.y, to.x - hero.x);
      input.dx = Math.cos(a), input.dy = Math.sin(a);
    }
    r.update(DT, input);
  }
}
/** feast_test: from door to door, round the own line, home with ten. */
function feastPlays(p: Parade): void {
  const hero = p.hero!;
  let field = p.toSquare, think = 0;
  while (!p.over) {
    if (--think <= 0) {
      think = 8;
      const g = { ...p.grid, solid: p.grid.solid.slice() };
      for (const f of p.line.slice(6)) g.solid[tileAt(g, f.x, f.y)] = 1;
      g.solid[tileAt(g, hero.x, hero.y)] = 0;
      const left = p.homes.filter((d) => d.folk), here = fieldTo(g, hero.x, hero.y), far = (d: { x: number; y: number }) => here[tileAt(g, d.x, d.y)];
      const to = p.line.length >= 10 || !left.length || p.clock < p.far(hero) / 5 + 5 ? p.square : left.reduce((a, b) => far(b) < far(a) ? b : a);
      field = fieldTo(far(to) < FAR ? g : p.grid, to.x, to.y);
      if (!follow(g, field, hero.x, hero.y)) field = fieldTo(p.grid, to.x, to.y);
    }
    const to = follow(p.grid, field, hero.x, hero.y) ?? p.square, a = Math.atan2(to.y - hero.y, to.x - hero.x);
    p.update(DT, { dx: Math.cos(a), dy: Math.sin(a) });
  }
}
/** grand_test: a player of middle skill. */
function grandPlays(c: Contest, seconds = 600): void {
  let field: Int32Array | null = null, to: { x: number; y: number } = c.hero, low = false, side = 0, was = { x: 0, y: 0 };
  for (let tick = 0; !c.over && tick * DT < seconds; tick++) {
    const { hero } = c, man = c.blaze.hero!, grid = c.grand.made.grid;
    const far = (p: { x: number; y: number }) => Math.hypot(p.x - hero.x, p.y - hero.y);
    const near = c.arena.beasts.find((b) => up(b) && far(b) < 2.4);
    if (tick % 15 === 0) {
      low = c.arena.hero.life < (low ? 70 : 35);
      const heal = low ? c.arena.gifts.filter((g) => g.boost === "life" && g.away <= 0).sort((a, b) => far(a) - far(b))[0] : undefined;
      const fire = c.goals.find((g) => g.id === "fires")?.target;
      const breaker = man.shocked < 6 ? c.blaze.switches.filter((s) => !s.off).sort((a, b) => far(a) - far(b))[0] : undefined;
      const goal = heal ?? breaker ?? (fire && far(fire) < 25 ? fire : c.aim) ?? hero;
      to = goal;
      const spot = about(c.grand, goal, 3)[0] ?? goal;
      field = fieldTo(grid, spot.x, spot.y);
      side = far(was) < 0.3 && far(to) > 2 ? (tick % 30 ? -1.6 : 1.6) : 0, was = { x: hero.x, y: hero.y };
    }
    const next = far(to) < 1.2 || !field || field[tileAt(grid, hero.x, hero.y)] >= FAR ? to : follow(grid, field, hero.x, hero.y) ?? to;
    const hot = c.blaze.cells.find((o) => o.state === "fire" && far(o) < 1.6);
    const a = hot ? Math.atan2(hero.y - hot.y, hero.x - hot.x) : Math.atan2(next.y - hero.y, next.x - hero.x) + side, does = c.button.does, stays = far(to) < 0.4 || does === "water" && man.water > 0;
    const hands = does !== "strike", goes = hot ? 0.6 : stays || !near && tick % 150 < 60 ? 0 : 0.6;
    const input: Pressed = { dx: goes * Math.cos(a), dy: goes * Math.sin(a), held: hands, press: hands ? tick % 8 === 0 : !!near && tick % 12 === 0, dodge: !!near && tick % 50 === 0 };
    c.step(DT, input);
  }
}
/** horde_test: fetches bonuses, drops turrets near the heart, else goes after gems and monsters, away from what is near. */
function hordeBot(n: Night) {
  const g = n.ground, field = new Field(g.solid, g.level, g.walls, (g as unknown as { inner: ConstructorParameters<typeof Field>[3] }).inner, 2), out = new Float32Array(2);
  const street = (): { x: number; y: number } | null => {
    const gate = g.gates[n.waves.gate], l = Math.hypot(gate.x, gate.y) || 1;
    let best: { x: number; y: number } | null = null, least = 1e9;
    for (let y = -14; y <= 14; y++) {
      for (let x = -14; x <= 14; x++) {
        const p = { x: x + 0.5, y: y + 0.5 };
        if (!g.onPath(p.x, p.y) || !g.leads(p.x, p.y) || n.turrets.some((t) => Math.hypot(t.x - p.x, t.y - p.y) < 2)) continue;
        const v = Math.hypot(p.x - gate.x / l * 6, p.y - gate.y / l * 6) + 0.2 * Math.hypot(p.x - n.hero.x, p.y - n.hero.y);
        if (v < least) least = v, best = p;
      }
    }
    return best;
  };
  return (): [number, number] => {
    const { hero, foes, lists: { gems, marks, shots } } = n;
    let to: { x: number; y: number } | null = null, near = 1e9;
    if (n.carried) {
      to = street();
      if (to && Math.hypot(to.x - hero.x, to.y - hero.y) < 0.7) n.act();
    }
    for (const p of to ? [] : n.pickups) {
      const d = Math.hypot(p.x - hero.x, p.y - hero.y);
      if (n.carried && (p.kind === "arrow" || p.kind === "fire")) continue;
      if (d < near) near = d, to = p;
    }
    if (!to) {
      for (let i = 0; i < gems.left.length; i++) {
        const d = Math.hypot(gems.at.x[i] - hero.x, gems.at.y[i] - hero.y);
        if (gems.left[i] > 0 && !gems.at.flies[i] && d < near && Math.hypot(gems.at.x[i], gems.at.y[i]) < 19) near = d, to = { x: gems.at.x[i], y: gems.at.y[i] };
      }
    }
    const prey = foes.nearest(hero.x, hero.y, 30);
    if (!to && prey >= 0) to = { x: foes.x[prey], y: foes.y[prey] };
    let wx = 0, wy = 0;
    if (to && g.tile(to.x, to.y) >= 0 && Math.hypot(to.x - hero.x, to.y - hero.y) > 0.4) field.spread(g.tile(to.x, to.y)), field.lead(hero.x, hero.y, to.x, to.y, out), [wx, wy] = out;
    let best = -1e9, way: [number, number] = [0, 0];
    for (let k = 0; k <= 16; k++) {
      const c = k < 16 ? Math.cos(k * Math.PI / 8) : 0, s = k < 16 ? Math.sin(k * Math.PI / 8) : 0, x = hero.x + c * 1.5, y = hero.y + s * 1.5;
      if (k < 16 && !g.step(hero.x, hero.y, hero.x + c * 0.7, hero.y + s * 0.7)) continue;
      let v = 2 * (c * wx + s * wy);
      for (let m = foes.about(x, y, 2) - 1; m >= 0; m--) v -= 0.5 / (0.3 + Math.hypot(foes.x[foes.found[m]] - x, foes.y[foes.found[m]] - y));
      for (let i = 0; i < marks.left.length; i++) if (marks.left[i] > 0 && Math.hypot(marks.at.x[i] - x, marks.at.y[i] - y) < marks.at.r[i] + 0.6) v -= 6;
      for (let i = 0; i < shots.left.length; i++) if (shots.left[i] > 0 && Math.hypot(shots.at.x[i] + shots.at.vx[i] * 0.2 - x, shots.at.y[i] + shots.at.vy[i] * 0.2 - y) < 1) v -= 2;
      if (v > best) best = v, way = [c, s];
    }
    return way;
  };
}

// ---- the games ----

async function dungeon(): Promise<Loop> {
  const l = loop("dungeon", "Donjon");
  fixed(l, "beasts/hero.ts", ["Vie du héros", HERO_LIFE], ["Vie des bêtes (normal)", `chasseur ${LIFE.hunter}, brute ${LIFE.brute}, lanceur ${LIFE.caster}, boss ${LIFE.boss}`], ["Dégâts subis par niveau", byLevel((v) => `x${num(LEVELS[v].harm)}`)], ["Vie des bêtes par niveau", byLevel((v) => `x${num(LEVELS[v].life)}`)]);
  fixed(l, "beasts/catalog.ts", ["Bêtes au camp, par taille", bySize((s) => GROUPS.camp[s].flat().length)]);
  await tries(l, "Combat du bot", () => {
    for (const [id, seed] of [["camp", 3], ["barrows", 7]] as const) {
      const p = packDungeon({ id, seed, size: "small", relief: "gentle" }), w = new Arena(p);
      let at = { x: p.start.x, y: p.start.y }, field: ReturnType<typeof fieldTo> | null = null, foe: Arena["beasts"][number] | null = null, t = 0, tick = 0;
      for (; t < 240 && !w.won && !w.hero.dead; t += DT, tick++) {
        const far = (b: { x: number; y: number }) => Math.hypot(b.x - at.x, b.y - at.y);
        if (tick % 15 === 0 || !foe || foe.life <= 0) {
          foe = w.beasts.filter((b) => b.life > 0 && b.state !== "away" && !b.shut).sort((a, b) => far(a) - far(b))[0] ?? null;
          field = foe ? fieldTo(p.grid, foe.x, foe.y) : null;
        }
        let dx = 0, dy = 0;
        if (foe && far(foe) > 1.4) {
          const to = follow(p.grid, field!, at.x, at.y) ?? foe, a = Math.atan2(to.y - at.y, to.x - at.x);
          dx = Math.cos(a) * 4.2 * DT, dy = Math.sin(a) * 4.2 * DT;
        }
        const was = at;
        at = walk(p.grid, at, dx, dy);
        const heading = foe ? Math.atan2(foe.y - at.y, foe.x - at.x) : 0;
        w.hold(!!foe && far(foe) < 2.4, !!foe && far(foe) < 2.4 && tick % 12 === 0, heading, DT, foe);
        w.update(DT, { x: at.x, y: at.y, z: 0, vx: (at.x - was.x) / DT, vy: (at.y - was.y) / DT });
        w.taken();
      }
      const killed = w.beasts.filter((b) => b.life <= 0).length;
      told(l, `${id}, graine ${seed}, petit, normal`, `${w.won ? "gagné" : w.hero.dead ? "mort" : "ni gagné ni perdu"} à ${secs(t)}, ${killed} bêtes abattues sur ${w.beasts.length}`, "Bot : va à 4,2 cases/s sur la bête la plus proche, frappe à moins de 2,4 cases, n'esquive jamais, ignore les sceaux et les cadeaux ; coupé à 240 s.");
    }
  });
  l.unmeasured.push("Temps de défaite sans jouer : un joueur immobile à l'entrée n'est pas attaqué, il n'y a pas de chronomètre.");
  return l;
}

async function mission(): Promise<Loop> {
  const l = loop("mission", "Mission d'infiltration");
  fixed(l, "stealth/guards.ts", ["Animaux gardiens, par taille", bySize((s) => SPY_COUNTS[s].guards)], ["Tourelles", bySize((s) => SPY_COUNTS[s].turrets)], ["Choses à prendre", bySize((s) => SPY_COUNTS[s].loot)], ["Vies par niveau", byLevel((v) => SPY_HARD[v].lives)], ["Allure debout / accroupi (cases/s)", `${num(SPY_PACE)} / ${num(SNEAK)}`]);
  fixed(l, "outpost.ts", ["Lieux de mission", PEOPLES.length]);
  await tries(l, "Bot d'infiltration", () => {
    for (const people of [PEOPLES[0], PEOPLES[4]]) {
      const p = packOutpost([...growOutpost(people, 5, "small", "flat")].at(-1)!, 5, "small").packed;
      const w = new Watch({ ...p, mission: p.mission! }, "normal", true);
      for (const sneaks of [false, true]) {
        w.enter();
        let field: ReturnType<typeof fieldTo> | null = null, aim: { x: number; y: number } | null = null, t = 0;
        for (let tick = 0; t < 240 && !w.won && !w.dead; t += DT, tick++) {
          const hero = w.hero!;
          if (tick % 15 === 0) {
            const far = (a: { x: number; y: number }) => Math.hypot(a.x - hero.x, a.y - hero.y);
            aim = w.loot.filter((o) => o.got < 1).sort((a, b) => far(a) - far(b))[0] ?? p.start;
            field = fieldTo(w.grid, aim.x, aim.y);
          }
          const to = follow(w.grid, field!, hero.x, hero.y) ?? aim!, d = Math.hypot(to.x - hero.x, to.y - hero.y), a = Math.atan2(to.y - hero.y, to.x - hero.x);
          w.update(DT, { dx: d > 0.15 ? Math.cos(a) : 0, dy: d > 0.15 ? Math.sin(a) : 0, sneaks, throws: false });
        }
        told(l, `${people}, petit, normal, ${sneaks ? "accroupi" : "debout"}`, `${w.won ? "gagné" : w.dead ? "perdu" : "ni gagné ni perdu"} à ${secs(t)}, ${w.alarms} alarmes, ${w.loot.filter((o) => o.got >= 1).length}/${w.loot.length} prises`, `Bot : va tout droit (par le chemin le plus court) à la chose la plus proche puis à la porte, ${sneaks ? "toujours accroupi" : "toujours debout"}, sans éviter les gardiens ni lancer de caillou ; coupé à 240 s.`);
      }
    }
  });
  l.unmeasured.push("Temps de défaite sans jouer : à la porte personne ne repère le joueur (vérifié par stealth_test), il n'y a pas de chronomètre.");
  return l;
}

async function fire(): Promise<Loop> {
  const l = loop("fire", "Incendie");
  fixed(l, "fire/blazeRules.ts", ["Feux au départ", bySize((s) => FIRE_COUNTS[s].fires)], ["Départs de feu ensuite", bySize((s) => FIRE_COUNTS[s].later)], ["Puits", bySize((s) => FIRE_COUNTS[s].wells)], ["Habitants à sauver", bySize((s) => FIRE_COUNTS[s].people)], ["Vies par niveau", byLevel((v) => FIRE_HARD[v].lives)], ["Vitesse de propagation", byLevel((v) => `x${num(FIRE_HARD[v].spread)}`)], ["Réserve de la lance (s d'eau)", JET.lasts]);
  fixed(l, "fire/quarters.ts", ["Quartiers", QUARTER_IDS.length]);
  for (const id of [QUARTER_IDS[0], QUARTER_IDS[3]]) {
    await tries(l, `Quartier ${id}`, async () => {
      const kits = (await deckPack(id as DeckId, KITS)).kits as Kits;
      for (const seed of [5, 9]) {
        const last = [...growQuarter(id, seed, "small", "rough")].at(-1)!;
        const b = new Blaze(packQuarter(id, quarterStage(id, seed, last, drawings(id, kits)), seed, "small").packed, "normal");
        b.enter();
        let t = 0;
        for (; t < 900 && !b.won && !b.dead; t += DT) b.update(DT, { dx: 0, dy: 0, sprays: false, facing: 0 });
        told(l, `${id}, graine ${seed}, sans jouer`, b.dead ? `perdu à ${secs(t)}` : b.won ? `gagné à ${secs(t)}` : "pas perdu en 900 s", "Le joueur reste à l'entrée et n'arrose pas (petit quartier, normal).");
        b.enter();
        let field: ReturnType<typeof fieldTo> | null = null, aim: { x: number; y: number } | null = null, refill = false;
        for (let tick = 0, s = 0; s < 400 && !b.won && !b.dead; s += DT, tick++) {
          t = s + DT;
          const h = b.hero!, far = (a: { x: number; y: number }) => Math.hypot(a.x - h.x, a.y - h.y);
          if (tick % 15 === 0) {
            refill = refill ? h.water < 0.95 : h.water < 0.05;
            aim = (refill ? [...b.wells] : b.cells.filter((c) => c.state === "fire")).sort((a, c) => far(a) - far(c))[0] ?? b.gate;
            field = fieldTo(b.grid, aim.x, aim.y);
          }
          const near = far(aim!) < (refill ? 0.9 : 3.4), to = follow(b.grid, field!, h.x, h.y) ?? aim!, a = Math.atan2(to.y - h.y, to.x - h.x);
          b.update(DT, { dx: near ? 0 : Math.cos(a), dy: near ? 0 : Math.sin(a), sprays: !refill && far(aim!) < 4, facing: Math.atan2(aim!.y - h.y, aim!.x - h.x) });
        }
        told(l, `${id}, graine ${seed}, bot`, `${b.won ? "gagné" : b.dead ? "perdu" : "ni gagné ni perdu"} à ${secs(t)}`, "Bot : va au feu le plus proche et l'arrose de près, retourne au puits quand la lance est vide ; ne cherche ni les habitants, ni les disjoncteurs, ni les cadeaux ; coupé à 400 s.");
      }
    });
  }
  return l;
}

async function feast(): Promise<Loop> {
  const l = loop("feast", "Fête");
  fixed(l, "feast/parade.ts", ["Durée (s)", bySize((s) => FEAST_COUNTS[s].time)], ["Cachés à trouver", bySize((s) => FEAST_COUNTS[s].shy)], ["Cadeaux", bySize((s) => FEAST_COUNTS[s].gifts)], ["Part des invités à ramener", byLevel((v) => `${Math.round(FEAST_HARD[v].share * 100)} %`)], ["Grincheux", byLevel((v) => FEAST_HARD[v].grumps)]);
  fixed(l, "feast/places.ts", ["Quartiers", FEAST_IDS.length]);
  for (const id of ["feast1", "feast3"] as const) {
    await tries(l, `Quartier ${id}`, async () => {
      const draw = feastDrawings(id, (await feastPack(id, KITS)).kits as Kits);
      for (const seed of [3, 5]) {
        const p = new Parade(packFeast(id, feastStage(id, seed, growFeast(id, seed, "small", "rough").at(-1)!, draw), seed, "small").packed, "normal");
        p.enter();
        let t = 0;
        for (; t < 400 && !p.over; t += DT) p.update(DT, { dx: 0, dy: 0 });
        told(l, `${id}, graine ${seed}, sans jouer`, p.lost ? `perdu à ${secs(t)}` : `pas perdu à ${secs(t)}`, "Le joueur reste sur la place (petit quartier, normal).");
        p.enter();
        feastPlays(p);
        told(l, `${id}, graine ${seed}, bot`, `${p.won ? "gagné" : "perdu"} à ${secs(p.time)}, ${p.guests} invités pour ${p.goal} demandés`, "Bot de feast_test : va de porte en porte en contournant sa file, rentre à la place avec dix invités ou quand le temps presse.");
      }
    });
  }
  return l;
}

async function haul(): Promise<Loop> {
  const l = loop("haul", "Livraison chrono");
  fixed(l, "haul/round.ts", ["Livraisons pour gagner", bySize((s) => HAUL_COUNTS[s].goal)], ["Temps accordé (x le trajet idéal)", byLevel((v) => num(HAUL_HARD[v].times))], ["Secondes au départ", byLevel((v) => HAUL_HARD[v].more)], ["Maximum au chrono (s)", byLevel((v) => HAUL_HARD[v].most)], ["Colis dans les bras", ARMS]);
  fixed(l, "haul/places.ts", ["Cartes", HAUL_IDS.length]);
  for (const id of [HAUL_IDS[0], HAUL_IDS[3]]) {
    await tries(l, `Carte ${id}`, async () => {
      const { kits, book } = await haulPack(id, KITS, `${CONFIG}/game-rules`);
      const made = packHaul(id, haulStage(id, 3, growHaul(id, 3, "small", "rough").at(-1)!, haulDrawings(id, kits as Kits)), 3, "small", book).packed;
      for (const level of ["normal", "hard"] as const) {
        const r = new Round(made, level);
        r.enter();
        let t = 0;
        for (; t < 400 && !r.lost; t += DT) r.update(DT, { dx: 0, dy: 0, held: false, press: false });
        if (level === "normal") told(l, `${id}, sans jouer`, r.lost ? `perdu à ${secs(t)}` : "pas perdu en 400 s", "Le joueur reste à la porte (graine 3, petite carte, normal).");
        r.enter();
        haulPlays(r);
        told(l, `${id}, bot, ${level === "hard" ? "difficile" : "normal"}`, `${r.won ? "gagné" : "perdu"} à ${secs(r.time)}, ${r.done}/${r.count.goal} livraisons`, "Bot de haul_test : suit le chemin indiqué sans jamais s'arrêter et appuie au bout.");
      }
    });
  }
  return l;
}

async function city(): Promise<Loop> {
  const l = loop("city", "Les Mauvais Coups");
  fixed(l, "city/table.ts", ["Somme à mettre à l'abri", byLevel((v) => CITY[v].goal)], ["Arrestations permises", byLevel((v) => CITY[v].arrests)], ["Gendarmes au départ", byLevel((v) => CITY[v].gendarmes)], ["Allure marche / course (cases/s)", `${num(N.walk)} / ${num(N.run)}`], ["Contenance du sac (poids)", N.bag], ["Prime du grand coup", N.prize]);
  await tries(l, "Nuit du bot", async () => {
    const map = packedArena(await builtArena(["barrows", "reed_fishers", "fire6", "haul6", "feast3"], 7), 7), step = 1 / 20;
    for (const seed of [1, 3]) {
      const h = new Heist(map, "normal", seed);
      for (let t = 0; t < 300 && !h.over; t += step) h.step(step, { dx: 0, dy: 0, press: false });
      told(l, `graine ${seed}, sans jouer, 5 min`, h.over ? `partie ${h.over === "won" ? "gagnée" : "perdue"}` : `rien ne se passe de perdant, ${h.arrests} arrestation(s)`, "Le voleur reste immobile 300 s (normal).");
      const b = new Heist(map, "normal", seed);
      let field: ReturnType<typeof fieldTo> | null = null, aim: { x: number; y: number } | null = null, t = 0;
      for (let tick = 0; t < 300 && !b.over; t += step, tick++) {
        if (b.choice) {
          b.pick(b.choice[0].id);
          continue;
        }
        const hero = b.hero, far = (a: { x: number; y: number }) => Math.hypot(a.x - hero.x, a.y - hero.y), stores = b.load > 0.6;
        const input: CityPressed = { dx: 0, dy: 0, press: false };
        const lock = b.lock;
        if (lock) input.press = (lock.needle - lock.at + 1) % 1 < lock.width;
        else {
          if (tick % 10 === 0) {
            aim = (stores ? [...b.stashes] : b.targets.filter((o) => o.ready && !o.someone)).sort((x, y) => far(x) - far(y))[0] ?? null;
            field = aim ? fieldTo(map.grid, aim.x, aim.y) : null;
          }
          if (aim && far(aim) > 1) {
            const to = follow(map.grid, field!, hero.x, hero.y) ?? aim, a = Math.atan2(to.y - hero.y, to.x - hero.x);
            input.dx = Math.cos(a), input.dy = Math.sin(a);
          } else if (aim && tick % 20 === 0) input.press = true;
        }
        b.step(step, input);
      }
      told(l, `graine ${seed}, bot`, `${b.banked} mis à l'abri (objectif ${CITY.normal.goal}), ${b.arrests} arrestation(s) en ${secs(t)}${b.over === "lost" ? ", perdu" : ""}`, "Bot : va à la cible libre la plus proche, réussit la serrure au bon moment, range à la planque quand le sac dépasse 60 % ; ne se cache pas et ne fuit pas ; coupé à 300 s.");
    }
  });
  l.unmeasured.push("Temps pour gagner : la victoire demande le grand coup (coffre porté), que le bot ne sait pas faire.");
  return l;
}

async function builder(): Promise<Loop> {
  const l = loop("arena", "Mes arènes");
  fixed(l, "decks/types.ts", ["Bâtiments à partir desquels l'arène est petite / moyenne / grande", `${SIZES_AT.small} / ${SIZES_AT.medium} / ${SIZES_AT.large}`], ["Blocs au plus", BLOCKS_MOST]);
  fixed(l, "decks/fill.ts", ["Sortes de blocs au plus", KINDS_MOST], ["Sortes par paquet au plus", PER_DECK], ["Blocs d'une arène remplie seule", bySize((s) => THROWN[s])]);
  fixed(l, "decks/decks.ts", ["Paquets", DECK_IDS.length]);
  fixed(l, "decks/hand.ts", ["Bâtiments minimum pour jouer", LEAST]);
  fixed(l, "meta/arenas.ts", ["Arènes gardées au plus", MOST_ARENAS]);
  await tries(l, "Remplissage automatique", async () => {
    for (const [size, seed] of [["small", 7], ["small", 9], ["medium", 7]] as const) {
      const a = await builtArena(["barrows", "reed_fishers", "fire1"], seed, size);
      const ok = completeOf(groundOf(a.own.stage(a.draw), a.own.decks));
      told(l, `${size === "small" ? "petite" : "moyenne"}, graine ${seed}`, `${a.own.blocks.length} blocs, ${ok ? "arène complète" : "arène incomplète"}`, "Remplissage automatique (fill) de trois paquets, sans choix humain.");
    }
  });
  l.unmeasured.push("Temps de construction par un joueur : il dépend de ses choix et de ses gestes, aucun bot ne le représente.", "Pas de défaite : la construction n'a ni chronomètre ni vies.");
  return l;
}

async function grand(): Promise<Loop> {
  const l = loop("grand", "La Grande Arène");
  fixed(l, "grand/contest.ts", ["Durée de la nuit (s)", `${NIGHT.least} + ${NIGHT.block} par bloc, au plus ${NIGHT.most}`], ["Secondes en plus avec le coffre", NIGHT.vault]);
  fixed(l, "grand/limits.ts", ["Monstres éveillés au plus (petite arène)", LIMITS.monsters], ["Maisons en feu au plus", LIMITS.fires], ["Demandes proches au plus", LIMITS.asking], ["Commandes au plus", LIMITS.orders]);
  await tries(l, "Nuits du bot", async () => {
    const rules = book();
    for (const [decks, seed] of [[["barrows", "fire1", "haul4", "feast1"], 7], [["reed_fishers", "haul6", "fire6"], 8]] as [DeckId[], number][]) {
      const map = packedArena(await builtArena(decks, seed), seed);
      for (const plays of [false, true]) {
        const c = new Contest(map, "normal", map.seed, rules);
        if (plays) grandPlays(c);
        else for (let t = 0; t < 600 && !c.over; t += DT) c.step(DT, { dx: 0, dy: 0, held: false, press: false });
        const sum = c.sum(), share = sum.goals.reduce((s, g) => s + g.share, 0) / Math.max(1, sum.goals.length);
        told(l, `arène ${seed}, ${plays ? "bot" : "sans jouer"}`, `${c.over === "won" ? "gagné" : c.over === "lost" ? "perdu" : "pas fini"} à ${secs(c.time)}, objectifs à ${Math.round(share * 100)} %`, plays ? "Bot de grand_test : joueur « moyen » à 0,6 de son allure, qui s'arrête 2 s sur 5, suit la flèche, éteint les feux, se soigne, frappe et esquive ; normal." : "Le héros reste immobile (normal).");
      }
    }
  });
  return l;
}

async function horde(): Promise<Loop> {
  const l = loop("horde", "La Horde");
  fixed(l, "horde/table.ts", ["Vie du héros", HERO.life], ["Allure (cases/s)", HERO.speed], ["Durée d'une vague (s)", WAVE.long], ["Calme entre deux vagues (s)", WAVE.calm], ["Monstres au départ", WAVE.first], ["Blocs de ville au plus", BLOCKS]);
  await tries(l, "Nuits du bot", async () => {
    for (const seed of [3]) {
      for (const plays of [false, true]) {
        const plan = planOf(seed), town = new Growing(plan, await kitsOf(kitDecksOf(plan.decks) as DeckId[])), n = new Night(plan, town.heart, town.stands().land, seed, "normal"), bot = hordeBot(n);
        n.striking = true;
        let way: [number, number] = [0, 0];
        const until = Date.now() + 20000;
        for (let k = 0; k < 500 / DT && !n.over && Date.now() < until; k++) {
          if (plays && k % 4 === 0) way = bot();
          if (n.wants) {
            const got = town.grow();
            if (got) n.raise(got.cells, got.land, got.target);
            else n.drop();
          }
          n.step(DT, ...way), n.events.length = 0;
          // « Prêt » after a big wave
          if ((n as unknown as { hold: boolean }).hold) n.ready();
        }
        told(l, `graine ${seed}, ${plays ? "bot" : "sans jouer"}`, `${n.over === "won" ? "gagné" : n.over === "lost" ? "perdu" : "pas fini"} à ${secs(n.time)}`, plays ? "Bot de horde_test : va aux bonus, pose les tourelles près du cœur, ramasse les gemmes, s'écarte des monstres, dit « Prêt » aussitôt ; coupé à 500 s de jeu." : "Le héros reste immobile et se bat à la lame automatique ; « Prêt » dit aussitôt (normal).");
      }
    }
  });
  return l;
}

async function metro(): Promise<Loop> {
  const l = loop("metro", "Dernier métro");
  fixed(l, "metro/score.ts", ["Tempo de départ (bpm)", byLevel((v) => METRO_PACE[v].bpm)], ["Tempo maximum (bpm)", byLevel((v) => METRO_PACE[v].most)], ["Bpm en plus à chaque âge", byLevel((v) => METRO_PACE[v].more)], ["Âges traversés en boucle", AGES.join(", ")], ["Mesures par âge", `${AGE_BARS} de ${BAR} temps`]);
  await tries(l, "Courses", () => {
    for (const seed of [1, 2]) {
      const still = new Run(seed, "normal");
      while (!still.over && still.time < 300) still.step(1 / 60);
      told(l, `graine ${seed}, sans jouer`, still.over ? `fin à ${secs(still.time)}` : "pas fini en 300 s", "Aucun geste (normal).");
      for (const late of [0, 0.12]) {
        const r = new Run(seed, "normal"), line = new Line(seed, "normal"), beats = 96 * BAR;
        const ways = Array.from({ length: 96 }, (_, n) => line.piece(n).way).flat();
        const to = (beat: number) => {
          while (r.beat < beat && !r.over) r.step(1 / 120);
        };
        for (const w of ways) to(w.at + late), r.act(w.act);
        to(beats);
        told(l, `graine ${seed}, bot${late ? " en retard" : ""}`, `${r.over ? "fin" : "toujours en course"} à ${secs(r.time)}, ${r.coins} pièces, score ${Math.round(r.score)}`, `Bot de metro_test : fait le geste prévu par la ligne${late ? `, ${num(late)} temps en retard` : " pile sur le temps"} ; course arrêtée après 96 mesures.`);
      }
    }
  });
  l.unmeasured.push("Pas de victoire : la course est sans fin, seul le score compte.");
  return l;
}

async function foundry(): Promise<Loop> {
  const l = loop("foundry", "La Fonderie");
  fixed(l, "foundry/money.ts", ["Argent au départ", START], ["Gain par chose fabriquée", MADE], ["Prime de commande servie", `${SERVED}, +${MORE_PAY} par commande déjà servie`], ["Prix d'un tapis (par case)", COST.belt], ["Prix d'une glissade / plongeon / grande boucle", `${COST.slide} / ${COST.dive} / ${COST.bigloop}`]);
  fixed(l, "foundry/types.ts", ["Rangs de commandes", RANKS]);
  await tries(l, "Première commande", async () => {
    const rules = book();
    for (const seed of [7, 9]) {
      const packed = packedArena(await builtArena(["barrows", "fire1", "haul4", "feast1"], seed, "medium"), seed);
      const p = plantOf(packed.grid, packed.arena!, rules, seed, 0), o = p.orders[0];
      if (!o) throw new Error("aucune commande");
      const asked = linksOf(p, o).length;
      let laid = 0;
      for (const door of o.ports.filter((i) => !p.ports[i].out)) {
        const want = p.ports[door].wants;
        if (!want || want === "any") continue;
        const source = o.ports.find((i) => p.ports[i].out && p.ports[i].gives!.item === want.item && !p.tracks.some((t) => "port" in t.from && t.from.port === i));
        if (source === undefined) continue;
        const t = begin(p, { port: source });
        if (typeof t === "string") continue;
        const way = route(p, t, p.ports[door].cell);
        if (typeof way !== "string" && lay(p, t, way) === "" && t.to) laid++;
        else remove(p, t);
      }
      let t = 0;
      for (; t < 600 && o.state !== "done"; t += 0.1) foundryStep(p, 0.1);
      told(l, `arène ${seed}, première commande`, `${p.orders.length} commandes ; ${asked} liaisons demandées, ${laid} posées ; ${o.state === "done" ? `servie en ${secs(t)}` : `non servie en 600 s${p.tracks.some((k) => k.stuck) ? ` (« ${[...new Set(p.tracks.map((k) => k.stuck).filter(Boolean))].join(" ; ")} »)` : ""}`}`, "Bot : relie chaque porte à sa source par le plus court tapis droit, sans station ni figure ; temps de simulation seul, sans le temps de pose.");
    }
  });
  l.unmeasured.push("Temps de conception des voies par un joueur : aucun bot ne le représente.", "Pas de défaite : ni chronomètre ni vies.");
  return l;
}

function bigmap(): Loop {
  const l = loop("bigmap", "La Grande Carte");
  fixed(l, "linked/core.ts", ["Cartes", ALL_CARDS.length], ["Âges", MAP_AGES], ["Secteurs par âge (puis un de plus)", FIRST_SECTORS], ["Science qui ouvre ce secteur de plus, âge 1 à 7", SIXTH_BY_AGE.join(", ")], ["Science qui ouvre l’âge suivant, âge 1 à 7", NEXT_BY_AGE.join(", ")]);
  l.unmeasured.push("Pas de temps ni de défaite : la carte est une somme ; son équilibre est vérifié par dungeon/linkedBalance.ts.");
  return l;
}
function rempart(): Loop {
  const l = loop("rempart", "Le Rempart");
  fixed(l, "rempart/rules.ts", ["Récolte au départ", COSTS.start], ["Gain par vague tenue / monstre", `${COSTS.wave} / ${COSTS.kill}`], ["Prix voie (par case) / wagon / garde", `${COSTS.rail} / ${COSTS.wagon} / ${COSTS.guard}`], ["Armes et leur prix", WEAPON_IDS.map((w) => `${WEAPONS[w].name} ${WEAPONS[w].cost}`).join(", ")], ["Au plus : tourelles, wagons, gardes", `${MOST.turrets}, ${MOST.wagons}, ${MOST.guards}`], ["Dégâts d’un wagon-bombe", BOMB.harm], ["Vie du lieu", HEART.life], ["Monstres par vague, âge 1", wavesOf(1).map((w) => w.foes.length).join(", ")], ["Monstres par vague, âge 7", wavesOf(7).map((w) => w.foes.length).join(", ")]);
  const idle = new Rempart({ x: -30, y: -30, w: 60, h: 60, level: new Int16Array(3600), solid: new Uint8Array(3600) }, 3);
  for (let t = 0; t < 600 && !idle.over; t += DT) idle.running || idle.ready(), idle.step(DT);
  told(l, "Sans rien faire", `${idle.over === "lost" ? "perdu" : "pas perdu"} après ${secs(idle.time)}, ${idle.held} vague(s) tenue(s)`, "Terrain plat, aucune défense, vagues enchaînées.");
  l.unmeasured.push("Temps de pose des tourelles et des voies par un joueur.");
  return l;
}
function foyers(): Loop {
  const l = loop("foyers", "Les Foyers");
  fixed(l, "foyers/loop.ts", ["Longueur d’une boucle (cases)", `${SHORTEST} à ${LONGEST}`], ["Sensations : ennui sous / bien dès / malade dès", `${num(BORED)} / ${num(FINE)} / ${num(SICK)}`], ["Figures", Object.values(FIGS).map((f) => f.name).join(", ")]);
  l.unmeasured.push("Pas de défaite ni de chronomètre : on dessine jusqu’à ce que le quartier aime.");
  return l;
}
export async function loops(): Promise<Loop[]> {
  const all: Loop[] = [];
  for (const game of [dungeon, mission, fire, feast, haul, city, builder, grand, horde, metro, foundry, bigmap, rempart, foyers]) {
    const from = Date.now();
    all.push(await game());
    console.error(`${game.name}: ${Date.now() - from} ms`);
  }
  return all;
}

if (import.meta.main) console.log(JSON.stringify(await loops(), null, 1));
