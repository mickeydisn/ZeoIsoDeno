/**
 * The World entries of a rules file: read and checked (same pattern as rules.ts), and the guard
 * "no dead end for the rocket".
 */
import { isObject } from "../../core/json.ts";
import { originsOf } from "../goods/origin.ts";
import type { Reader } from "../rules.ts";
import type { Rules, Stack } from "../types.ts";
import type { ExchangeDef, OutpostSpec } from "../types/world.ts";
import { dealKey } from "../trade/deals.ts";

type Obj = Record<string, unknown>;

const entries = (r: Reader, v: unknown, where: string): { e: Obj; w: string; id: string }[] =>
  v === undefined ? [] : r.list(v, where).flatMap((e, i) => {
    const w = `${where}[${i}]`;
    if (!isObject(e)) {
      r.bad(w, "expected an object");
      return [];
    }
    return [{ e, w, id: typeof e.id === "number" ? String(e.id) : r.str(e.id, `${w}.id`) }];
  });

const SIZES: readonly OutpostSpec["size"][] = ["small", "medium", "large"];
function outpost(r: Reader, v: unknown, where: string): { outpost?: OutpostSpec } {
  if (!isObject(v)) {
    r.bad(where, "expected an object");
    return {};
  }
  const size = SIZES.find((s) => s === (v.size ?? "small"));
  if (!size) r.bad(`${where}.size`, `expected one of ${SIZES.join(", ")}`);
  return { outpost: { seed: Math.floor(r.num(v.seed, `${where}.seed`, 1)), size: size ?? "small" } };
}

function exchanges(r: Reader, v: unknown, where: string, itemIds: Set<string>): ExchangeDef[] {
  const seen = new Set<string>();
  const out = r.list(v, where).flatMap((e, i): ExchangeDef[] => {
    const w = `${where}[${i}]`;
    if (!isObject(e)) return r.bad(w, "expected { want, give }"), [];
    const [want] = r.stacks([e.want], `${w}.want`, itemIds), [give] = r.stacks([e.give], `${w}.give`, itemIds);
    const size = e.size === undefined ? 1 : ([1, 2, 3] as const).find((n) => n === e.size);
    if (!size) r.bad(`${w}.size`, "expected 1, 2 or 3");
    if (!want || !give) return [];
    const x: ExchangeDef = { want, give, ...(size && size > 1 ? { size } : {}) };
    if (seen.has(dealKey(x))) r.bad(w, `exchange ${dealKey(x)} twice`);
    seen.add(dealKey(x));
    return [x];
  });
  if (Array.isArray(v) && !v.length) r.bad(where, "expected an exchange");
  return out;
}

function spot(r: Reader, e: Obj, w: string): { distance: [number, number]; angle?: number } {
  const d = Array.isArray(e.distance) ? e.distance : [];
  const min = r.num(d[0], `${w}.distance[0]`, 2, 0, 100);
  const max = r.num(d[1], `${w}.distance[1]`, min, min, 100);
  return { distance: [min, max], ...(e.angle !== undefined ? { angle: r.num(e.angle, `${w}.angle`, 0, -360, 360) } : {}) };
}

const age = (r: Reader, e: Obj, w: string) => Math.floor(r.num(e.age, `${w}.age`, 1, 1, 99));

export function checkWorldRules(r: Reader, src: Obj, rules: Rules, itemIds: Set<string>): void {
  const known = (id: unknown, w: string) => {
    if (typeof id === "string" && itemIds.has(id)) return id;
    r.bad(w, `unknown item ${JSON.stringify(id)}`);
    return "";
  };
  const stacks = (v: unknown, w: string): Stack[] => v === undefined ? [] : r.stacks(v, w, itemIds);

  // the fields added to the ages, builds, researches and settings
  const byId = (v: unknown) => new Map((Array.isArray(v) ? v : []).filter(isObject).map((e) => [e.id, e]));
  const ages = byId(src.ages), builds = byId(src.builds), unlocks = byId(src.unlocks);
  for (const a of rules.ages) {
    const v = ages.get(a.id)?.reveal;
    if (v !== undefined) a.reveal = Math.floor(r.num(v, `age ${a.id}.reveal`, 2, 0, 100));
  }
  for (const b of rules.builds) {
    const e = builds.get(b.id);
    if (isObject(e?.scout)) b.scout = { areas: Math.floor(r.num(e.scout.areas, `build ${b.id}.scout.areas`, 1, 1, 100)) };
    if (e?.trader === true) b.trader = true;
    if (e?.shop === "cafe" || e?.shop === "news" || e?.shop === "theatre") b.shop = e.shop;
    if (e?.fete !== undefined) b.fete = Math.floor(r.num(e.fete, `build ${b.id}.fete`, 1, 1, 1000));
  }
  for (const u of rules.unlocks) {
    const fx = unlocks.get(u.id)?.effects;
    if (isObject(fx) && fx.towns === true) u.effects.towns = true;
  }
  const s = isObject(src.settings) ? src.settings : {};
  for (const [key, min, max] of [["areaSize", 4, 256], ["findReach", 1, 100], ["tradeSeconds", 1, 36000], ["villageGroup", 1, 50], ["villageKeep", 0, 50], ["villageSeconds", 1, 36000], ["villageRest", 0, 36000], ["maxTowns", 0, 20], ["townDistance", 1, 50]] as const) {
    if (s[key] !== undefined) rules.settings[key] = r.num(s[key], `settings.${key}`, min, min, max);
  }

  const biomes = entries(r, src.biomes, "biomes").map(({ e, w, id }) => ({
    id,
    name: r.str(e.name, `${w}.name`, id),
    gives: stacks(e.gives, `${w}.gives`),
    ...(e.home === true ? { home: true as const } : {}),
    ...(typeof e.world === "string" ? { world: e.world } : {}),
  }));
  if (src.biomes !== undefined) rules.biomes = biomes;

  if (src.parts !== undefined) {
    rules.parts = entries(r, src.parts, "parts").map(({ e, w, id }) => ({
      id,
      name: r.str(e.name, `${w}.name`, id),
      age: age(r, e, w),
      item: known(e.item, `${w}.item`),
      fixed: known(e.fixed, `${w}.fixed`),
      ...spot(r, e, w),
      text: r.str(e.text, `${w}.text`),
    }));
  }
  if (src.relics !== undefined) {
    rules.relics = entries(r, src.relics, "relics").map(({ e, w, id }) => ({
      id,
      name: r.str(e.name, `${w}.name`, id),
      age: age(r, e, w),
      kind: e.kind === "cave" ? "cave" as const : "ruin" as const,
      ...spot(r, e, w),
      text: r.str(e.text, `${w}.text`),
      ...(e.gives !== undefined ? { gives: stacks(e.gives, `${w}.gives`) } : {}),
    }));
  }
  if (src.neighbours !== undefined) {
    rules.neighbours = entries(r, src.neighbours, "neighbours").map(({ e, w, id }) => {
      const biome = r.str(e.biome, `${w}.biome`);
      if (!biomes.some((b) => b.id === biome)) r.bad(`${w}.biome`, `unknown biome "${biome}"`);
      return {
        id,
        name: r.str(e.name, `${w}.name`, id),
        age: age(r, e, w),
        biome,
        ...spot(r, e, w),
        text: r.str(e.text, `${w}.text`),
        exchanges: exchanges(r, e.exchanges, `${w}.exchanges`, itemIds),
        road: r.stacks(e.road, `${w}.road`, itemIds),
        trust: Math.floor(r.num(e.trust, `${w}.trust`, 3, 1, 1000)),
        ...(e.outpost !== undefined ? outpost(r, e.outpost, `${w}.outpost`) : {}),
      };
    });
  }
  if (src.links !== undefined) {
    rules.links = entries(r, src.links, "links").map(({ e, w, id }) => {
      const needs = typeof e.needs === "string" ? e.needs : undefined;
      if (needs && !rules.unlocks.some((u) => u.id === needs)) r.bad(`${w}.needs`, `unknown research "${needs}"`);
      return {
        id,
        name: r.str(e.name, `${w}.name`, id),
        cost: stacks(e.cost, `${w}.cost`),
        load: Math.floor(r.num(e.load, `${w}.load`, 4, 1, 100000)),
        tripSeconds: r.num(e.tripSeconds, `${w}.tripSeconds`, 10, 0.1, 3600),
        ...(needs ? { needs } : {}),
      };
    });
  }
  if (src.townLevels !== undefined) {
    rules.townLevels = entries(r, src.townLevels, "townLevels").map(({ e, w, id }) => ({
      id: Math.floor(r.num(Number(id), `${w}.id`, 1, 1, 99)),
      wants: stacks(e.wants, `${w}.wants`),
      mult: r.num(e.mult, `${w}.mult`, 1, 0.1, 100),
      cap: Math.floor(r.num(e.cap, `${w}.cap`, 60, 1, 100000)),
    }));
  }
  if (src.launch !== undefined) {
    const l = isObject(src.launch) ? src.launch : {};
    rules.launch = { seconds: r.num(l.seconds, "launch.seconds", 30, 1, 3600), needs: stacks(l.needs, "launch.needs") };
  }

  // never a dead end: each part, and each thing the rocket takes, has a source
  const have = originsOf(rules);
  for (const p of rules.parts ?? []) if (p.fixed && !have.has(p.fixed)) r.bad(`part ${p.id}`, `nothing makes "${p.fixed}"`);
  for (const n of rules.launch?.needs ?? []) if (!have.has(n.id)) r.bad("launch.needs", `"${n.id}" has no source`);
}
