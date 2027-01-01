// Can the three linked games (Rempart, Foyers, Fonderie) be won on real sector arenas at each age? Scripted honest players.
// Command: deno run -A --no-lock --no-check --config deno.json agent-tools/dungeon/audit/linkedPlay.ts [rempart|foyers|fonderie] [age]
// Output: one line per case (age, cards, seed, stars), then the list of failures. Nothing is written.
import { deckPack, foundryPack } from "../../../apps/demo-dungeon/kits.ts";
const J = "../../../apps/demo-dungeon/web/js/";
const load_ = (f: string) => import(J + f);
const [{ ArenaGrowing, kitDecksOf }, { fill, goalOf }, { mostOf }, core, { packArena }, R, F, T, { plantOf }, S, K, { step }, Ch, { route, lay }, { cash, COST, costOf }, { unmet }, { rideOf }, { SAFE }, { STATIONS }] = await Promise.all(
  ["decks/ground.ts", "decks/fill.ts", "decks/types.ts", "linked/core.ts", "pack.ts", "rempart/rules.ts", "foyers/loop.ts", "foyers/town.ts", "foundry/plant.ts", "foundry/sector.ts", "foundry/track.ts", "foundry/run.ts", "foundry/chain.ts", "foundry/route.ts", "foundry/money.ts", "foundry/needs.ts", "foundry/ride.ts", "foundry/speed.ts", "foundry/types.ts"].map(load_));
const ROOT = new URL("../../../", import.meta.url).pathname, KITS = `${ROOT}iso-config/asset-voxel-building-kit`;
const packs = new Map<string, any>();

/** The arena grown as arenaWorker.ts does it for a played one. */
async function grow(save: any, full: boolean) {
  const kits: any = {};
  for (const id of kitDecksOf(save.decks)) Object.assign(kits, (packs.get(id) ?? packs.set(id, await deckPack(id, KITS)).get(id)).kits);
  const a = new ArenaGrowing(save), draw = a.drawings(kits, 0.0015);
  let s = save.seed + 7919;
  fill(a, () => (s = (s * 48271) % 2147483647) / 2147483647, draw, Math.min(mostOf(save.most), goalOf(save.size, !full)), mostOf(save.most));
  return packArena(a.stage(draw, true), a.seed, "medium", a.decks).packed;
}

// ---- Le Rempart: turrets where most of the announced ways pass, each served by a line from the harvest place.
function defend(land: any, seed: number, age: number, v: { weapons: string[]; per: number; near: number; guards: number }) {
  const r = new R.Rempart(land, seed, 2, age) as any, seen = new Map<string, number>(), k = (x: number, y: number) => `${x},${y}`;
  const ways = () => {
    for (let [x, y] of r.warned) for (let n = 0; n < 80; n++) {
      const here = r.way[r.cell(x, y)];
      seen.set(k(x, y), (seen.get(k(x, y)) ?? 0) + 1 / (1 + v.near * here));
      const next = [[1, 0, 1, 4], [0, 1, 2, 8], [-1, 0, 4, 1], [0, -1, 8, 2]].find(([dx, dy, b, c]) => r.way[r.cell(x + dx, y + dy)] < here && r.passes(x, y, dx, dy, b, c));
      if (!next) break;
      x += next[0], y += next[1];
    }
  };
  /** The shortest new rail to a tile beside (tx, ty): from the end of a line, or a new line. */
  const rail = (tx: number, ty: number) => {
    const beside = (x: number, y: number) => Math.abs(x - tx) <= 1 && Math.abs(y - ty) <= 1 && (x !== tx || y !== ty);
    if (r.tracks.some((t: any) => t.path.length > 1 && t.path.some(([x, y]: number[]) => beside(x, y)))) return { track: 0, cells: [] as number[][], cost: 0 };
    const starts = r.tracks.map((t: any, i: number) => ({ i, at: t.path.at(-1) }));
    if (r.tracks.length < R.MOST.wagons) for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (r.begins(x, y) && r.trackAt(x, y) < 0) starts.push({ i: -1, at: [x, y] });
    const q: any[] = starts.filter((s: any) => s.i >= 0 || !r.turrets.some((u: any) => u.x === s.at[0] && u.y === s.at[1])).map((s: any) => ({ track: s.i, x: s.at[0], y: s.at[1], cells: s.i < 0 ? [s.at] : [] })), had = new Set<string>(q.map((n) => k(n.x, n.y)));
    for (let i = 0; i < q.length; i++) {
      const n = q[i];
      if (beside(n.x, n.y) && (n.track >= 0 || n.cells.length > 1)) return { track: n.track, cells: n.cells, cost: n.cells.length * R.COSTS.rail + (n.track < 0 ? R.COSTS.wagon : 0) };
      if (n.cells.length > 14) continue;
      for (const [dx, dy, b, c] of [[1, 0, 1, 4], [0, 1, 2, 8], [-1, 0, 4, 1], [0, -1, 8, 2]]) {
        const x = n.x + dx, y = n.y + dy;
        if (had.has(k(x, y)) || (x === tx && y === ty) || !r.passes(n.x, n.y, dx, dy, b, c) || r.turrets.some((u: any) => u.x === x && u.y === y) || (n.track >= 0 && r.tracks[n.track].path.some(([a, b]: number[]) => a === x && b === y))) continue;
        had.add(k(x, y)), q.push({ track: n.track, x, y, cells: [...n.cells, [x, y]] });
      }
    }
  };
  const buy = (): boolean => {
    if (r.wagons.length < Math.min(R.MOST.wagons, Math.ceil(r.turrets.length / v.per))) {
      const bare = r.tracks.findIndex((_: any, i: number) => !r.wagons.some((w: any) => w.track === i));
      return !r.addWagon(bare >= 0 ? bare : r.tracks.reduce((b: number, t: any, i: number) => t.path.length > r.tracks[b].path.length ? i : b, 0));
    }
    const weapon = v.weapons[r.turrets.length % v.weapons.length], w = R.WEAPONS[weapon];
    const spots: any[] = [];
    for (let y = -10; y <= 10; y++) for (let x = -10; x <= 10; x++) {
      if (r.at(x, y)) continue;
      let score = 0;
      for (const [c, n] of seen) { const [a, b] = c.split(",").map(Number); if (Math.hypot(a - x, b - y) <= w.reach) score += n; }
      if (score) spots.push({ x, y, score });
    }
    let best: any = null;
    for (const s of spots.sort((a, b) => b.score - a.score).slice(0, 25)) {
      const way = rail(s.x, s.y);
      if (way && w.cost + way.cost <= r.harvest && (!best || s.score / (w.cost + way.cost) > best.value)) best = { ...s, way, value: s.score / (w.cost + way.cost) };
    }
    if (!best || r.turrets.length >= R.MOST.turrets) return false;
    let t = best.way.track;
    for (const [x, y] of best.way.cells) { const got = r.lay(t, x, y); if (typeof got !== "number") return false; t = got; }
    if (best.way.cells.length && !r.wagons.some((o: any) => o.track === t)) r.addWagon(t);
    return !r.place(best.x, best.y, weapon);
  };
  while (!r.over && r.wave) {
    ways();
    while (r.guards.length < v.guards && r.turrets.length >= 3) {
      const at = [...seen.keys()].map((c) => c.split(",").map(Number)).filter(([x, y]) => !r.at(x, y) || r.at(x, y) === "goal").sort((a, b) => r.way[r.cell(a[0], a[1])] - r.way[r.cell(b[0], b[1])] || seen.get(k(b[0], b[1]))! - seen.get(k(a[0], a[1]))!)[0];
      if (!at || r.guard(at[0], at[1])) break;
    }
    while (buy());
    r.ready();
    for (let t = 0; t < 600 && r.running && !r.over; t += 1 / 30) {
      r.step(1 / 30), r.events.length = 0;
      if (r.charges && r.foes.length >= 5) r.tracks.some((tr: any, i: number) => r.foes.some((f: any) => tr.path.some(([x, y]: number[]) => Math.hypot(f.x - x - 0.5, f.y - y - 0.5) < 1)) && !r.sendBomb(i));
    }
    if (r.running) break;
  }
  return { won: r.over === "won", stars: r.stars, held: r.held, life: Math.round(r.life), turrets: r.turrets.length, goals: r.goals.length, spawns: r.spawns.length };
}
async function rempart(age: number, cards: string[], seed: number) {
  const packed = await grow(core.arenaOf({ ...core.trySector("rempart"), cards, seed }), true);
  let best: any, tries = 0;
  for (const weapons of [["arrow"], ["arrow", "fire"], ["arrow", "arrow", "chain"], ["fire", "arrow", "lance"]]) for (const [per, near, guards] of [[3, 0.3, 0], [2, 1, 2], [3, 0.1, 3]]) {
    if (best?.stars === 3) break;
    const got = defend(packed.grid, seed, age, { weapons, per, near, guards });
    tries++;
    if (!best || got.stars > best.stars || (got.stars === best.stars && (got.held > best.held || (got.held === best.held && got.life > best.life)))) best = { ...got, plan: `${weapons.join("+")}/${per}/${near}/${guards}` };
  }
  return { ok: best.won, say: `${best.won ? "won" : "LOST"} stars ${best.stars}, waves ${best.held}/6, life ${best.life}, turrets ${best.turrets}, goals ${best.goals}, spawns ${best.spawns}, plan ${best.plan} (${tries} tried)` };
}

// ---- Les Foyers: round the buildings by angle, closed, then the figure that helps most, one by one.
async function foyers(age: number, cards: string[], seed: number) {
  const sector = { ...core.trySector("foyers"), cards, seed };
  const packed = await grow({ ...core.arenaOf(sector), relief: "gentle", size: "medium" }, false);
  const town = T.townOf(packed.grid, packed.arena.houses, seed);
  if (town.station < 0 || town.stops.length < 3) return { ok: false, say: `no ride: station ${town.station}, stops ${town.stops.length}` };
  const g = town.plant.grid, at = (c: number) => T.xy(g, c), mid = town.stops.reduce((m: number[], s: any) => [m[0] + at(s.cells[0])[0] / town.stops.length, m[1] + at(s.cells[0])[1] / town.stops.length], [0, 0]);
  const angle = (c: number) => Math.atan2(at(c)[1] - mid[1], at(c)[0] - mid[0]);
  const round = (turn: number, out: number) => {
    const l = F.fresh(town), a0 = angle(town.station);
    const order = [...town.stops].sort((a: any, b: any) => turn * (((angle(a.cells[0]) - a0 + 7) % 6.283) - ((angle(b.cells[0]) - a0 + 7) % 6.283)));
    for (const s of order) {
      if (F.passes(town, l, s)) continue;
      const near = [...Array(g.w * g.h).keys()].filter((c) => T.free(town, c) && s.cells.some((d: number) => T.near(g, c, d) <= 1))
        .sort((a, b) => out * (Math.hypot(at(b)[0] - mid[0], at(b)[1] - mid[1]) - Math.hypot(at(a)[0] - mid[0], at(a)[1] - mid[1])));
      near.slice(0, 20).some((c) => { const n = l.cells.length; if (!F.reach(town, l, c)) return true; l.cells.length = n; return false; });
    }
    return F.close(town, l) ? null : l;
  };
  const rank: any = { ouvert: 0, arret: 1, fort: 2, ennui: 3, oubli: 4, bon: 5 };
  const value = (v: any) => v.stars * 1000 + rank[v.word] * 100 + v.served.filter(Boolean).length * 10 + (v.ride ? Math.min(v.ride.thrill, 4.5) * 5 - v.ride.hot.size * 3 - v.ride.sick : 0);
  let best: any, closed = 0;
  for (const turn of [1, -1]) for (const out of [1, -1]) {
    const l = round(turn, out);
    if (!l || best?.v.stars === 3) continue;
    closed++;
    let loop = l, v = F.judge(town, loop);
    for (let n = 0; n < 10 && v.stars < 3; n++) {
      let next: any = null;
      for (const fig of Object.keys(F.FIGS)) for (const i of F.spots(town, loop, fig)) {
        const t = { ...loop, figs: [...loop.figs, { at: i, fig }] }, w = F.judge(town, t);
        if (value(w) > value(next?.v ?? v)) next = { t, v: w };
      }
      if (!next) break;
      loop = next.t, v = next.v;
    }
    if (!best || value(v) > value(best.v)) best = { v, loop };
  }
  if (!best) return { ok: false, say: `no loop closed (stops ${town.stops.length})` };
  const v = best.v;
  return { ok: v.stars >= 1, say: `stars ${v.stars} (${v.word}), thrill ${v.ride?.thrill.toFixed(1)}, served ${v.served.filter(Boolean).length}/${town.stops.length}, tiles ${best.loop.cells.length}, figs ${best.loop.figs.map((f: any) => f.fig).join("+")}, closed ${closed}/4` };
}

// ---- La Fonderie: every line of every order laid piece by piece with the money one has, then the clock run.
const { book } = await foundryPack(`${ROOT}iso-config/game-rules`);
S.sectorItems(book.items);
const run = (p: any, s: number, until: () => boolean) => { for (let i = 0; i < s * 5 && !until(); i++) step(p, 0.2); return until(); };
function layLine(p: any, l: any, o: any, shift: number): string {
  const from = Ch.startOf(l), goal = Ch.cellOf(p, l.to), g = p.grid;
  if (!from || goal === undefined) return "an end does not stand";
  const exit = l.to.kind === "building" && l.to.port === o.goal, needs = !!(l.wants?.pep || l.wants?.ride), rich: string[][] = [["launch", "lift", "drop"], ["lift", "drop"], ["launch", "hill"], ["launch", "jump"], ["lift", "drop", "belt", "jump"], ["jump", "belt", "lift", "drop"]];
  const shapes = l.door >= 0 && l.to.kind === "building" ? exit || needs ? [...rich, []] : [[], ...rich] : [[]];
  const first = g.w * g.h, start = "port" in from ? p.ports[from.port].cell : p.tracks.find((t: any) => t.id === from.track).path[from.piece].cell, far = (a: number, b: number) => Math.abs(a % g.w - b % g.w) + Math.abs(Math.floor(a / g.w) - Math.floor(b / g.w));
  const mids = [...Array(first).keys()].filter((c) => g.level[c] >= 0 && !g.solid[c] && !p.house.has(c) && (c + shift) % 3 === 0).sort((a, b) => far(start, a) + far(a, goal) - far(start, b) - far(b, goal) + ((a * 7919 + shift * 31) % 11) - ((b * 7919 + shift * 31) % 11)).slice(0, 90);
  let why = "", poor = 0;
  const pay = (n: number) => cash(p) >= n || run(p, 900, () => cash(p) >= n);
  for (const shape of [...shapes, ...shapes.map((s) => [...s, "brake"])]) {
    const makes: string[] = [...l.steps.flatMap((s: any) => [s.make, "belt"]), ...shape, ...(shape.length ? ["belt"] : [])];
    for (const mid of makes.length ? [-1, ...mids] : [-1, ...mids.slice(0, 30)]) {
      if (makes.length && mid < 0) continue;
      const t = K.begin(p, from, 1);
      const tr = typeof t === "string" ? K.begin(p, from, -1) : t;
      if (typeof tr === "string") return `begin: ${tr}`;
      const go = (c: number) => {
        const way = route(p, tr, c);
        if (typeof way === "string") return why = way, false;
        if (!pay(costOf(p, way))) return poor = costOf(p, way), why = `money: ${cash(p)}/${poor}`, false;
        const no = lay(p, tr, way);
        return no ? (why = no, false) : true;
      };
      let ok = mid < 0 || go(mid);
      for (const m of makes) {
        if (!ok) break;
        if (!pay(COST[m])) why = `money: ${cash(p)}/${COST[m]} for ${m}`, ok = false;
        else { const no = K.add(p, tr, 0, 0, m); if (no) why = no, ok = false; }
      }
      if (ok && !tr.to) ok = go(goal);
      if (ok && !tr.to) why = "end not joined", ok = false;
      if (ok) {
        const ride = rideOf(p, tr), v = ride.line.v, burst = tr.path.some((q: any, k: number) => k && STATIONS.includes(q.make) && v[ride.line.first[k]] > SAFE.arrive) || v[v.length - 1] > SAFE.arrive;
        const short = ride.stops ? "wagon stops" : burst ? "too fast into a machine or door" : l.wants ? unmet(l.wants, ride) : "";
        const pep = shape.reduce((n, m) => n + ({ drop: 20, launch: 12, jump: 24, hill: 10 } as any)[m] || n, 0);
        if (short || (l.wants?.pep && pep < l.wants.pep)) why = short || "not enough pep", ok = false;
      }
      if (ok) return "";
      K.remove(p, tr);
    }
  }
  return why || "no layout";
}
async function fonderie(age: number, cards: string[], seed: number, rich = false) {
  const sector = { ...core.trySector("fonderie"), cards, seed };
  const packed = await grow(core.arenaOf(sector), true);
  const p = plantOf(packed.grid, packed.arena, book, seed, 0, S.sectorAsked(cards));
  if (rich) p.earned = 1e6;
  if (p.orders.length < cards.length) return { ok: false, say: `only ${p.orders.length}/${cards.length} orders dealt: can never get a star` };
  for (const o of p.orders) {
    const snap = K.save(p);
    let why = "";
    for (let shift = 0; shift < 8 && o.state !== "done"; shift++) {
      if (shift) p.tracks = [], K.load(p, snap), p.earned = snap.earned;
      why = "";
      for (let i = 0; i < 30 && !why; i++) {
        const l = Ch.linksOf(p, o).find((l: any) => l.state !== "locked" && !l.track?.to);
        if (!l) break;
        const no = layLine(p, l, o, shift);
        if (no) why = `line ${l.n} (${l.steps.map((s: any) => s.make).join(",") || l.to.kind}): ${no}`;
      }
      if (!why && !run(p, 900, () => o.state === "done")) why = `not served: ${Ch.linksOf(p, o).filter((l: any) => l.state !== "ok" || l.track?.stuck).map((l: any) => `${l.n} ${l.why}`).join(" | ")}; got ${o.got}/${o.wanted}`;
    }
    if (o.state !== "done") {
      const again: any = !rich && /money/.test(why) ? await fonderie(age, cards, seed, true) : null;
      return { ok: false, say: `order ${o.n}/${p.orders.length}: ${why}${again ? ` [with endless money: ${again.say}]` : ""}` };
    }
  }
  run(p, 600, () => S.sectorStars(p, cards.length) === 3);
  return { ok: true, say: `won, stars ${S.sectorStars(p, cards.length)}, cash ${cash(p)}, game time ${Math.round(p.time)} s${rich ? " (endless money)" : ""}` };
}

const games: Record<string, any> = { rempart, foyers, fonderie }, [only, age_] = Deno.args, fails: string[] = [];
for (const [name, play] of Object.entries(games)) {
  if (only && name !== only) continue;
  for (let age = 1; age <= core.AGES; age++) {
    if (age_ && +age_ !== age) continue;
    const c = core.cardsOf(age);
    const choices = name !== "fonderie" ? [c.slice(0, 2), c.slice(2, 4)] : [...Array(Math.ceil(c.length / 2)).keys()].map((i) => c.slice(2 * i, 2 * i + 2));
    for (const cards of choices) for (const seed of [11, 4242]) {
      const t0 = Date.now();
      let got: { ok: boolean; say: string };
      try { got = await play(age, cards, seed); } catch (e) { got = { ok: false, say: `EXCEPTION ${(e as Error).message} ${(e as Error).stack?.split("\n")[1]?.trim()}` }; }
      const line = `${name} age ${age} ${cards.join("+")} seed ${seed}: ${got.say}`;
      console.log(`${line} [${Math.round((Date.now() - t0) / 1000)} s]`);
      if (!got.ok) fails.push(line);
    }
  }
}
console.log(`\n${fails.length} failure(s)\n${fails.join("\n")}`);
