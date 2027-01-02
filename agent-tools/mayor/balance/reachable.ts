/**
 * Proof on the graph that each age can be reached from the one before: the ages are opened one by one, in rounds (a round
 * only uses what the round before gave). Counted: first piece of a quarter, pieces, levels, current, researches, stages and
 * quests. Says what stays out of reach, and in how many rounds each great work is there. `--regles`: the rules of regles/,
 * `--dossier=<folder>`: of any folder. With `settings.ageWork`, also: who may work there, the blocks a quarter takes, and
 * the storage carriers that bring each input (from age 2).
 *   deno run -A --no-lock --no-check --config deno.json agent-tools/mayor/balance/reachable.ts [--regles|--dossier=<folder>]
 */
import { ageOf } from "../../../libs/engine/game/research/research.ts";
import { ACTUELLES, ICI, reglesDe } from "./lib/rules.ts";
import { ageWorkOf, asksOf, carriesItem, kindAge, kindAllowed, mayWork } from "../../../libs/engine/game/rules/ageBands.ts";
import { familyOf } from "../../../libs/engine/game/rules/family.ts";
import { dwellerOf } from "../../../libs/engine/game/people/dwellers.ts";
import { flag } from "../common.ts";
import type { Rules, Stack } from "../../../libs/engine/game/types.ts";

export interface Bilan { perdus: string[]; tours: Record<number, { oeuvre: number; age: number; biens: Record<string, number> }> }

export function ouvre(r: Rules): Bilan {
  const perdus: string[] = [], tours: Bilan["tours"] = {}, su = new Set<string>(), got = new Set<string>(), debout = new Set<string>(), pousse = new Set<string>();
  const par = new Map(r.builds.map((b) => [b.id, b])), portes = new Map<string, string[]>(), etude = new Map(r.unlocks.map((u) => [u.id, u]));
  for (const u of r.unlocks) for (const b of u.effects.builds ?? []) portes.set(b, [...portes.get(b) ?? [], u.id]);
  for (const b of r.builds) b.salvage?.forEach((x) => got.add(x.id));
  // `ageWork`: the ages of the homes that can stand, where each trade can be held, the storage quarters with carriers
  const bandes = !!ageWorkOf(r), logis = new Set<number>(), relais = new Set<string>(), postes = new Map<string, { t: number; savoir: boolean }[]>();
  const savoir = (b: Rules["builds"][number]) => !!b.grows && familyOf(b, r.builds) === "research";
  const poste = (id: string, t: number, dans: boolean) => {
    const l = postes.get(id) ?? [];
    if (!l.some((x) => x.t === t && x.savoir === dans)) postes.set(id, [...l, { t, savoir: dans }]);
  };
  const tenu = (id: string) => !bandes || (postes.get(id) ?? []).some((p) => [...logis].some((h) => mayWork(r, h, p.t, p.savoir)));
  const a = (l: readonly Stack[] = []) => l.every((c) => got.has(c.id)), manque = (l: readonly Stack[] = []) => l.filter((c) => !got.has(c.id)).map((c) => c.id).join(", ");
  const ouvert = (id: string) => !portes.has(id) || portes.get(id)!.some((u) => su.has(u));
  const niveau = (age: number) => a(r.levelCosts?.find((l) => Number(l.id) === age)?.cost);
  // a machine that takes current only counts once something makes it, on the same grid
  const reseaux = () => new Set([...debout].flatMap((id) => par.get(id)?.power?.gives ? [par.get(id)!.power!.grid] : []));
  const etapes = (id: string) => { const s = par.get(id)?.stages ?? [], n = s.findIndex((x) => !a(x.cost)); return debout.has(id) ? n < 0 ? s.length : n : 0; };
  for (let age = 1; age <= 7; age++) {
    const debut = new Set(got), biens: Record<string, number> = {};
    let tour = 0, oeuvre = 0;
    // no relay before age 2: until then the player carries
    const porte = (item: string) => !bandes || age < 2 || [...relais].some((q) => carriesItem(r, par.get(q)!, item));
    const builds = r.builds.filter((b) => !b.hidden && !b.planet && (b.age ?? 1) <= age), recherches = r.unlocks.filter((u) => ageOf(r, u) <= age), oeuvres = r.builds.filter((b) => b.stages?.length && b.age === age);
    const pieces = builds.flatMap((b) => (b.grows?.kinds ?? []).map((k) => ({ b, k, cle: `${b.id}/${k.id}`, age: Math.max(b.age ?? 1, k.unlock ? ageOf(r, etude.get(k.unlock)!) : 1, par.get(k.gives?.work?.build ?? "")?.age ?? 1) }))).filter((x) => x.age <= age && kindAllowed(r, x.b, x.k));
    for (let neuf = true; neuf;) {
      tour++;
      const suite: (() => void)[] = [], met = (s: Set<string>, id: string) => void (!s.has(id) && suite.push(() => s.add(id)));
      const ferme = (id: string) => r.unlocks.some((u) => u.effects.ores?.includes(id) && !su.has(u.id));
      for (const h of r.harvest) if (h.gives && !ferme(h.gives.id)) for (const x of [h.gives, h.also, h.find]) if (x) met(got, x.id);
      for (const c of r.recipes) if ((c.at === "hand" || debout.has(c.at)) && (!c.needs || su.has(c.needs)) && a(c.in)) met(got, c.out.id);
      for (const u of recherches) {
        const veut = (u.needsBuilds ?? []).map((b) => debout.has(b));
        if (u.start || (a(u.cost) && (u.needs ?? []).every((n) => su.has(n)) && (!veut.length || (u.needsAny ? veut.some(Boolean) : veut.every(Boolean))) && (!u.stage || etapes(u.stage.build) >= u.stage.n))) met(su, u.id);
      }
      for (const b of builds) {
        if (!ouvert(b.id) || !a(b.cost)) continue;
        met(debout, b.id);
        suite.push(() => {
          poste(b.id, b.age ?? 1, savoir(b));
          const lit = dwellerOf(b);
          if (lit) logis.add(lit.age);
        });
      }
      for (const { b, k, cle, age: sien } of pieces) {
        const premier = b.grows!.first;
        if (!debout.has(b.id) || (k.unlock && !su.has(k.unlock)) || !a(k.cost) || (premier && k.id !== premier && !pousse.has(`${b.id}/${premier}`))) continue;
        const veut = asksOf(r, b, k);
        if (k.id !== premier && veut.length && !veut.some((x) => pousse.has(`${b.id}/${x}`))) continue;
        // a piece of a later age than its quarter: the quarter has grown to that age first. With `ageWork`, not a relay:
        // its carriers bring the inputs of what that growth asks (the game itself asks no growth for a block)
        if (sien > (b.age ?? 1) && !niveau(sien) && !(bandes && par.get(k.gives?.work?.build ?? "")?.role === "relay")) continue;
        met(pousse, cle);
        if (k.gives?.work) met(debout, k.gives.work.build);
        suite.push(() => {
          const lit = dwellerOf(b, k.id), travail = par.get(k.gives?.work?.build ?? "");
          if (lit) logis.add(lit.age);
          if (travail) poste(travail.id, kindAge(r, b, k), savoir(b));
          if (travail?.role === "relay" && familyOf(b, r.builds) === "store") relais.add(b.id);
        });
      }
      const courant = reseaux();
      for (const id of debout) {
        const b = par.get(id)!;
        if (b.power?.needs && !courant.has(b.power.grid)) continue;
        if (b.extractor && tenu(id)) met(got, b.extractor.item);
        if (b.workshop && a(b.workshop.in) && tenu(id) && b.workshop.in.every((x) => porte(x.id))) for (const o of b.workshop.out) met(got, o.id);
      }
      const avant = new Set(got), taille = () => got.size + su.size + debout.size + pousse.size + logis.size + relais.size + [...postes.values()].reduce((n, l) => n + l.length, 0), av = taille();
      suite.forEach((f) => f());
      neuf = taille() > av;
      for (const id of got) if (!avant.has(id) && !debut.has(id)) biens[id] = tour;
      if (!oeuvre && oeuvres.length && oeuvres.every((m) => etapes(m.id) === m.stages!.length)) oeuvre = tour;
    }
    tours[age] = { oeuvre, age: tour, biens };
    for (const m of oeuvres) if (etapes(m.id) < m.stages!.length) perdus.push(`âge ${age} : ${m.id} s'arrête à l'étape ${etapes(m.id) + 1} (${manque(m.stages![etapes(m.id)].cost)})`);
    for (const u of recherches) if (!su.has(u.id)) perdus.push(`âge ${age} : recherche ${u.id} (${manque(u.cost)})`);
    for (const { k, cle } of pieces) if (!pousse.has(cle)) perdus.push(`âge ${age} : pièce ${cle} (${manque(k.cost)})`);
    if (!niveau(age)) perdus.push(`âge ${age} : agrandissement (${manque(r.levelCosts!.find((l) => Number(l.id) === age)!.cost)})`);
    for (const b of builds) if (!debout.has(b.id) && ouvert(b.id) && (b.age ?? 1) < 90) perdus.push(`âge ${age} : bâtiment ${b.id} (${manque(b.cost)})`);
    if (perdus.length) return { perdus, tours };
  }
  for (const o of r.objectives.filter((x) => !x.planet)) {
    const w = o.when as { type: string; build?: string; kind?: string; unlock?: string; item?: string; recipe?: string }, dit = () => perdus.push(`quête ${o.id} (${w.type} ${w.build ?? w.unlock ?? w.item ?? w.recipe ?? ""} ${w.kind ?? ""})`);
    if (w.type === "unlocked" && !su.has(w.unlock!)) dit();
    if (w.type === "grown" && !(w.kind ? pousse.has(`${w.build}/${w.kind}`) : debout.has(w.build!))) dit();
    if ((w.type === "built" || w.type === "stage") && !debout.has(w.build!)) dit();
    if ((w.type === "produced" || w.type === "rate") && !got.has(w.item!)) dit();
    if (w.type === "crafted" && !got.has(r.recipes.find((c) => c.id === w.recipe)?.out.id ?? "")) dit();
  }
  return { perdus, tours };
}

if (import.meta.main) {
  const dossier = flag("dossier")?.replace(/\/?$/, "/") ?? (Deno.args.includes("--regles") ? `${ICI}regles/` : ACTUELLES);
  const rules = await reglesDe(dossier), { perdus, tours } = ouvre(rules);
  console.log(perdus.length ? `HORS DE PORTÉE :\n  ${perdus.slice(0, 25).join("\n  ")}` : "Chaque âge s'atteint depuis le précédent : recherches, pièces, agrandissements, centrales, étapes et quêtes.");
  for (const [age, t] of Object.entries(tours)) console.log(`âge ${age} : grande œuvre au tour ${t.oeuvre} ; ${Object.entries(t.biens).sort((x, y) => x[1] - y[1]).slice(-9).map(([id, n]) => `${id} ${n}`).join(", ")}`);
  // the circles that stopped round 16 must still be seen
  const cas: [string, (r: Rules) => void][] = [
    ["caisse dans la première halle de l'âge 5", (r) => r.builds.find((b) => b.id === "grow_craft5")!.grows!.kinds.find((k) => k.id === "hall5")!.cost!.push({ id: "crate", n: 1 })],
    ["batterie dans l'agrandissement de l'âge 6", (r) => r.levelCosts!.find((l) => Number(l.id) === 6)!.cost.push({ id: "battery", n: 1 })],
    ["dynamo dans son propre atelier", (r) => r.builds.find((b) => b.id === "grow_craft6")!.grows!.kinds.find((k) => k.id === "dynamo6")!.cost!.push({ id: "dynamo", n: 1 })],
  ];
  if (ageWorkOf(rules)) {
    // the researches that open the homes, and what comes before them, at their price from before `ageWork` (2027-01-02)
    const avant: Record<string, Record<string, number>> = {
      charpente: { bark: 10, tablet: 2, peg: 3 }, forge_clous: { scroll: 7, soot: 7, tablet: 2 }, poutres: { scroll: 6, soot: 6, tablet: 2 },
      pan_de_bois: { scroll: 10, bark: 2, tablet: 1 }, quartier_brique: { chart: 10, book: 1, scroll: 1, bark: 1, tablet: 1, bucket: 3 },
      jardins_suspendus: { dispatch: 3, chart: 1, book: 1, scroll: 1, bark: 1, tablet: 1, pulley: 8 },
      immeubles: { chip: 8, tape: 1, chart: 1, book: 1, scroll: 1, bark: 1, tablet: 1, pulley: 11 },
    };
    cas.push(["les recherches des maisons à leur ancien prix", (r) => r.unlocks.forEach((u) => {
      if (avant[u.id]) u.cost = Object.entries(avant[u.id]).map(([id, n]) => ({ id, n }));
    })]);
  }
  for (const [nom, casse] of cas) {
    const r = structuredClone(rules);
    casse(r);
    console.log(`${ouvre(r).perdus.length ? "vu" : "PAS VU"} : ${nom}`);
  }
  Deno.exit(perdus.length ? 1 : 0);
}
