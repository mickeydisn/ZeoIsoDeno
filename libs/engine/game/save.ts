/**
 * Saving a game: the state as text, and the text back as a state.
 *
 *   serialize(state)      -> text (JSON)
 *   parse(text)           -> { state, problems }
 *
 * `parse` never throws and never trusts the text. A damaged save gives `state: null` only
 * when nothing can be saved from it (not JSON, not an object, a newer format); otherwise it
 * keeps what is sound, repairs or drops the rest, and lists every repair in `problems`, so
 * the page can say "your game was loaded, but ... was lost".
 *
 * Older formats: `MIGRATIONS[v]` turns a save of version v into version v + 1. Add one there
 * each time STATE_VERSION grows, and the old saves keep loading.
 */
import type { GrowCell, GrowState, GrowPart } from "./growTypes.ts";
import type { CityState } from "./lifeTypes.ts";
import { savedCitizen } from "./saveCitizens.ts";
import { savedLife, savedSite } from "./lifeSave.ts"; // life systems
import { savedMayor } from "./cityMayor/save.ts";
import { savedRoadWorks } from "./roadWorks.ts";
import { isObject, isNum } from "../core/json.ts";
import type { PathTile } from "./types.ts";
import { cleanConf } from "./conf.ts";
import { emptyInventory } from "./inventory.ts";
import { cleanSail } from "./sailing.ts";
import { cleanRail } from "./trainActions.ts";
import { loadMachines } from "./saveMachines.ts";
import { STATE_VERSION } from "./state.ts";
import { cleanWorld, savedTrade } from "./worldSave.ts";
import type {
  Citizen,
  CitizenPhase,
  GameState,
  Job,
  LogEntry,
  Placed,
  Point,
  ResearchRun,
  Stack,
} from "./types.ts";

type Obj = Record<string, unknown>;

/**
 * A research cut in two: the id that stays, the new one, what the first half now costs, and whether the new one is
 * the first half (it then comes before the old id, which keeps the second).
 */
type Split = [old: string, more: string, price: Record<string, number>, before?: boolean];
const SPLIT_7: Split[] = [
  ["terre_cuite", "four_briques", { bark: 5, tablet: 5 }],
  ["mines", "bas_fourneau", { bark: 15 }],
  ["goudron", "fosse_goudron", { bark: 10 }],
];
const SPLIT_8: Split[] = [
  ["cuivre", "four_cuivre", { bark: 15, soot: 15 }],
  ["pain", "cueillette_ble", { bark: 10 }, true],
];
/**
 * One research, one thing unlocked. A research cut in more than two has one line for each new one, and the price
 * is then what the line's first half still has to hold: the pieces beyond it go on to the new one. A later line
 * puts its new one nearer the old id in the queue: the one that needs another is written first.
 */
const SPLIT_9: Split[] = [
  ["peche", "quai_peche", { tablet: 3 }], ["peche", "fumoir_poisson", { tablet: 2 }],
  ["grenier", "cloture", { bark: 7 }],
  ["four_briques", "mortier", { bark: 5 }],
  ["semailles", "moisson", { tablet: 3 }],
  ["elevage", "bergerie", { tablet: 3, smoked_meat: 4 }], ["elevage", "poulailler", { tablet: 2, smoked_meat: 3 }], ["elevage", "ecurie", { tablet: 1, smoked_meat: 2 }],
  ["forge_clous", "poutres", { scroll: 8, soot: 8 }],
  ["verrerie", "lavoir_sable", { book: 5 }, true], ["verrerie", "saunerie", { book: 5 }, true],
  ["caisses", "entrepot_tri", { chart: 10 }], ["caisses", "poulies", { chart: 5 }],
  ["conserves", "fromagerie", { chart: 10 }],
  ["caravane", "port", { chart: 13 }],
  ["ville_pierre", "immeuble_angle", { blueprint: 8 }], ["ville_pierre", "kiosque", { blueprint: 6 }], ["ville_pierre", "affiches", { blueprint: 4 }], ["ville_pierre", "terrasse", { blueprint: 3 }],
  ["vapeur", "tuyauterie", { blueprint: 3 }, true], ["vapeur", "chaudronnerie", { blueprint: 3 }, true],
  ["machines_outils", "scierie_vapeur", { blueprint: 8 }],
  ["conserverie", "moulin_vapeur", { dispatch: 10 }, true],
  ["locomotive", "gare", { dispatch: 15 }],
  ["fil", "dynamos", { dispatch: 7 }], ["fil", "aimants", { dispatch: 4 }],
  ["electricite", "poteaux", { dispatch: 10 }],
  ["radio", "studio", { dispatch: 10 }],
  ["batteries", "chambre_froide", { tape: 10 }],
  ["petrole", "raffinerie", { tape: 5 }],
  ["circuits", "calcul", { tape: 10 }],
  ["moteurs", "carburant", { chip: 9 }],
];

/**
 * What was possible stays possible: a research known gives the other half; one under way, queued or put aside is
 * followed (or, for a new first half, preceded) by it, and the pieces given go to the first half up to its price,
 * then to the second. The worlds apart are read by
 * `parse` with their own version, so they go through this too.
 */
function splitResearches(raw: Obj, splits: Split[]): Obj {
  const list = (v: unknown) => Array.isArray(v) ? v.filter((e): e is string => typeof e === "string") : [];
  let unlocks = list(raw.unlocks), studies = list(raw.studies);
  const kept: Obj = isObject(raw.kept) ? { ...raw.kept } : {};
  let research = isObject(raw.research) ? raw.research : raw.research ?? null;
  for (const [old, more, price, before] of splits) {
    const [head, tail] = before ? [more, old] : [old, more];
    if (unlocks.includes(old)) {
      if (!unlocks.includes(more)) unlocks = [...unlocks, more];
      continue;
    }
    const running = isObject(research) && research.unlock === old ? research : null;
    const fed = running ? running.fed : kept[old];
    if (isObject(fed)) {
      const first: Obj = {}, rest: Obj = {};
      for (const [id, n] of Object.entries(fed)) {
        if (!isNum(n)) continue;
        first[id] = Math.min(n, price[id] ?? 0);
        if (n > (price[id] ?? 0)) rest[id] = n - (price[id] ?? 0);
      }
      delete kept[old];
      if (!running) kept[head] = first;
      if (Object.keys(rest).length) kept[tail] = rest;
      if (running) research = { ...running, unlock: head, fed: first };
    } else if (running) research = { ...running, unlock: head };
    if (running) studies = [tail, ...studies];
    else if (studies.includes(old)) studies = studies.flatMap((id) => id === old ? [head, tail] : [id]);
  }
  return { ...raw, unlocks, studies, research, ...(Object.keys(kept).length ? { kept } : {}) };
}

/** The pieces that had no research of their own, by the research that opened them. */
const PIECES_11: Record<string, string[]> = {
  graines: ["piece_grove"], halle: ["piece_hall2"], entrepot: ["piece_strong", "piece_barn"], maconnerie: ["piece_gate3", "piece_turret3"],
  verrerie: ["piece_market", "piece_salt"], acier: ["piece_ware"], observatoire: ["piece_scope"],
};

/** What a known research opened stays open. */
function ownPieces(raw: Obj): Obj {
  if (!Array.isArray(raw.unlocks)) return raw;
  const known = raw.unlocks.filter((e): e is string => typeof e === "string");
  return { ...raw, unlocks: [...new Set([...known, ...known.flatMap((id) => PIECES_11[id] ?? [])])] };
}

/** Researches that became another one: a save naming the old one gets the new one, on every load. */
export const RENAMED: Record<string, string> = { wagons: "locomotive" };

/** The old name is replaced in unlocks, studies and the running research; the amounts kept for both are added. */
function renamed(raw: Obj): Obj {
  const ren = (id: unknown) => typeof id === "string" && RENAMED[id] ? RENAMED[id] : id;
  const names = (v: unknown) => Array.isArray(v) ? [...new Set(v.map(ren))] : v;
  const kept: Obj = isObject(raw.kept) ? { ...raw.kept } : {};
  for (const [old, now] of Object.entries(RENAMED)) {
    if (!isObject(kept[old])) continue;
    const sum: Obj = isObject(kept[now]) ? { ...kept[now] } : {};
    for (const [id, n] of Object.entries(kept[old])) {
      if (!isNum(n)) continue;
      const prev = sum[id];
      sum[id] = (isNum(prev) ? prev : 0) + n;
    }
    delete kept[old];
    kept[now] = sum;
  }
  const research = isObject(raw.research) ? { ...raw.research, unlock: ren(raw.research.unlock) } : raw.research;
  return { ...raw, unlocks: names(raw.unlocks), studies: names(raw.studies), research, ...(Object.keys(kept).length ? { kept } : {}) };
}

/** Seven ages instead of nine: 5 and 6 are one, 7 and 8 are one, 9 is the seventh. Ages 1 to 4 stay. The worlds apart carry their own version. */
function sevenAges(raw: Obj): Obj {
  const to = (a: unknown) => !isNum(a) || a <= 4 ? a : a <= 6 ? 5 : a <= 8 ? 6 : a <= 10 ? a - 2 : a;
  const aged = (v: unknown) => isObject(v) && v.age !== undefined ? { ...v, age: to(v.age) } : v;
  const list = (v: unknown) => Array.isArray(v) ? v.map(aged) : v;
  const out: Obj = { ...raw };
  if (raw.age !== undefined) out.age = to(raw.age);
  if (raw.placed !== undefined) out.placed = list(raw.placed);
  if (raw.film !== undefined) out.film = list(raw.film);
  if (raw.plansFound !== undefined) out.plansFound = to(raw.plansFound);
  // when each age was reached: the first of the two it was made of
  if (isObject(raw.ageAt)) {
    const at: Record<string, number> = {};
    for (const [a, t] of Object.entries(raw.ageAt)) if (isNum(t)) at[String(to(Number(a)))] = Math.min(t, at[String(to(Number(a)))] ?? Infinity);
    out.ageAt = at;
  }
  return out;
}

/**
 * Old format -> next format, keyed by the old version.
 * 1 -> 2 (age 2, workshops and carriers): the new fields are all optional (`Placed.cycle`,
 * `Citizen.at` and `trip`, new phases), so a version 1 save is already a valid version 2.
 */
export const MIGRATIONS: Record<number, (raw: Obj) => Obj> = {
  1: (raw) => raw, // no bridge in a version 1 save: `bridges` is read as empty
  2: (raw) => raw, // version 3 adds `seen`, `studies` and `fedUntil`: all read as empty when absent
  // 3 -> 4 (calendar): a day went from 12 to 24 minutes and started at 16 h; keep the hour of the save
  3: (raw) => ({ ...raw, clockStart: (typeof raw.time === "number" ? Math.max(0, raw.time) : 0) / 1440 + 16 / 24 }),
  4: (raw) => raw, // version 5 adds `paint`: none when absent
  5: (raw) => raw, // version 6 adds `Placed.grow`: none when absent
  6: (raw) => splitResearches(raw, SPLIT_7), // version 7: three researches are each cut in two
  7: (raw) => splitResearches(raw, SPLIT_8), // version 8: copper and bread too
  8: (raw) => splitResearches(raw, SPLIT_9), // version 9: one research opens one thing
  9: (raw) => sevenAges(raw), // version 10: seven ages instead of nine
  10: (raw) => ownPieces(raw), // version 11: the pieces another research opened have their own
};

export const serialize = (state: GameState): string => JSON.stringify(state);

const TILE_KEY = /^-?\d+,-?\d+$/;

export function parse(text: string): { state: GameState | null; problems: string[] } {
  const problems: string[] = [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { state: null, problems: ["the save is not readable (not JSON)"] };
  }
  if (!isObject(parsed)) return { state: null, problems: ["the save is not an object"] };
  let raw: Obj = parsed;
  if (!isNum(raw.version) || raw.version < 1) return { state: null, problems: ["the save has no version"] };
  let version: number = raw.version;
  if (version > STATE_VERSION) return { state: null, problems: [`the save is from a newer game (version ${version})`] };
  while (version < STATE_VERSION) {
    const up = MIGRATIONS[version];
    if (!up) return { state: null, problems: [`no way to read a version ${version} save`] };
    raw = up(raw);
    version++;
    raw.version = version;
  }
  const r = renamed(raw);
  const bad = (what: string) => problems.push(what);

  const num = (v: unknown, what: string, def: number) => {
    if (isNum(v)) return v;
    bad(`${what}: not a number, using ${def}`);
    return def;
  };
  const point = (v: unknown): Point | null => (isObject(v) && isNum(v.x) && isNum(v.y) ? { x: v.x, y: v.y } : null);
  const stacks = (v: unknown, what: string): Stack[] => {
    if (!Array.isArray(v)) {
      if (v !== undefined) bad(`${what}: not a list, emptied`);
      return [];
    }
    const out: Stack[] = [];
    for (const e of v) {
      if (isObject(e) && typeof e.id === "string" && isNum(e.n) && e.n > 0) out.push({ id: e.id, n: Math.floor(e.n) });
      else bad(`${what}: a stack was dropped`);
    }
    return out;
  };
  const strings = (v: unknown, what: string): string[] => {
    if (!Array.isArray(v)) {
      if (v !== undefined) bad(`${what}: not a list, emptied`);
      return [];
    }
    return v.filter((e): e is string => typeof e === "string");
  };
  const record = <T>(v: unknown, what: string, ok: (e: unknown) => e is T, keyOk: (k: string) => boolean): Record<string, T> => {
    const out: Record<string, T> = {};
    if (v === undefined) return out;
    if (!isObject(v)) {
      bad(`${what}: not a table, emptied`);
      return out;
    }
    let dropped = 0;
    for (const [k, e] of Object.entries(v)) {
      if (keyOk(k) && ok(e)) out[k] = e;
      else dropped++;
    }
    if (dropped) bad(`${what}: ${dropped} entries dropped`);
    return out;
  };

  // the bag
  const invRaw = isObject(r.inventory) ? r.inventory : {};
  if (!isObject(r.inventory)) bad("inventory: missing, emptied");
  const size = Math.max(1, Math.floor(num(invRaw.size, "inventory.size", 12)));
  let slots = stacks(invRaw.slots, "inventory.slots");
  if (slots.length > size) {
    bad("inventory: more stacks than slots, the extra ones were dropped");
    slots = slots.slice(0, size);
  }

  // buildings
  const placed: Placed[] = [];
  for (const e of Array.isArray(r.placed) ? r.placed : []) {
    if (!isObject(e) || !isNum(e.id) || typeof e.build !== "string" || !isNum(e.x) || !isNum(e.y)) {
      bad("placed: a building was dropped");
      continue;
    }
    const cells = (Array.isArray(e.cells) ? e.cells : []).map(point).filter((p): p is Point => !!p);
    placed.push({
      id: e.id,
      build: e.build,
      ...(e.grow !== undefined ? savedGrow(e.grow) : {}),
      ...(e.part !== undefined ? savedPart(e.part) : {}),
      ...savedTrade(e.trade),
      x: e.x,
      y: e.y,
      r: isNum(e.r) ? e.r : 0,
      cells: cells.length ? cells : [{ x: e.x, y: e.y }],
      progress: isNum(e.progress) ? Math.min(1, Math.max(0, e.progress)) : (e.built === true ? 1 : 0),
      built: e.built === true,
      store: stacks(e.store, "placed.store"),
      input: stacks(e.input, "placed.input"),
      ...(e.by !== undefined ? { by: stacks(e.by, "placed.by") } : {}),
      worker: isNum(e.worker) ? e.worker : null,
      ...(typeof e.empty === "string" ? { empty: e.empty } : {}),
      supply: isNum(e.supply) ? e.supply : null,
      ...(e.shore === true ? { shore: true as const } : {}),
      ...(cleanConf(e.conf) ? { conf: cleanConf(e.conf) } : {}),
      ...(e.enough === true ? { enough: true as const } : {}),
      ...(Array.isArray(e.stopped) ? { stopped: e.stopped.filter((x): x is string => typeof x === "string") } : {}),
      ...(isNum(e.cycle) && e.cycle >= 0 ? { cycle: e.cycle } : {}),
      ...(isNum(e.helped) ? { helped: e.helped } : {}),
      ...(isNum(e.heads) && e.heads >= 0 ? { heads: Math.floor(e.heads) } : {}),
      ...(isNum(e.fed) && e.fed > 0 ? { fed: Math.floor(e.fed) } : {}),
      ...(isNum(e.age) && e.age >= 1 ? { age: Math.floor(e.age) } : {}),
      ...(isNum(e.stage) && e.stage >= 0 ? { stage: Math.floor(e.stage) } : {}),
      ...(isNum(e.scaffoldUntil) ? { scaffoldUntil: e.scaffoldUntil } : {}),
      ...(typeof e.gear === "string" ? { gear: e.gear } : {}),
      ...(e.level === 2 || e.level === 3 ? { level: e.level } : {}),
      ...(e.equip === 1 || e.equip === 2 || e.equip === 3 ? { equip: e.equip } : {}),
      ...(isNum(e.plan) ? { plan: e.plan } : {}),
      ...(isNum(e.bits) && e.bits > 0 && e.bits < 1 ? { bits: e.bits } : {}),
      ...savedSite(e), // life: ghost pieces, cost factor
    });
  }
  const placedIds = new Set(placed.map((p) => p.id));
  for (const p of placed) if (p.part && !placedIds.has(p.part.of)) delete p.part; // its building is gone: it stands alone

  // citizens
  const citizens: Citizen[] = [];
  for (const e of Array.isArray(r.citizens) ? r.citizens : []) {
    const z = savedCitizen(e, placedIds);
    if (z) citizens.push(z);
    else bad("citizens: a citizen was dropped (no home)");
  }
  const citizenIds = new Set(citizens.map((z) => z.id));
  // the buildings whose worker is gone, or not written at all (a damaged save): the first one of its crew takes the place
  const orphans = new Set((Array.isArray(r.placed) ? r.placed : []).filter((e) => isObject(e) && e.worker !== null && !citizenIds.has(e.worker as number)).map((e) => (e as Obj).id));
  for (const p of placed) if (p.worker !== null && !citizenIds.has(p.worker)) p.worker = null;
  // the carriers of a relay share the building: only posts and workshops have one worker
  const PORTER_PHASES: readonly CitizenPhase[] = ["wait", "toSource", "toWork", "toStore", "handle"];
  for (const z of citizens) {
    if (z.job === null || PORTER_PHASES.includes(z.phase)) continue;
    const post = placed.find((p) => p.id === z.job)!;
    if (post.worker === null && orphans.has(post.id)) post.worker = z.id; // (several people may work at one building: the first one is `worker`)
  }

  // the craft queue
  const queue: Job[] = [];
  for (const e of Array.isArray(r.queue) ? r.queue : []) {
    if (isObject(e) && typeof e.recipe === "string") {
      queue.push({ recipe: e.recipe, t: isNum(e.t) ? e.t : 0, paid: stacks(e.paid, "queue.paid"), owed: stacks(e.owed, "queue.owed") });
    } else bad("queue: a craft was dropped");
  }

  let research: ResearchRun | null = null;
  if (isObject(r.research) && typeof r.research.unlock === "string") {
    research = {
      unlock: r.research.unlock,
      fed: record(r.research.fed, "research.fed", isNum, () => true),
      acc: isNum(r.research.acc) ? r.research.acc : 0,
    };
  }

  // the counters of the flow view: a few numbers per path tile that carriers used in the last minutes (they fade, see conf.ts)
  // the plants a nursery put in the ground (absent in an old save: none)
  const planted: Record<string, { t: number; sheet: string; label: string }> = {};
  if (isObject(r.planted)) {
    for (const [k, e] of Object.entries(r.planted)) {
      if (TILE_KEY.test(k) && isObject(e) && isNum(e.t) && typeof e.sheet === "string" && typeof e.label === "string") {
        planted[k] = { t: e.t, sheet: e.sheet, label: e.label };
      }
    }
  }
  const traffic: Record<string, [number, number]> = {};
  if (isObject(r.traffic)) {
    for (const [k, e] of Object.entries(r.traffic)) {
      if (TILE_KEY.test(k) && Array.isArray(e) && isNum(e[0]) && isNum(e[1]) && e[0] > 0) traffic[k] = [e[0], e[1]];
    }
  }
  const trips: { t: number; relay: number; n: number }[] = [];
  for (const e of Array.isArray(r.trips) ? r.trips : []) {
    if (isObject(e) && isNum(e.t) && isNum(e.relay) && isNum(e.n)) trips.push({ t: e.t, relay: e.relay, n: e.n });
  }
  const kept: Record<string, Record<string, number>> = {};
  for (const [id, fed] of Object.entries(isObject(r.kept) ? r.kept : {})) kept[id] = record(fed, `kept.${id}`, isNum, () => true);

  const st = isObject(r.stats) ? r.stats : {};
  const recent: LogEntry[] = [];
  for (const e of Array.isArray(st.recent) ? st.recent : []) {
    if (isObject(e) && isNum(e.t) && typeof e.item === "string" && isNum(e.n) && (e.kind === "in" || e.kind === "out")) {
      recent.push({ t: e.t, item: e.item, n: e.n, kind: e.kind, ...(isNum(e.from) ? { from: e.from } : {}) });
    }
  }

  const world = isObject(r.world) ? r.world : {};
  const arrival = point(world.arrival) ?? { x: -200, y: 0 };
  const maxId = Math.max(0, ...placed.map((p) => p.id), ...citizens.map((z) => z.id));

  const state: GameState = {
    version: STATE_VERSION,
    world: { id: typeof world.id === "string" ? world.id : "default", arrival },
    seed: Math.floor(num(r.seed, "seed", 1)) | 0,
    draws: Math.max(0, Math.floor(num(r.draws, "draws", 0))),
    time: Math.max(0, num(r.time, "time", 0)),
    age: Math.max(1, Math.floor(num(r.age, "age", 1))),
    player: point(r.player),
    inventory: { ...emptyInventory(size), slots },
    tools: strings(r.tools, "tools"),
    placed,
    nextId: Math.max(Math.floor(num(r.nextId, "nextId", maxId + 1)), maxId + 1),
    harvested: record(r.harvested, "harvested", (e): e is number | null => e === null || isNum(e), (k) => TILE_KEY.test(k)),
    hits: record(r.hits, "hits", isNum, (k) => TILE_KEY.test(k)),
    paths: record(r.paths, "paths", (e): e is PathTile => e === true || e === "earth" || e === "gravel" || e === "stone" || e === "flagstone" || e === "asphalt" || e === "rail" || e === "erail" || e === "strap" || e === "belt", (k) => TILE_KEY.test(k)),
    bridges: {},
    citizens,
    arrivalAt: isNum(r.arrivalAt) ? r.arrivalAt : null,
    ...(isNum(r.moveAt) ? { moveAt: r.moveAt } : {}),
    ...(isNum(r.noFire) ? { noFire: r.noFire } : {}),
    queue,
    research,
    studies: strings(r.studies, "studies").filter((u, i, all) => all.indexOf(u) === i),
    seen: strings(r.seen, "seen"),
    ...(isNum(r.fedUntil) ? { fedUntil: r.fedUntil } : {}),
    ...(isNum(r.lunches) && r.lunches > 0 ? { lunches: Math.floor(r.lunches) } : {}),
    ...(r.noGrowth === true ? { noGrowth: true } : {}),
    ...(isObject(r.city) ? { city: cleanCity(r.city) } : {}),
    ...(r.famine === true ? { famine: true as const } : {}),
    ...(typeof r.planet === "string" ? { planet: r.planet } : {}),
    ...(r.flag === true ? { flag: true as const } : {}),
    ...(isObject(r.rail) ? { rail: cleanRail(r.rail) } : {}),
    ...(isObject(r.sail) ? { sail: cleanSail(r.sail) } : {}),
    ...(isObject(r.planted) ? { planted } : {}),
    ...(isObject(r.traffic) ? { traffic } : {}),
    ...(Array.isArray(r.trips) ? { trips } : {}),
    ...(isObject(r.kept) ? { kept } : {}),
    stats: {
      produced: record(st.produced, "stats.produced", isNum, () => true),
      consumed: record(st.consumed, "stats.consumed", isNum, () => true),
      crafted: record(st.crafted, "stats.crafted", isNum, () => true),
      recent,
    },
    done: strings(r.done, "done"),
    ...(isObject(r.order) && typeof r.order.id === "string"
      ? { order: { id: r.order.id, held: isNum(r.order.held) ? Math.max(0, r.order.held) : 0 } }
      : {}),
    ...(r.offer !== undefined ? { offer: strings(r.offer, "offer") } : {}),
    ...(isNum(r.visited) ? { visited: Math.floor(r.visited) } : {}),
    ...(r.outing && isNum((r.outing as { n?: unknown }).n) && isNum((r.outing as { done?: unknown }).done) ? { outing: r.outing as { n: number; done: number } } : {}),
    ...(isNum(r.plansFound) ? { plansFound: Math.floor(r.plansFound) } : {}),
    ...(isNum(r.plansRefused) ? { plansRefused: Math.max(0, Math.floor(r.plansRefused)) } : {}),
    ...(r.ordersDone !== undefined ? { ordersDone: strings(r.ordersDone, "ordersDone") } : {}),
    unlocks: strings(r.unlocks, "unlocks"),
    ...(isObject(r.choices) ? { choices: record(r.choices, "choices", (e): e is string => typeof e === "string", () => true) } : {}),
    ...(Array.isArray(r.plans) ? { plans: r.plans.flatMap((e) => isObject(e) && isNum(e.id) && typeof e.name === "string" && typeof e.family === "string" ? [{ id: e.id, name: e.name, family: e.family, blocks: strings(e.blocks, "plans.blocks") }] : []) } : {}),
    ...(isNum(r.families) && r.families > 0 ? { families: Math.floor(r.families) } : {}),
    lastGesture: isNum(r.lastGesture) ? r.lastGesture : -1e9,
    ...savedLife(r), // difficulty, needs
    ...savedMayor(r.mayor),
    ...savedRoadWorks(r.roadWorks),
  };
  Object.assign(state, cleanWorld(r, bad)); // World systems
  if (typeof r.clockStart === "number" && Number.isFinite(r.clockStart)) state.clockStart = r.clockStart;
  // the bridges are tiles of the paths (version 1 saves have none)
  const bridges = record(r.bridges, "bridges", (e): e is true => e === true, (k) => TILE_KEY.test(k));
  for (const k of Object.keys(bridges)) if (state.paths[k]) state.bridges[k] = true;
  if (r.earth !== undefined) state.earth = record(r.earth, "earth", (e): e is number => Number.isInteger(e), (k) => TILE_KEY.test(k));
  if (r.paint !== undefined) state.paint = record(r.paint, "paint", (e): e is number => Number.isInteger(e) && (e as number) > 0 && (e as number) < 100, (k) => TILE_KEY.test(k));
  if (r.ramps !== undefined) state.ramps = record(r.ramps, "ramps", (e): e is string => typeof e === "string" && /^[lh](NE|NW|SW|SE)$/.test(e), (k) => TILE_KEY.test(k));
  const whole = (e: unknown): e is number => Number.isInteger(e), tile = (k: string) => TILE_KEY.test(k);
  if (r.decks !== undefined) state.decks = record(r.decks, "decks", whole, (k) => tile(k) && !!state.bridges[k]);
  if (r.canals !== undefined) state.canals = record(r.canals, "canals", whole, tile);
  if (r.banks !== undefined) state.banks = record(r.banks, "banks", (e): e is number | null => e === null || whole(e), tile);
  loadMachines(r, state); // machines: belts, wear, fuel
  if (isObject(r.worlds)) {
    // the other worlds, frozen: each is read like a save of its own
    state.worlds = {};
    for (const [name, w] of Object.entries(r.worlds)) {
      const got = parse(JSON.stringify(w));
      if (got.state) state.worlds[name] = got.state;
      problems.push(...got.problems.map((p) => `${name}: ${p}`));
    }
  }
  return { state, problems };
}

/** A part of a growing building (its parent is looked for once every building is read). */
function savedPart(raw: unknown): { part?: GrowPart } {
  if (!isObject(raw) || !isNum(raw.of) || typeof raw.kind !== "string" || !isNum(raw.n) || raw.n < 1) return {};
  const more = Object.fromEntries((["radius", "hands", "porters"] as const).flatMap((k) => isNum(raw[k]) && (raw[k] as number) > 0 ? [[k, raw[k] as number]] : []));
  return { part: { of: raw.of, kind: raw.kind, n: Math.floor(raw.n), ...more } };
}

/** The levels of the tiles, when there is one for each; else the building stands on one level. */
const savedRelief = (v: unknown, n: number): { relief?: number[] } => Array.isArray(v) && v.length === n && v.every(Number.isInteger) ? { relief: v as number[] } : {};

/** A growing building of a save: odd cells are dropped, an odd whole is forgotten (the building grows its start anew). */
function savedGrow(v: unknown): { grow?: GrowState } {
  if (!isObject(v) || !Number.isInteger(v.seed) || !Number.isInteger(v.level) || !Array.isArray(v.names) || !v.names.every((n) => typeof n === "string")) return {};
  const names = v.names as string[];
  const cells = (l: unknown): GrowCell[] => (Array.isArray(l) ? l : []).filter((k): k is GrowCell => Array.isArray(k) && k.length === 5 && k.every(Number.isInteger) && k[2] >= 0 && k[2] < names.length);
  const counts = (l: unknown) => (Array.isArray(l) ? l : []).flatMap((u) => isObject(u) && typeof u.kind === "string" && Number.isInteger(u.n) && (u.n as number) > 0 ? [{ kind: u.kind.replace(/^courtyard(?=\d+$)/, "wideway"), n: u.n as number }] : []);
  const o = isObject(v.order) ? v.order : null;
  const stacks = (l: unknown) => (Array.isArray(l) ? l : []).flatMap((s) => isObject(s) && typeof s.id === "string" && isNum(s.n) && s.n > 0 ? [{ id: s.id, n: s.n }] : []);
  const cut = isObject(v.cut) && Array.isArray(v.cut.units) ? v.cut.units.filter((n) => Number.isInteger(n) && n >= 0) as number[] : [];
  return {
    grow: {
      seed: v.seed as number,
      level: v.level as number,
      ...(Number.isInteger(v.base) ? { base: v.base as number } : {}),
      ...(Number.isInteger(v.gate) && (v.gate as number) >= 0 && (v.gate as number) < 4 ? { gate: v.gate as number } : {}),
      names,
      grown: cells(v.grown),
      closed: cells(v.closed),
      ...savedRelief(v.relief, cells(v.grown).length + cells(v.closed).length),
      ...(isObject(v.flag) && Number.isInteger(v.flag.x) && Number.isInteger(v.flag.y) ? { flag: { x: v.flag.x as number, y: v.flag.y as number } } : {}),
      ...(Array.isArray(v.seats) ? { seats: v.seats.filter((k): k is [string, number, number] => Array.isArray(k) && k.length === 3 && typeof k[0] === "string" && Number.isInteger(k[1]) && Number.isInteger(k[2])) } : {}),
      ...(Array.isArray(v.grove) ? { grove: v.grove.filter((k): k is [number, number] => Array.isArray(k) && k.length === 2 && k.every(Number.isInteger)) } : {}),
      done: counts(v.done),
      ...(Array.isArray(v.tiles) && v.tiles.every((n) => Number.isInteger(n) && n >= 0) ? { tiles: v.tiles as number[] } : {}),
      ...(Number.isInteger(v.cuts) ? { cuts: v.cuts as number } : {}),
      ...(v.cleared === true ? { cleared: true as const } : {}),
      ...(Array.isArray(v.redo) ? { redo: v.redo.filter((k): k is string => typeof k === "string") } : {}),
      // not `asked`: the page is asked again
      ...(o ? { order: { units: counts(o.units), got: stacks(o.got), ...(Array.isArray(o.paid) ? { paid: o.paid.map(stacks) } : {}), ...(isNum(o.since) ? { since: o.since } : {}) } } : {}),
      ...(cut.length ? { cut: { units: cut, ...((v.cut as { after?: unknown }).after ? { after: true as const } : {}) } } : {}),
    },
  };
}

/** The city of a save: anything odd falls back to nothing won yet. */
function cleanCity(r: Record<string, unknown>): CityState {
  const n = (v: unknown) => (isNum(v) && v > 0 ? v : 0);
  const content = (["villager", "craftsman", "townsman"] as const).filter((k) => Array.isArray(r.content) && r.content.includes(k));
  return { ...(Array.isArray(r.content) ? { content } : {}), rank: Math.min(5, Math.floor(n(r.rank))), know: n(r.know), done: Math.floor(n(r.done)), next: n(r.next), ...(isNum(r.order) ? { order: Math.floor(r.order) } : {}), ...(isNum(r.show) ? { show: r.show } : {}), ...(isNum(r.fete) ? { fete: r.fete } : {}) };
}
