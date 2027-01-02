/**
 * The growing builds of a rules file: their kinds of growth, sizes and tiers (called by builds.ts).
 */
import type { RulesCtx } from "./context.ts";
import { dwellerDef, seatsDef, workDef } from "./context.ts";
import { TOP_LEVEL } from "../sites/levels.ts";
import { checkAsks, kindRule, levelRules } from "./quarters.ts";
import type { GrowKind } from "../growing/types.ts";
import { isObject } from "../../core/json.ts";
import { type BuildDef } from "../types.ts";

/**
 * The researches surely done before the one that opens the build `id`: what it needs and what opens the builds it
 * asks for, and so on, then the researches of single pieces.
 * One set per way of having the build: when one of its builds is enough (`needsAny`), per build; when all its working
 * kinds (`working`) wait for a research, per research of its group that opens one of them.
 */
function researchedWith(unlocks: unknown, id: string, working: (string | undefined)[]): Set<string>[] {
  const all = (Array.isArray(unlocks) ? unlocks : []).filter(isObject), list = (v: unknown) => Array.isArray(v) ? v as string[] : [];
  const byId = (n: string) => all.find((x) => x.id === n);
  const opening = (build: string) => all.find((u) => isObject(u.effects) && list(u.effects.builds).includes(build));
  const before = (u: Record<string, unknown> | undefined) => u ? [...list(u.needs).map(byId), ...(u.needsAny === true ? [] : list(u.needsBuilds).map(opening))] : [];
  const root = opening(id);
  const closed = working.length > 0 && working.every((u) => !!u);
  const picks = root?.needsAny === true && list(root.needsBuilds).length ? list(root.needsBuilds).map((b) => [opening(b)])
    : closed && list(root?.group).some((n) => working.includes(n)) ? list(root!.group).filter((n) => working.includes(n)).map((n) => [byId(n)])
    : [[]];
  return picks.map((pick) => {
    const out = new Set<string>(), todo = [...before(root), ...pick];
    for (const u of todo) {
      if (!u || out.has(u.id as string)) continue;
      out.add(u.id as string);
      todo.push(...before(u));
    }
    // a research with no effect of its own opens pieces only: it can always be had, it closes no tier for good
    for (const u of all) if (list(u.needs).length && isObject(u.effects) && !Object.keys(u.effects).length) out.add(u.id as string);
    return out;
  });
}

/** A growing build: its kinds of growth, sizes and tiers (the tiers must be fillable from the start). */
export function checkGrows(ctx: RulesCtx, e: Record<string, unknown>, w: string, b: BuildDef): void {
  const { r, src, itemIds } = ctx;
  const x = isObject(e.grows) ? e.grows : {}, gw = `${w}.grows`;
  if (!isObject(e.grows)) r.bad(gw, "expected an object");
  const seen = new Set<string>();
  b.grows = {
    config: r.str(x.config, `${gw}.config`),
    max: Math.floor(r.num(x.max, `${gw}.max`, 8, 1, 200)),
    reach: Math.floor(r.num(x.reach, `${gw}.reach`, 8, 1, 40)),
    kinds: r.list(x.kinds, `${gw}.kinds`).flatMap((v, k): GrowKind[] => {
      const kw = `${gw}.kinds[${k}]`;
      if (!isObject(v)) return r.bad(kw, "expected an object"), [];
      const kid = r.str(v.id, `${kw}.id`);
      if (!kid || seen.has(kid)) return r.bad(kw, `kind id "${kid}" empty or twice`), [];
      seen.add(kid);
      const gives = isObject(v.gives) ? v.gives : null;
      return [{
        id: kid,
        name: r.str(v.name, `${kw}.name`, kid),
        ...(v.text !== undefined ? { text: r.str(v.text, `${kw}.text`) } : {}),
        target: r.str(v.target ?? kid, `${kw}.target`),
        // a piece that is not a way aims round its own target, unless the file says otherwise
        ...(v.bias === "radial" || v.bias === "reach" || v.bias === "contain" || v.bias === "focus" ? { bias: v.bias } : v.bias === undefined && v.way === undefined ? { bias: "radial" as const } : {}),
        ...(typeof v.targetFirst === "boolean" ? { targetFirst: v.targetFirst } : v.targetFirst === undefined && v.way === undefined ? { targetFirst: true } : {}),
        steps: Math.floor(r.num(v.steps ?? 1, `${kw}.steps`, 1, 1, 200)),
        cost: r.stacks(v.cost ?? [], `${kw}.cost`, itemIds),
        seconds: r.num(v.seconds, `${kw}.seconds`, 10, 0, 3600),
        ...(v.seats !== undefined ? { seats: seatsDef(r, v.seats, `${kw}.seats`) } : {}),
        ...(v.age !== undefined ? { age: Math.floor(r.num(v.age, `${kw}.age`, 1, 1, 10)) } : {}),
        ...(typeof v.unlock === "string" ? { unlock: v.unlock } : {}),
        ...(v.perYard !== undefined ? { perYard: Math.floor(r.num(v.perYard, `${kw}.perYard`, 2, 1, 20)) } : {}),
        ...(v.group !== undefined ? { group: Math.floor(r.num(v.group, `${kw}.group`, 1, 1, 12)) } : {}),
        ...(v.way === "plaza" || v.way === "wide" ? { way: v.way } : {}),
        ...(v.free === true ? { free: true as const } : {}),
        ...(v.most !== undefined ? { most: Math.floor(r.num(v.most, `${kw}.most`, 8, 1, 50)) } : {}),
        ...kindRule(r, v, kw, itemIds),
        ...(v.dearer !== undefined ? { dearer: r.num(v.dearer, `${kw}.dearer`, 0, 0, 2) } : {}),
        ...(gives ? { gives: { ...(gives.work !== undefined ? { work: workDef(r, gives.work, `${kw}.gives.work`) } : {}), ...(gives.beds !== undefined ? { beds: Math.floor(r.num(gives.beds, `${kw}.gives.beds`, 1, 0, 100)) } : {}), ...(gives.hands !== undefined ? { hands: Math.floor(r.num(gives.hands, `${kw}.gives.hands`, 1, 1, 20)) } : {}), ...dwellerDef(r, gives, `${kw}.gives`), ...(gives.capacity !== undefined ? { capacity: Math.floor(r.num(gives.capacity, `${kw}.gives.capacity`, 20, 0, 100000)) } : {}), ...(gives.storeAge !== undefined ? { storeAge: Math.floor(r.num(gives.storeAge, `${kw}.gives.storeAge`, 1, 1, 10)) } : {}) } } : {}),
      }];
    }),
  };
  if (x.first !== undefined) {
    if (seen.has(x.first as string)) b.grows.first = x.first as string;
    else r.bad(`${gw}.first`, `unknown kind ${JSON.stringify(x.first)}`);
  }
  if (!b.grows.kinds.length) r.bad(`${gw}.kinds`, "a growing building needs at least one kind");
  if (x.sizes !== undefined) {
    const sizes = r.list(x.sizes, `${gw}.sizes`).map((n, k) => Math.floor(r.num(n, `${gw}.sizes[${k}]`, b.grows!.max, 1, 200)));
    if (!sizes.length || sizes.length > TOP_LEVEL || sizes.some((n, k) => n <= (sizes[k - 1] ?? 0)) || sizes.at(-1) !== b.grows.max) {
      r.bad(`${gw}.sizes`, `one to ${TOP_LEVEL} sizes going up, the last one max (${b.grows.max})`);
    } else b.grows.sizes = sizes;
  }
  Object.assign(b.grows, levelRules(r, x, gw, b.grows));
  checkAsks(r, b.grows, gw);
  if (x.tiers !== undefined) {
    // a tier that cannot be filled with the kinds open from the start would be a dead end: none is kept then.
    // In a group, from any one of its workshops alone
    const given = researchedWith(src.unlocks, b.id, b.grows.kinds.filter((q) => q.gives?.work).map((q) => q.unlock));
    const { kinds, max } = b.grows;
    let last = 0, sound = true;
    const wrong = (where: string, what: string) => (r.bad(where, what), sound = false);
    const tiers = r.list(x.tiers, `${gw}.tiers`).map((v, k) => {
      const tw = `${gw}.tiers[${k}]`, t = isObject(v) ? v : {}, most: Record<string, number> = {};
      const upTo = Math.floor(r.num(t.upTo, `${tw}.upTo`, max, 1, 200));
      if (upTo <= last) wrong(tw, `upTo ${upTo} does not go up`);
      last = upTo;
      for (const [id, n] of Object.entries(isObject(t.most) ? t.most : {})) {
        if (!kinds.some((q) => q.id === id)) wrong(`${tw}.most`, `unknown kind "${id}"`);
        else most[id] = Math.floor(r.num(n, `${tw}.most.${id}`, max, 0, 200));
      }
      const room = Math.min(...given.map((done) => {
        const open = (working: boolean) => kinds.reduce((sum, q) => sum + (q.way || q.free || (q.unlock && !done.has(q.unlock)) || !q.gives?.work === working ? 0 : most[q.id] ?? max), 0);
        return open(false) + Math.min(open(true), Math.floor(Number(t.working ?? max)));
      }));
      if (room < upTo) wrong(tw, `cannot be filled: the kinds open from the start allow ${room} of ${upTo}`);
      const working = t.working === undefined ? undefined : Math.floor(r.num(t.working, `${tw}.working`, max, 0, 200));
      return { upTo, most, ...(working !== undefined ? { working } : {}) };
    });
    if (last !== max) wrong(`${gw}.tiers`, `the last tier must reach max (${max})`);
    if (sound) b.grows.tiers = tiers;
  }
}
