/** Lit un dossier de règles et en tire ce que les pages montrent : recettes, quartiers, ordre des recherches. */
import { mergePhases } from "../../../libs/engine/game/phases.ts";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { harvestRuleFor } from "../../../libs/engine/game/rules/lookup.ts";

export const VIALS: Record<number, string[]> = { 1: ["tablet"], 2: ["bark", "soot"], 3: ["scroll"], 4: ["book"], 5: ["chart", "blueprint"], 6: ["dispatch", "tape"], 7: ["chip"] };
export const VIAL_AGE: Record<string, number> = Object.fromEntries(Object.entries(VIALS).flatMap(([a, l]) => l.map((i) => [i, Number(a)])));
export const TYPE = (q: string) => q.startsWith("grow_home") ? "home" : q.startsWith("grow_mine") ? "mineral" : q.startsWith("grow_harvest") ? "harvest" : q.startsWith("grow_craft") ? "craft" : q.startsWith("grow_farm") ? "farm" : q.startsWith("grow_research") ? "research" : "store";
const MONUMENTS = ["totem", "launchpad"];

export interface Step { id: string; age: number; step: number; rank: number; key: boolean }

export function readRulesDir(dir: string) {
  const files: Record<string, any> = {};
  for (const n of [...Deno.readDirSync(dir)].map((e) => e.name).filter((n) => /^age\d.*\.json$/.test(n)).sort()) files[n.slice(0, -5)] = JSON.parse(Deno.readTextFileSync(`${dir}/${n}`));
  const rules = checkRules(mergePhases(files).value).rules as any;
  const itemAge: Record<string, number> = {}, buildAge: Record<string, number> = {}, unlockAge: Record<string, number> = {}, kindAge: Record<string, number> = {}, questAge: Record<string, number> = {};
  for (const b of rules.builds) if (b.id === "slab" || b.id === "hearth" || b.id === "campfire") buildAge[b.id] = 1;
  for (const [n, f] of Object.entries(files)) {
    const a = Number(n[3]);
    for (const i of f.items ?? []) itemAge[i.id] ??= a;
    for (const u of f.unlocks ?? []) unlockAge[u.id] ??= u.age ?? a;
    for (const o of f.objectives ?? []) if (o.text) questAge[o.id] ??= a;
    for (const b of f.builds ?? []) {
      buildAge[b.id] ??= b.age ?? a;
      for (const k of b.grows?.kinds ?? []) if (!k.way) kindAge[`${b.id}/${k.id}`] ??= a;
    }
  }
  return { files, rules, itemAge, buildAge, unlockAge, kindAge, questAge };
}
export type Read = ReturnType<typeof readRulesDir>;

/** The items and builds as modele.js wants them. `moved` : the blocks that were buildings of their own, counted once. */
export function modelInput(R: Read, accueil: { blocs: Record<string, { quartier: string; bloc: string }>; fusee: string[]; outillage: Record<string, unknown>; retires: string[] }) {
  const { rules, itemAge } = R, items: any = {}, builds: any = {}, quarters: any = {}, moved = new Set([...Object.values(accueil.blocs).map((x) => `${x.quartier}/${x.bloc}`), ...accueil.fusee.map((x) => `grow_research7/${x}`), ...Object.keys(accueil.outillage)]);
  for (const id of accueil.fusee) { const k = rules.builds.find((b: any) => b.id === "grow_research7").grows.kinds.find((k: any) => k.id === id); builds[id] = { age: 7, name: k.name, cost: k.cost }; }
  // a block that comes later than its quarter is paid at its own age
  for (const x of Object.keys(accueil.outillage)) { const [q, id] = x.split("/"), k = rules.builds.find((b: any) => b.id === q).grows.kinds.find((k: any) => k.id === id); builds[id] = { age: R.kindAge[x], name: k.name, cost: k.cost }; }
  for (const b of rules.builds) {
    if (!b.grows) { builds[b.id] = { age: R.buildAge[b.id], name: b.name, cost: accueil.retires.includes(b.id) ? [] : b.cost ?? [] }; continue; }
    quarters[b.id] = { name: b.name, age: R.buildAge[b.id], cost: b.cost ?? [], blocks: b.grows.kinds.filter((k: any) => !k.way && !moved.has(`${b.id}/${k.id}`)).map((k: any) => ({ t: k.target, n: k.name, cost: k.cost ?? [] })) };
  }
  const flat = (l: any[]) => Object.fromEntries((l ?? []).map((s) => [s.id, s.n]));
  for (const i of rules.items) {
    const post = rules.builds.find((b: any) => b.extractor?.item === i.id && !b.planet && b.id !== "quarry" && b.id !== "grainpicker");
    const shop = rules.builds.find((b: any) => b.workshop?.out?.some((o: any) => o.id === i.id) && !b.planet), recipes = rules.recipes.filter((r: any) => r.out.id === i.id);
    const rec = recipes.find((r: any) => ["slab", "hearth"].includes(r.at)) ?? recipes[0];
    const table = rec && { k: "table", b: rec.at, in: flat(rec.in), out: rec.out.n, s: rec.seconds };
    const o = post ? { k: "post", b: post.id, in: {}, out: 1, s: 60 / post.extractor.perMin } : shop ? { k: "workshop", b: shop.id, in: flat(shop.workshop.in), out: shop.workshop.out.find((x: any) => x.id === i.id).n, s: shop.workshop.seconds } : table;
    if (o) items[i.id] = { n: i.name, a: itemAge[i.id], ...o, ...(shop && !post && table ? { alt: table } : {}) };
  }
  return { items, builds, quarters };
}

/**
 * The order of the researches, played: a research is done only once its vials can really be made with what is known.
 * Steps: 1 the centre of knowledge, 2 what leads to the first vial of the age and the storage, 3 what leads to the
 * second vial, 4 homes and improvements, 5 the monument. `key`: the vial (or the monument) cannot be had without it.
 */
export function researchOrder(R: Read): { steps: Step[]; stuck: string[]; notes: string[]; makeable: (K: Set<string>, age: number) => { have: Set<string>; stands: Set<string> } } {
  const { rules } = R, known = new Set<string>(rules.unlocks.filter((u: any) => u.start || u.auto).map((u: any) => u.id));
  const steps: Step[] = [], notes: string[] = [];
  const lockOf = new Map<string, string[]>(), oreLock = new Map<string, string[]>();
  for (const u of rules.unlocks) {
    for (const b of u.effects?.builds ?? []) lockOf.set(b, [...lockOf.get(b) ?? [], u.id]);
    for (const o of u.effects?.ores ?? []) oreLock.set(o, [...oreLock.get(o) ?? [], u.id]);
  }
  const makeable = (K: Set<string>, age: number) => {
    const have = new Set<string>(), stands = new Set<string>();
    const free = (l?: string[]) => !l || l.some((u) => K.has(u)), all = (l: any[] = []) => l.every((s) => have.has(s.id));
    for (const h of rules.harvest) for (const g of [h.gives, h.also]) if (g && free(oreLock.get(g.id)) && R.itemAge[g.id] <= age) have.add(g.id);
    for (const p of rules.parts ?? []) if (p.age <= age) have.add(p.item);
    for (let more = true; more;) {
      more = false;
      const add = (s: Set<string>, x: string) => { if (!s.has(x)) s.add(x), more = true; };
      for (const b of rules.builds) {
        if (b.planet || stands.has(b.id) || R.buildAge[b.id] > age || !free(lockOf.get(b.id))) continue;
        if (!b.hidden && all(b.cost)) add(stands, b.id);
      }
      for (const b of rules.builds) if (b.grows && stands.has(b.id)) for (const k of b.grows.kinds) {
        const w = k.gives?.work?.build;
        if (!k.way && (R.kindAge[`${b.id}/${k.id}`] ?? 9) <= age && (!k.unlock || K.has(k.unlock)) && all(k.cost)) {
          add(stands, `${b.id}/${k.id}`);
          if (w && free(lockOf.get(w))) add(stands, w);
        }
      }
      for (const b of rules.builds) if (stands.has(b.id)) {
        if (b.extractor && free(oreLock.get(b.extractor.item))) add(have, b.extractor.item);
        if (b.workshop && all(b.workshop.in)) for (const o of b.workshop.out) add(have, o.id);
      }
      for (const r of rules.recipes) if ((r.at === "hand" || stands.has(r.at) || r.at === "slab" || r.at === "hearth") && all(r.in)) add(have, r.out.id);
    }
    return { have, stands };
  };
  const by = new Map<string, any>(rules.unlocks.map((u: any) => [u.id, u]));
  let rank = 0;
  for (let age = 1; age <= 7; age++) {
    const list = rules.unlocks.filter((u: any) => !known.has(u.id) && R.unlockAge[u.id] === age).map((u: any) => u.id) as string[];
    const can = (id: string, K: Set<string>, m: ReturnType<typeof makeable>) => {
      const u = by.get(id), nb = u.needsBuilds ?? [], ok = (b: string) => m.stands.has(b) || b === "slab" || b === "hearth";
      return (u.needs ?? []).every((n: string) => K.has(n)) && (!nb.length || (u.needsAny ? nb.some(ok) : nb.every(ok))) && (u.cost ?? []).every((s: any) => m.have.has(s.id));
    };
    const spread = (K: Set<string>, pick: (id: string) => boolean) => {
      const got: string[] = [];
      for (let more = true; more;) {
        more = false;
        const m = makeable(K, age);
        for (const id of list) if (!K.has(id) && pick(id) && can(id, K, m)) K.add(id), got.push(id), more = true;
      }
      return got;
    };
    const take = (ids: string[], step: number, key: Set<string>) => ids.forEach((id) => steps.push({ id, age, step, rank: ++rank, key: key.has(id) }));
    /** Of `got`, those `goal` cannot be had without. */
    const needed = (base: Set<string>, got: string[], goal: string[]) => {
      let keep = [...got];
      const fine = (l: string[]) => { const K = new Set(base); const set = new Set(l); spread(K, (id) => set.has(id)); const m = makeable(K, age); return goal.every((g) => m.have.has(g) || m.stands.has(g)); };
      if (!fine(keep)) return null;
      for (const id of [...keep].reverse()) { const less = keep.filter((x) => x !== id); if (fine(less)) keep = less; }
      return new Set(keep);
    };
    const savoir = spread(known, (id) => (by.get(id).effects?.builds ?? []).some((b: string) => b.startsWith("grow_research")) || id === "piece_lab6");
    take(savoir, 1, new Set(savoir));
    const vials = VIALS[age], ground = (id: string) => (by.get(id).effects?.builds ?? []).some((b: string) => /^grow_(craft|store)/.test(b)) || ["piece_rack6", "camp_mineur"].includes(id) || /^(stonepicker|graines|culture_(flax|fiber|root)_field)$/.test(id);
    // age 1 has no older vial: its camps come first, by themselves
    if (age === 1) {
      const start = rules.unlocks.filter((u: any) => u.start).map((u: any) => u.id) as string[];
      take(start.filter((id) => id === "grow_research1"), 1, new Set(["grow_research1"]));
      take(start.filter((id) => !["grow_research1", "totem"].includes(id)), 2, new Set(["slab"]));
      take(spread(known, (id) => /^(camp_|depot$)/.test(id)), 2, new Set());
    }
    vials.forEach((v, i) => {
      const trial = new Set(known), got = spread(trial, (id) => (by.get(id).cost ?? []).every((s: any) => !vials.slice(i).includes(s.id)));
      const key = needed(known, got, [v]);
      if (!key) return void notes.push(`âge ${age} : ${v} hors d'atteinte`);
      take(spread(known, (id) => key.has(id) || (i === 0 && ground(id) && got.includes(id))), i === 0 ? 2 : 3, key);
    });
    // what old vials pay and that no vial waits for
    const base = new Set(known), monument = rules.builds.filter((b: any) => MONUMENTS.includes(b.role) && R.buildAge[b.id] === age).map((b: any) => b.id);
    const rest = spread(known, () => true), key = needed(base, rest, monument) ?? new Set<string>();
    if (!makeable(known, age).have.size || !monument.every((m: string) => makeable(known, age).stands.has(m))) notes.push(`âge ${age} : monument hors d'atteinte`);
    const last = (id: string) => (by.get(id).effects?.builds ?? []).some((b: string) => monument.includes(b));
    take(rest.filter((id) => !last(id)), 4, key), take([...age === 1 ? ["totem"] : [], ...rest.filter(last)], 5, age === 1 ? new Set(["totem"]) : key);
  }
  return { steps, stuck: rules.unlocks.filter((u: any) => !known.has(u.id)).map((u: any) => u.id), notes, makeable };
}
export { harvestRuleFor };
