/**
 * Applique la refonte aux règles du jeu et écrit le résultat dans ../regles (les règles du jeu ne sont pas touchées).
 *   deno run -A --no-check --config deno.json agent-tools/archive/seven-ages/modifier.ts
 * Chaque changement est noté dans ../regles/changements.json : { age, sujet, avant, apres, pourquoi }.
 */
import { formatPhase, mergePhases } from "../../../libs/engine/game/phases.ts";
import { checkRules } from "../../../libs/engine/game/rules.ts";

const ROOT = new URL("../../../", import.meta.url).pathname, OUT = new URL("../../../documents/refonte-ages/regles/", import.meta.url).pathname;
const names = [...Deno.readDirSync(`${ROOT}documents/refonte-ages/avant`)].map((e) => e.name).filter((n) => n.endsWith(".json")).sort();
const files: Record<string, any> = Object.fromEntries(names.map((n) => [n.slice(0, -5), JSON.parse(Deno.readTextFileSync(`${ROOT}documents/refonte-ages/avant/${n}`))]));
const F = Object.fromEntries(Object.entries(files).map(([n, f]) => [Number(n[3]), f]));
const log: { age: number; sujet: string; avant: string; apres: string; pourquoi: string }[] = [];
const note = (age: number, sujet: string, avant: string, apres: string, pourquoi: string) => log.push({ age, sujet, avant, apres, pourquoi });
const itemName = new Map(Object.values(files).flatMap((f: any) => f.items ?? []).filter((i: any) => i.name).map((i: any) => [i.id, i.name]));
type Stack = { id: string; n: number };
const st = (t: string): Stack[] => t.split(" ").filter(Boolean).map((x) => ({ n: parseInt(x), id: x.replace(/^\d+/, "") }));
const say = (l: Stack[] = []) => l.map((s) => `${s.n} ${itemName.get(s.id) ?? s.id}`).join(", ") || "rien";
const entry = (age: number, list: string, id: string) => {
  const e = F[age][list].find((x: any) => x.id === id);
  if (!e) throw new Error(`${list} ${id} absent de l'âge ${age}`);
  return e;
};
/** Every place where a kind is written (a quarter takes the blocks of the older ones again). */
const kindsOf = (test: (quarter: string, k: any, age: number) => boolean) => Object.entries(F).flatMap(([age, f]: [string, any]) => f.builds.flatMap((b: any) => (b.grows?.kinds ?? []).filter((k: any) => test(b.id, k, Number(age))).map((k: any) => ({ b, k, age: Number(age) }))));
const research = (age: number, id: string, to: { cost?: string; needs?: string[]; name?: string; text?: string }, why: string) => {
  const u = entry(age, "unlocks", id), was = `${say(u.cost)}${to.needs ? ` ; après ${(u.needs ?? []).join(", ") || "rien"}` : ""}`;
  if (to.cost) u.cost = st(to.cost);
  if (to.needs) u.needs = to.needs;
  if (to.name) u.name = to.name;
  if (to.text) u.text = to.text;
  note(age, `Recherche « ${u.name} »`, was, `${say(u.cost)}${to.needs ? ` ; après ${to.needs.join(", ")}` : ""}`, why);
};
const dropKind = (age: number, quarter: string, id: string, why: string) => {
  const b = entry(age, "builds", quarter), k = b.grows.kinds.find((x: any) => x.id === id);
  b.grows.kinds = b.grows.kinds.filter((x: any) => x !== k);
  for (const t of b.grows.tiers ?? []) delete t.most[id];
  note(age, `Bloc « ${k.name} » (${quarter})`, "présent", "retiré du quartier", why);
};

// ------------------------------------------------ âge 1 : récolte, petit atelier, fioles d'ocre au centre du savoir
dropKind(1, "grow_craft1", "school", "la recherche ne se fait que dans le centre du savoir");
for (const t of entry(1, "builds", "grow_craft1").grows.tiers) if (t.upTo >= 8) t.most.worker += 1; // la place laissée par l'école
entry(1, "unlocks", "camp_artisans").needsBuilds = ["slab", "hearth"];
F[1].builds.push({ id: "ochre_hut", name: "Séchoir à ocre", building: "campement_a", look: "hutte_a", role: "workshop", age: 1, seconds: 4, cost: st("4wood 2rope"), places: 2, hidden: true,
  workshop: { in: st("1stone 1fiber"), out: st("1tablet"), seconds: 10, inCap: 12, outCap: 12 } });
for (const { k, age } of kindsOf((q, k) => q === "grow_research1" && k.id === "rack")) {
  k.gives = { work: { build: "ochre_hut" } }, k.name = "Séchoir à ocre", k.text = "Un habitant y prépare les fioles d’ocre : 1 pierre et 1 fibre.";
  note(age, "Bloc « Séchoir à herbes » (grow_research1)", "un décor", "fabrique les fioles d’ocre sans toi", "la fiole de l’âge doit se faire au centre du savoir");
}
{
  const u = entry(1, "unlocks", "piece_rack");
  u.name = "Séchoir à ocre", u.text = "Les fioles d’ocre se préparent sans toi.";
}
// stone: by hand at age 1, its trade at age 2
{
  const u = entry(1, "unlocks", "stonepicker");
  F[1].unlocks = F[1].unlocks.filter((x: any) => x !== u);
  entry(1, "unlocks", "camp_recolte").group = entry(1, "unlocks", "camp_recolte").group.filter((x: string) => x !== "stonepicker");
  delete u.start;
  Object.assign(u, { name: "La récolte de pierre", text: "Des carriers dans ton Camp de récolte, et une carrière sur un gisement.", age: 2, cost: st("6tablet"), needs: ["maison_savoir"], effects: { builds: ["stonepicker", "quarry"] } });
  F[2].unlocks.push(u);
  for (const { k } of kindsOf((q, k) => q === "grow_harvest1" && k.id === "stone")) k.unlock = "stonepicker";
  note(2, "Recherche « La récolte de pierre »", "carriers ouverts dès l’âge 1", "6 Fiole d'ocre, à l’âge 2 ; ouvre aussi la carrière", "à l’âge 1 la pierre se ramasse à la main");
  const o = entry(1, "objectives", "l_rate");
  o.when.items = ["wood", "fiber"], o.text = "Un campement qui tourne seul : du bois et des fibres rentrent à la réserve sans toi.";
}


// ------------------------------------------------ le centre du savoir d'abord : il ne coûte que l'âge d'avant
{
  const b = entry(2, "builds", "grow_research2"), was = say(b.cost);
  b.cost = st("24wood 14stone 6rope 4thatch"), b.grows.first = "elder";
  note(2, "Prix de la Maison du savoir", `${was} ; commence par une Maison longue`, `${say(b.cost)} ; commence par une Hutte des anciens`, "les planches viennent du charpentier, donc des ateliers : elle ne pouvait pas passer en premier");
}
research(2, "cour_artisans", { needs: ["maison_savoir"] }, "le savoir d’abord");
research(2, "greniers", { cost: "15tablet", needs: ["cour_artisans"] }, "le stockage se construit en même temps que les ateliers, avant la fiole de l’âge");
research(3, "manufacture", { needs: ["cour_artisans", "grand_scriptorium"] }, "le savoir d’abord");
research(3, "pan_de_bois", { cost: "14scroll" }, "les maisons de l’âge se paient avec la fiole de l’âge");
research(4, "ateliers_cite", { needs: ["manufacture", "academie"] }, "le savoir d’abord");
research(4, "magasins_cite", { cost: "16scroll" }, "le stockage vient avant la fiole de l’âge");
research(4, "cite_pierre", { cost: "16book" }, "les maisons de l’âge se paient avec la fiole de l’âge");
research(5, "quartier_brique", { cost: "14chart" }, "les maisons de l’âge se paient avec la fiole de l’âge");
research(6, "jardins_suspendus", { cost: "16dispatch" }, "les maisons de l’âge se paient avec la fiole de l’âge");
research(6, "piece_rack6", { cost: "8blueprint" }, "le stockage vient avant la fiole de l’âge");
research(6, "cite_electrique", { needs: ["ateliers_vapeur", "piece_lab6"] }, "le savoir d’abord");

{
  const u = entry(5, "unlocks", "seconde_ville");
  F[5].unlocks = F[5].unlocks.filter((x: any) => x !== u);
  Object.assign(u, { age: 4, cost: st("20book"), needs: ["academie"] }), F[4].unlocks.push(u);
  note(4, "Recherche « Une seconde ville »", "30 cartes marines, à l’âge 5, après la caravane", "20 livres, à l’âge 4, après l’académie", "la cité a besoin d’un second village dès l’âge 4");
}

// ------------------------------------------------ les fioles se font au centre du savoir, avec des blocs qui existent déjà
const vialMaker = (age: number, kind: string, build: string, name: string, text: string, unlock: string) => {
  let was = "";
  for (const { k } of kindsOf((q, k) => q.startsWith("grow_research") && k.id === kind)) was ||= k.name, k.gives = { work: { build } }, k.name = name, k.text = text, k.unlock = unlock;
  note(age, `Bloc « ${was} » (centre du savoir)`, "place d’étude ou réserve", name, "la fiole de l’âge se fait au centre du savoir");
};
vialMaker(2, "inks", "engraver", "Préparateur de sève", "Des planches et du lin deviennent des fioles de sève.", "piece_inks");
for (const { k, b } of kindsOf((q, k) => q === "grow_research2" && k.id === "inks")) k.cost = st("10plank 4rope 2cutstone"), void b;
research(2, "piece_inks", { cost: "4tablet", needs: ["cour_artisans"], name: "Préparateur de sève", text: "Des planches et du lin deviennent des fioles de sève." }, "son prix demandait des fioles de sève : il ne pouvait pas les produire");
dropKind(2, "grow_craft2", "engraver", "déplacé au centre du savoir (Atelier des encres)");
for (const t of entry(2, "builds", "grow_craft2").grows.tiers) if (t.upTo >= 24) t.most.yard += 2; // la place laissée par le préparateur
vialMaker(3, "alchemy", "scriptorium", "Tour de l’alchimiste", "De la toile et du cuivre deviennent des fioles de métal.", "ecritoire");
F[3].unlocks = F[3].unlocks.filter((u: any) => u.id !== "piece_alchemy");
note(3, "Recherche « Tour de l’alchimiste »", "10 suie, 15 fioles de métal", "fondue dans « L’alchimiste »", "elle demandait les fioles qu’elle doit produire");
dropKind(3, "grow_craft3", "alchemist", "déplacé au centre du savoir (Tour de l’alchimiste)");
entry(3, "unlocks", "manufacture").group = entry(3, "unlocks", "manufacture").group.filter((x: string) => x !== "ecritoire"); // sa recherche n'est plus une recherche de la manufacture
vialMaker(5, "press5", "cartographer", "Imprimerie des cartes", "Du papier et une boussole deviennent des cartes marines.", "piece_press5");
research(5, "piece_press5", { cost: "10book", needs: ["quartier_sciences", "piece_compass5"] }, "son prix demandait les cartes qu’elle doit produire");
vialMaker(5, "calc5", "drawingoffice", "Machine à calculer", "Du papier et un engrenage deviennent des plans de machine.", "piece_calc5");
research(5, "piece_calc5", { needs: ["quartier_sciences", "piece_gear5"] }, "les plans demandent des engrenages");
for (const q of [[5, "grow_craft5"], [6, "grow_craft6"]] as [number, string][]) for (const id of ["map5", "draw5"]) dropKind(q[0], q[1], id, "déplacé au centre du savoir");
F[5].unlocks = F[5].unlocks.filter((u: any) => !["piece_map5", "piece_draw5"].includes(u.id));

// ------------------------------------------------ une culture pour chaque récolte végétale
const crop = (id: string, name: string, item: string, sheet: string, label: string, grow: number, perMin: number, text: string, unlock: { name: string; text: string; cost: string; needs: string[] }) => {
  const planter = { item, sheet, label, perMin, radius: 5, grow };
  F[2].builds.push({ id, name, building: "cabane_a", look: "cabane_a", role: "nursery", age: 2, seconds: 5, cost: st("8wood 2rope"), ...(id === "pine_nursery" ? {} : { hidden: true }), planter });
  F[2].unlocks.push({ id: `culture_${id}`, name: unlock.name, text: unlock.text, cost: st(unlock.cost), needs: unlock.needs, age: 2, seconds: 3, effects: { builds: [id] } });
  if (id !== "pine_nursery") {
    const g = F[2].builds.find((b: any) => b.id === "grow_harvest1").grows;
    g.kinds.push({ id, name, text, target: "grove", bias: "radial", targetFirst: true, steps: 2, cost: st("4wood 1rope"), seconds: 10, unlock: `culture_${id}`, gives: { work: { build: id }, grove: true } });
    for (const t of g.tiers) t.most[id] = t.most.grove;
  }
  note(2, `Culture « ${name} »`, "rien : seulement les plantes sauvages", `sème ${itemName.get(item)} (${perMin} par minute)`, "chaque récolte végétale a sa culture, comme le bûcheron a sa pépinière");
};
crop("flax_field", "Linière", "flax", "VoxFlower", "vox_flower_purpleA", 60, 8, "Sème du lin sur ses parcelles ; les cueilleurs de lin le ramassent.", { name: "La linière", text: "Le lin se sème.", cost: "3tablet", needs: ["graines", "camp_lin"] });
crop("fiber_field", "Fibraie", "fiber", "VoxFlower", "vox_plant_bushSmall", 90, 6, "Sème des herbes à fibres sur ses parcelles.", { name: "La fibraie", text: "Les herbes à fibres se sèment.", cost: "3tablet", needs: ["graines"] });
crop("root_field", "Carré de racines", "root", "VoxFlower", "vox_mushroom_red", 120, 5, "Sème des racines sur ses parcelles.", { name: "Le carré de racines", text: "Les racines se sèment.", cost: "3tablet", needs: ["graines"] });
crop("pine_nursery", "Pépinière de pins", "seed_tree", "VoxTree", "vox_tree_pineRoundA", 200, 4, "Plante des pins pour tes résiniers.", { name: "La pinède", text: "Des pins autour de tes résiniers.", cost: "6bark", needs: ["graines", "goudron"] });

// ------------------------------------------------ les places de repos : tout décor qui a un banc accueille quelqu'un
const seats = (test: (q: string, k: any) => boolean, n: number, does: string[]) => {
  const seen = new Set<string>();
  for (const { b, k, age } of kindsOf((q, k) => test(q, k) && !k.seats)) {
    k.seats = { n, does };
    if (!seen.has(k.id)) seen.add(k.id), note(age, `Repos « ${k.name} » (${b.id})`, "personne ne s’y arrête", `${n} place${n > 1 ? "s" : ""}`, "les habitants se reposent près de chez eux et de leur travail");
  }
};
seats((q, k) => q.startsWith("grow_home") && /^thing[2456]$/.test(k.id), 2, ["sit", "rest", "chat"]);
seats((q, k) => q.startsWith("grow_home") && k.id === "garden2", 1, ["rest", "chat"]);
seats((q, k) => q.startsWith("grow_craft") && /^thing[456]$/.test(k.id), 2, ["sit", "eat"]);

// ------------------------------------------------ une pièce qui en ouvre une autre dans son quartier se cherche avant elle (mecaniques.ts)
const after = (age: number, id: string, more: string[]) => research(age, id, { needs: [...new Set([...entry(age, "unlocks", id).needs ?? [], ...more])] }, "ce bloc demande l’autre dans le même quartier");
after(3, "piece_work3", ["piece_gate3"]);
after(5, "conserves", ["piece_canteen5"]);
after(5, "courroies", ["vapeur"]);
after(5, "immeuble_angle", ["piece_gate5"]);
after(6, "locomotive", ["piece_hangar6"]);
after(4, "piece_ware", ["piece_crane4"]);
after(5, "piece_iron5", ["piece_crane5"]);
after(5, "piece_load5", ["piece_crane5"]);
after(6, "chambre_froide", ["piece_cool6"]);
after(6, "piece_silo6", ["piece_silos6"]);
after(6, "piece_freight6", ["piece_signal6"]);
// un bloc passé dans un autre quartier (brancher.ts) : sa recherche vient après ce quartier, et son texte en parle
const moved = (age: number, id: string, quarter: string, text: string) => research(age, id, { needs: [quarter], text }, "le bloc a changé de quartier : sa recherche le suit");
moved(2, "piece_hives", "ferme", "Des ruches à la ferme : les cultures et l’élevage donnent plus.");
moved(4, "piece_crane4", "magasins_cite", "Une grue pour lever les charges de tes réserves.");
moved(5, "piece_crane5", "grands_entrepots", "Une grue à vapeur dans la cour des entrepôts.");
moved(6, "piece_silos6", "grands_entrepots", "Garder le grain et le charbon dans de grands cylindres.");
moved(6, "piece_cool6", "grands_entrepots", "L’eau chaude des machines s’en va en nuage.");
moved(6, "piece_signal6", "grands_entrepots", "Veiller sur les rails du quai de fret.");
after(6, "cristal", ["poteaux"]);
after(6, "eclairage", ["poteaux"]);

// ------------------------------------------------ trouvé par le robot du jeu : ce qui bloquait la partie
{
  const l = kindsOf((q, k) => q.startsWith("grow_research") && k.id === "thing2" && k.cost.some((s: any) => s.id === "pot")), was = say(l[0].k.cost);
  for (const { k } of l) k.cost = st("2plank 1stone");
  note(2, "Prix du décor de la Maison du savoir", was, "2 Planche, 1 Pierre", "le pot demande de l’argile, et l’argile s’ouvre avec les fioles que ce quartier doit faire : la partie se bloquait");
}

for (const [age, q, kinds] of [[2, "grow_research2", ["inks"]], [3, "grow_research3", ["alchemy"]], [5, "grow_research5", ["press5", "calc5"]]] as [number, string, string[]][]) for (const id of kinds) {
  const g = entry(age, "builds", q).grows, shut = g.tiers.filter((t: any) => !t.most[id]);
  if (!shut.length) continue;
  for (const t of shut) t.most[id] = 1;
  note(age, `Bloc « ${g.kinds.find((k: any) => k.id === id).name} » (${q})`, `interdit avant ${shut.at(-1).upTo + 1} blocs`, "permis dès le premier", "c’est lui qui fait la fiole de l’âge : rien n’avance sans lui");
}

// ------------------------------------------------ le monument s'ouvre tôt : il se bâtit par étapes pendant l'âge
const early = (age: number, id: string, cost: string, needs: string[]) => research(age, id, { cost, needs }, "ouvert en dernier, il laissait un long vide en fin d’âge ; ses étapes demandent déjà les objets de l’âge");
early(2, "halle", "20bark", ["piece_inks"]);
early(3, "beffroi", "20scroll", ["ecritoire"]);
early(4, "observatoire", "16book", ["ateliers_cite"]);
early(5, "phare", "20chart", ["piece_press5"]);
early(5, "grande_forge", "15blueprint", ["piece_calc5"]);
early(6, "viaduc", "20dispatch", ["telegraphe"]);
early(6, "antenne", "10tape", ["studio"]);
early(7, "pas_de_tir", "12chip", ["calcul"]);

// ------------------------------------------------ des maisons plus petites, donc plus de quartiers
const BEDS: Record<string, number> = { hut: 2, oval: 2, twin: 2, longhut: 3, cabin2: 2, lodge2: 3, hall2: 4, wing3: 2, house3: 4, work3: 3, gate3: 2, town4: 3, step4: 4, tall4: 5, gate4: 2, loft5: 3, brick5: 3, block5: 4, corner5: 5, gate5: 2, ring6: 7, wave6: 6, prow6: 8, hive6: 6, twin6: 10, gate6: 4, pods6: 5, spire6: 4, bubble6: 3 };
{
  const seen = new Set<string>();
  for (const { k, age } of kindsOf((q, k) => q.startsWith("grow_home") && !!BEDS[k.id] && !!k.gives?.beds)) {
    if (!seen.has(k.id) && k.gives.beds !== BEDS[k.id]) note(age, `Lits « ${k.name} »`, String(k.gives.beds), String(BEDS[k.id]), "avec autant de lits, un seul quartier de maisons par âge suffisait");
    seen.add(k.id), k.gives.beds = BEDS[k.id];
  }
}
const HOMES: Record<number, number[]> = { 1: [6, 8, 10], 2: [7, 9, 11], 3: [8, 10, 12], 4: [10, 12, 16], 5: [8, 12, 18], 6: [8, 12, 18] };
for (const [age, sizes] of Object.entries(HOMES)) {
  const g = entry(Number(age), "builds", `grow_home${age}`).grows, was = g.sizes.join(", "), old = g.max;
  g.sizes = sizes, g.max = sizes[2];
  let last = 0;
  g.tiers.forEach((t: any, i: number) => { t.upTo = i === g.tiers.length - 1 ? g.max : last = Math.max(last + 1, Math.min(g.max - (g.tiers.length - 1 - i), Math.round(t.upTo * g.max / old))); });
  note(Number(age), `Taille du quartier de maisons (grow_home${age})`, `${was} blocs`, `${sizes.join(", ")} blocs`, "des quartiers plus petits, plus nombreux");
}

// ------------------------------------------------ les quêtes, dans l'ordre savoir > ateliers et stockage > fiole > maisons > monument
const chain = (age: number, before: string, order: string[]) => {
  const l = F[age].objectives, by = new Map(l.map((o: any) => [o.id, o]));
  const link = (from: string, to?: string) => {
    let o: any = by.get(from) ?? null;
    if (!o) l.push(o = { id: from }), by.set(from, o);
    if (to) o.next = to; else delete o.next;
  };
  if (before) link(before, order[0]);
  order.forEach((id, i) => link(id, order[i + 1] ?? (by.get(id) as any)?.next));
};
const quest = (age: number, id: string, text: string, when: any) => { F[age].objectives.push({ id, line: "minute", text, when }), note(age, `Quête « ${id} »`, "absente", text, "la quête manquait"); };
const reword = (age: number, id: string, text: string, when?: any) => {
  const o = entry(age, "objectives", id), was = o.text;
  o.text = text;
  if (when) o.when = when;
  note(age, `Quête « ${id} »`, was, text, "suit le nouvel ordre");
};
quest(1, "m_ochre", "Recherche « Séchoir à ocre », puis ajoute-le à ton Cercle des anciens : les fioles se font sans toi.", { type: "grown", build: "grow_research1", n: 1, kind: "rack" });
reword(1, "m_school", "Le savoir passe en premier : bâtis le cercle des anciens (touche B), tes habitants y cherchent.");
chain(1, "m_pile", ["m_tablet", "m_school", "m_camp", "g_camp", "m_post", "m_path", "m_ochre", "g_camp_worker", "m_camp_yard", "g_craft", "g_craft_slab", "g_store1", "m_store1_reserve", "m_research", "m_bridge"]);
delete entry(1, "objectives", "m_bridge").next;
{
  const old = F[2].objectives.find((o: any) => o.id === "m_store1_reserve");
  F[2].objectives = F[2].objectives.filter((o: any) => o !== old);
  F[2].objectives.unshift({ id: "m_bridge", next: "m_savoir2" });
}
reword(2, "m_savoir2", "Le savoir passe en premier : recherche « La maison du savoir » avec tes fioles d’ocre, puis pose-la.");
reword(2, "m_engraver", "Ajoute un préparateur de sève à ta Maison du savoir : avec des planches et du lin (fleurs violettes), il fait les fioles de sève.", { type: "grown", build: "grow_research2", n: 1, kind: "inks" });
reword(2, "m_grinder", "Recherche « Le mortier », puis ajoute-le à ta Cour des artisans : du charbon et de l’argile font les fioles de suie.");
quest(2, "m_pierre", "Recherche « La récolte de pierre », puis ajoute des carriers à ton Camp de récolte.", { type: "grown", build: "grow_harvest1", n: 1, kind: "stone" });
quest(2, "m_nursery", "Recherche « Les graines », puis ajoute une pépinière à ton Camp de récolte : un arbre sauvage coupé ne revient pas.", { type: "grown", build: "grow_harvest1", n: 1, kind: "nursery" });
quest(2, "m_grove", "Recherche « Plantation d’arbres », puis donne deux plantations à ta pépinière.", { type: "grown", build: "grow_harvest1", n: 2, kind: "grove" });
chain(2, "", ["m_savoir2", "g_cour", "m_pierre", "m_carpenter", "m_first_relay", "m_stonecutter", "g_store2", "m_relay", "m_nursery", "m_flax", "m_engraver", "m_savoir2_long", "m_grove", "g_house", "g_cour_worker", "m_ropemaker", "m_loom", "m_granary", "g_farm", "m_farm_garden", "m_ironfind", "m_coal", "m_clay", "m_cour_yard", "m_grinder", "m_kiln", "m_mine", "m_bloomery", "m_iron", "m_tools", "m_resin", "m_tarpit", "m_hall"]);
delete entry(2, "objectives", "m_hall").next;
reword(3, "m_alchimiste", "Recherche « L’alchimiste », puis ajoute sa tour à ton Scriptorium : les fioles de métal.", { type: "grown", build: "grow_research3", n: 1, kind: "alchemy" });
chain(4, "", ["m_academie", "m_academie_wing", "g_ateliers", "m_magasins", "m_paper", "m_bindery", "m_sand", "m_salt", "m_glassworks", "m_cite", "m_magasins_market", "m_mill", "m_steelworks", "m_obs"]);
delete entry(4, "objectives", "m_obs").next;
reword(5, "m_cartographer", "Recherche l’imprimerie des cartes et ajoute-la au quartier des sciences : les feux méritent une carte.", { type: "grown", build: "grow_research5", kind: "press5", n: 1 });
reword(5, "m_drawing", "Recherche la machine à calculer et ajoute-la au quartier des sciences : les machines se pensent d’abord.", { type: "grown", build: "grow_research5", kind: "calc5", n: 1 });
reword(5, "m_entrepots5", "De la place avant tout. Recherche les grands entrepôts avec tes livres, puis pose-les.");
chain(5, "", ["m_sciences5", "m_ateliers5", "m_entrepots5", "m_compassmaker", "m_compass", "m_cartographer", "m_chart", "m_brique", "m_orchard", "m_crate", "m_conserves_res"]);
quest(5, "m_poulies_res", "Recherche « Les poulies » : la tour du phare en demande.", { type: "unlocked", unlock: "poulies" });
quest(5, "m_fromage_res", "Recherche « La fromagerie » : le gardien du phare en vivra.", { type: "unlocked", unlock: "fromagerie" });
chain(5, "", ["m_watchtower", "m_poulies_res", "m_fromage_res", "m_lighthouse"]);
quest(6, "m_lab6", "Le savoir passe en premier : recherche le laboratoire avec tes plans, puis ajoute-le au quartier des sciences.", { type: "grown", build: "grow_research5", kind: "lab6", n: 1 });
quest(6, "m_rack6", "Recherche le rayonnage automatique, puis ajoute-le aux grands entrepôts.", { type: "grown", build: "grow_store5", kind: "rack6", n: 1 });
chain(6, "m_greatforge", ["m_lab6", "m_cite6", "m_rack6", "m_inkmaker", "m_telegraph", "m_dispatch", "m_jardins6"]);

// ------------------------------------------------ tout passe en quartiers : plus de bâtiment posé seul
/** Où va chaque bâtiment qui se posait seul. Écrit dans ../regles/accueil.json, lu par generer.ts. */
const accueil: Record<string, { age: number; quartier: string; bloc: string }> = {}, fusee: string[] = [], retires: string[] = [];
const defOf = (id: string) => Object.values(F).flatMap((f: any) => f.builds).find((b: any) => b.id === id && b.name);
const quarterOf = (id: string) => Object.values(F).flatMap((f: any) => f.builds).find((b: any) => b.id === id && b.grows?.config);
/** The quarter as written at this age: a later age only adds its own blocks. */
const at = (age: number, quarter: string) => {
  let e = F[age].builds.find((b: any) => b.id === quarter);
  if (!e) F[age].builds.push(e = { id: quarter, grows: { kinds: [], tiers: quarterOf(quarter).grows.tiers.map((t: any) => ({ upTo: t.upTo, most: {} })) } });
  return e;
};
interface Bloc { cost?: string; most?: number; unlock?: string; name?: string; text?: string; seats?: number; gives?: any; id?: string; seconds?: number }
const kind = (age: number, quarter: string, id: string, name: string, text: string, cost: Stack[], o: Bloc = {}) => {
  const g = at(age, quarter).grows;
  g.kinds.push({ id, name, text, target: id, bias: "radial", targetFirst: true, steps: 1, cost, seconds: o.seconds ?? 20, ...(o.unlock ? { unlock: o.unlock } : {}), ...(o.seats ? { seats: { n: o.seats, does: ["sit", "rest", "eat"] } } : {}), ...(o.gives ? { gives: o.gives } : {}) });
  for (const t of g.tiers) t.most[id] = Math.min(t.upTo, o.most ?? 1);
};
/** A building that stood alone becomes a block of this quarter. */
const inside = (age: number, quarter: string, build: string, o: Bloc = {}) => {
  const b = defOf(build), id = o.id ?? build, text = o.text ?? b.text ?? b.name;
  b.hidden = true, delete b.near;
  const lock = Object.values(F).flatMap((f: any) => f.unlocks ?? []).find((u: any) => u.effects?.builds?.includes(build))?.id;
  kind(age, quarter, id, o.name ?? b.name, text, o.cost ? st(o.cost) : structuredClone(b.cost), { ...o, unlock: o.unlock ?? lock, gives: o.gives ?? { work: { build } } });
  accueil[build] = { age, quartier: quarter, bloc: id };
  note(age, `Bâtiment « ${b.name} »`, "posé seul sur la carte", `bloc du quartier « ${quarterOf(quarter).name} »`, "tout se bâtit par quartier");
};
const newResearch = (age: number, id: string, name: string, text: string, cost: string, needs: string[], builds: string[]) => {
  F[age].unlocks.push({ id, name, text, cost: st(cost), ...(needs.length ? { needs } : {}), age, seconds: 3, effects: { builds } });
  note(age, `Recherche « ${name} »`, "absente", `${say(st(cost))}${needs.length ? ` ; après ${needs.join(", ")}` : ""}`, "elle fonde un quartier nouveau");
};
/** A new quarter. `config` : a drawing that exists, until its own is made. */
const quarter = (age: number, id: string, name: string, config: string, cost: string, sizes: number[], text: string) => {
  F[age].builds.push({ id, building: "campement_a", look: "hutte_a", age, name, text, role: "other", seconds: 25, cost: st(cost), grows: { config, max: sizes.at(-1), sizes, reach: 27, tiers: sizes.map((upTo) => ({ upTo, most: {} })), kinds: [] } });
  note(age, `Quartier « ${name} »`, "absent", `${sizes[0]} blocs au départ`, text);
};
/** Nothing builds it any more: another block already does its work. */
const retire = (build: string, why: string) => { const b = defOf(build); if (!b.hidden) note(b.age ?? 1, `Bâtiment « ${b.name} »`, "posé seul sur la carte", "retiré", why); b.hidden = true, delete b.near, retires.push(build); };

// âge 1 : il ne reste dehors que la pierre plate (ton établi) et la première réserve
{
  const k = entry(1, "builds", "grow_home1").grows.kinds.find((x: any) => x.id === "hearth"), b = defOf("campfire");
  k.gives = { work: { build: "campfire" } }, b.hidden = true;
  for (const t of entry(1, "builds", "grow_home1").grows.tiers) t.most.hearth = 1;
  accueil.campfire = { age: 1, quartier: "grow_home1", bloc: "hearth" };
  note(1, "Bâtiment « Feu de camp »", "posé seul sur la carte", "le cœur du hameau : sa lumière attire les habitants", "tout se bâtit par quartier");
  accueil.hearth = { age: 1, quartier: "grow_craft1", bloc: "hearth" }, defOf("hearth").hidden = true;
  note(1, "Bâtiment « Foyer de cuisson »", "posé seul, puis bloc du Camp d’artisans", "seulement un bloc du Camp d’artisans", "tout se bâtit par quartier");
  entry(1, "unlocks", "camp_artisans").needsBuilds = ["slab"], delete entry(1, "unlocks", "camp_artisans").needsAny;
}
inside(1, "grow_research1", "totem", { text: "Le grand totem, au milieu des anciens. Le dresser ouvre l’âge 2." });
for (const id of ["statue_bois", "mur", "fontaine", "arche", "banc", "jardin", "puits_fleuri"]) retire(id, "chaque quartier a son décor et ses places de repos");

// âge 2
entry(2, "builds", "grow_harvest1").grows.kinds.find((k: any) => k.id === "nursery").text = "Plante des arbres pour tes bûcherons : dans les plantations du camp s’il en a, sinon autour de lui. Un arbre planté repousse après la coupe, un arbre sauvage non. Chaque agrandissement : plante plus vite, 3 tuiles plus loin.";
newResearch(2, "camp_mineur", "Le camp de mineurs", "Un quartier posé sur un gisement : une carrière d’abord, puis les mines.", "5tablet", ["stonepicker"], ["grow_mine2", "quarry"]);
entry(2, "unlocks", "stonepicker").effects.builds = ["stonepicker"], entry(2, "unlocks", "stonepicker").text = "Des carriers dans ton Camp de récolte.";
quarter(2, "grow_mine2", "Le camp de mineurs", "grow_harvest1", "10wood 6stone 4rope", [10, 20, 30], "les mines se posaient une par une, sans quartier");
kind(2, "grow_mine2", "yard", "Cour des mineurs", "Un sol tassé où l’on trie le minerai. Elle fait de la place pour d’autres blocs, elle n’extrait rien.", st("4wood 4stone"), { most: 20, seats: 1 });
// une mine marche comme les bûcherons : chacune de plus ajoute des places et porte plus loin (brancher.ts)
const digs = (what: string) => `Se pose sur un gisement et en tire ${what}. Chaque agrandissement : une place de travail de plus, 3 tuiles plus loin.`;
inside(2, "grow_mine2", "quarry", { most: 3, unlock: "camp_mineur", text: digs("de la pierre") });
for (const [id, what] of [["ironmine", "du minerai de fer"], ["coalmine", "du charbon"], ["claypit", "de l’argile"]]) inside(2, "grow_mine2", id, { most: 3, text: digs(what) });
kind(2, "grow_mine2", "miners", "Abri des mineurs", "On y mange au sec entre deux descentes.", st("6plank 2cutstone"), { most: 3, seats: 4 });
kind(2, "grow_mine2", "wagons", "Lanternes et wagonnets", "Le décor des mineurs.", st("2plank 1stone"), { most: 3 });
for (const id of ["charbon", "terre_cuite"]) after(2, id, ["camp_mineur"]);
inside(2, "grow_harvest1", "fisher", { most: 3, text: "Se pose au bord de l’eau : deux pêcheurs." });
inside(2, "grow_harvest1", "fishing_quay", { most: 2, text: "Se pose au bord de l’eau, près d’une cabane de pêche." });
inside(2, "grow_harvest1", "resintap", { most: 4 });
inside(2, "grow_harvest1", "pine_nursery", { most: 4 });
inside(2, "grow_farm2", "fish_smoker", { most: 2 });
inside(2, "grow_farm2", "pen_fence", { text: "Des enclos bien fermés : les bêtes donnent plus." });
inside(2, "grow_research2", "hall", { text: "La grande salle du hameau, au cœur de la Maison du savoir. La finir ouvre l’âge 3." });
retire("granary", "le Grenier est déjà un bloc du quartier de stockage"), retire("relay", "le Relais est déjà un bloc du quartier de stockage");
entry(2, "unlocks", "grenier").effects = {};
delete entry(2, "unlocks", "greniers").needsBuilds, delete entry(2, "unlocks", "greniers").needsAny;
retire("jetty", "le quai de pêche le remplace"), retire("street_lamp", "le Lampadaire est déjà un bloc du quartier de stockage"), retire("village_well", "le Puits est déjà un bloc des quartiers");
entry(2, "unlocks", "lampes").effects = {};

// âge 3
inside(3, "grow_mine2", "coppermine", { most: 3, text: digs("du minerai de cuivre") });
inside(3, "grow_harvest1", "grainpicker", { most: 3 });
inside(3, "grow_harvest1", "shipyard", { text: "Se pose au bord de l’eau : les barques sortent plus loin." });
inside(3, "grow_craft3", "waterwheel", { text: "Se pose au bord de l’eau : elle entraîne les ateliers du quartier." });
inside(3, "grow_research3", "belfry", { text: "La cloche du bourg, au-dessus du Scriptorium. La sonner ouvre l’âge 4." });
retire("warehouse", "les réserves du quartier de stockage font déjà ce travail"), retire("market_stall", "il changeait du poisson en corde, sans utilité");
entry(3, "unlocks", "entrepot").effects = {}, entry(3, "unlocks", "entrepot").name = "La réserve à poutres", entry(3, "unlocks", "entrepot").text = "Un grand abri pour les poutres et les roues.";
note(3, "Recherche « L’entrepôt »", "un bâtiment posé seul et un bloc", "seulement le bloc : la réserve à poutres", "tout se bâtit par quartier");

// âge 4
inside(4, "grow_research4", "observatory", { text: "La grande lunette de l’Académie. La régler ouvre l’âge 5." });

// âge 5 : un seul monument, le phare ; la grande forge devient un bloc des ateliers
const plainBlock = (id: string, cost: string) => { const b = defOf(id); for (const k of ["ageUp", "stages", "aura", "rite", "fete", "max"]) delete b[k]; b.role = "other", b.cost = st(cost); };
const merge = (l: Stack[]) => { const m = new Map<string, number>(); for (const s of l) m.set(s.id, (m.get(s.id) ?? 0) + s.n); return [...m].map(([id, n]) => ({ id, n })); };
const addStages = (age: number, id: string, more: { name: string; cost: string }[]) => { const b = defOf(id); b.stages.push(...more.map((x) => ({ name: x.name, cost: st(x.cost) }))), b.cost = merge(b.stages.flatMap((x: any) => x.cost)), note(age, `Étapes de « ${b.name} »`, `${b.stages.length - more.length} étapes`, `${b.stages.length} étapes, avec ${more.map((x) => x.name.toLowerCase()).join(" et ")}`, "un seul bâtiment ouvre l’âge suivant : il reprend ce que demandait l’autre monument"); };
addStages(5, "lighthouse", [{ name: "Machinerie", cost: "80brick 40steel 40gear" }, { name: "Rails et treuils", cost: "40rail 24machine_part" }]);
inside(5, "grow_research5", "lighthouse", { text: "Le grand phare du Quartier des sciences. L’allumer ouvre l’âge 6." });
plainBlock("greatforge", "40brick 15steel 10gear 4machine_part"), inside(5, "grow_craft5", "greatforge", { text: "Le grand feu des ateliers : tout le quartier produit plus." });
note(5, "Rôle de la Grande forge", "second monument de l’âge", "bloc bonus des ateliers", "un seul bâtiment ouvre l’âge suivant");
for (const id of ["dairy", "orchard"]) inside(5, "grow_farm2", id, { most: 3 });
inside(5, "grow_store5", "port", { text: "Se pose au bord de l’eau : il ouvre les liaisons en bateau." });
inside(5, "grow_store5", "caravanserai");
inside(5, "grow_research5", "watchtower", { text: "On voit loin : la brume recule autour de la ville." });
for (const id of ["kiosk", "postercolumn", "cafetables"]) inside(5, "grow_home5", id, { seats: 2 });
retire("steamengine", "la Machine à vapeur est déjà un bloc des ateliers"), retire("beltarm", "le Bras mécanique est déjà un bloc des ateliers");
accueil.steamengine = { age: 5, quartier: "grow_craft5", bloc: "engine5" }, accueil.beltarm = { age: 5, quartier: "grow_craft5", bloc: "arm5" };
retires.splice(retires.indexOf("steamengine"), 1), retires.splice(retires.indexOf("beltarm"), 1);
for (const id of ["townfountain", "carriage"]) retire(id, "les maisons ont déjà leur décor");

// âge 6 : un seul monument, l'antenne ; le viaduc devient un bloc du rail
addStages(6, "antenna", [{ name: "Relais du rail", cost: "60rail 50sleeper 40brick" }]);
defOf("antenna").fete ??= defOf("viaduct").fete;
inside(6, "grow_research5", "antenna", { text: "La grande antenne du Quartier des sciences. Elle capte une réponse et ouvre l’âge 7." });
plainBlock("viaduct", "40cutstone 20steel 20rail 20sleeper"), inside(6, "grow_store5", "viaduct", { text: "Il ouvre les liaisons en train par-dessus la vallée." });
note(6, "Rôle du Viaduc", "second monument de l’âge", "bloc du quartier de stockage : les liaisons en train", "un seul bâtiment ouvre l’âge suivant");
inside(6, "grow_store5", "station", { text: "Les trains s’arrêtent ici : elle ouvre les liaisons en train." });
inside(6, "grow_craft6", "powerplant", { most: 2 });
retire("pole", "le Transformateur est déjà un bloc des ateliers"), retires.pop(), accueil.pole = { age: 6, quartier: "grow_craft6", bloc: "power6" };
retire("streetlamp", "les quartiers de l’âge 6 ont déjà leurs lampes");

// âge 7 : cinq quartiers au lieu de quinze bâtiments seuls
newResearch(7, "cite_fusee", "Le quartier de la fusée", "Le savoir vise le ciel : on fonde le quartier d’où elle partira.", "8tape", [], ["grow_research7"]);
newResearch(7, "usines_ciel", "Les usines du ciel", "Des ateliers propres et clairs, pour le pétrole, les circuits et les alliages.", "8tape", ["cite_fusee"], ["grow_craft7"]);
newResearch(7, "port_ciel", "Le port du ciel", "De la place pour les pièces de la fusée.", "8tape", ["cite_fusee"], ["grow_store7"]);
quarter(7, "grow_research7", "Le quartier de la fusée", "grow_research7", "40brick 20steel 20glass", [20], "le centre du savoir devient la base de la fusée");
entry(7, "builds", "grow_research7").archive = ["chip"];
kind(7, "grow_research7", "esplanade7", "Esplanade du compte à rebours", "La grande place autour du pas de tir.", st("20cutstone 6steel"), { seats: 6 });
kind(7, "grow_research7", "garden7", "Jardin des étoiles", "Une cour de verre et d’herbe : elle fait de la place.", st("10cutstone 4glass"), { most: 6, seats: 2 });
kind(7, "grow_research7", "study7", "Salle des ingénieurs", "Deux places pour chercher.", st("16brick 8steel 8glass"), { most: 6, gives: { work: { build: "study6" } } });
inside(7, "grow_research7", "chiplab", { most: 3, text: "Des circuits deviennent des puces : la fiole de l’âge." });
kind(7, "grow_research7", "memory7", "Mémoire centrale", "3 600 places pour les puces.", st("10steel 6circuit"), { gives: { capacity: 3600, storeAge: 7 } });
kind(7, "grow_research7", "control7", "Salle de contrôle", "Des écrans et une voix qui compte : sans elle, rien ne s’assemble sur le pas de tir.", st("12steel 10glass 6circuit"), { unlock: "calcul" });
kind(7, "grow_research7", "radar7", "Radar de poursuite", "Il suit la fusée : la recherche va plus vite.", st("12steel 4circuit"));
kind(7, "grow_research7", "gym7", "Centre d’entraînement", "Tu t’y prépares au vol, les habitants s’y reposent.", st("12brick 6plastic"), { most: 2, seats: 6 });
kind(7, "grow_research7", "thing7", "Maquettes et drapeaux", "Le décor de l’âge.", st("2steel 1plastic"), { most: 4, seats: 1 });
inside(7, "grow_research7", "launchpad", { text: "Le socle, la tour et le bras. Les morceaux de la fusée se posent ensuite dessus, un par un." });
{ // la fusée se bâtit comme le reste : quatre blocs à la place du chargement
  const l = F[7].launch, n = (id: string) => l.needs.find((s: any) => s.id === id).n;
  for (const [id, name, text, cost, unlock] of [
    ["rocket_engines", "Fusée : les moteurs", "Le premier étage, posé sur le socle.", `${n("engine")}engine`, "moteurs"],
    ["rocket_hull", "Fusée : la coque", "Le grand corps blanc, au-dessus des moteurs.", `${n("hull")}hull`, "coque"],
    ["rocket_cabin", "Fusée : la cabine", "Les vivres, le calculateur et ton siège.", `${n("ration")}ration ${n("chip")}chip`, "rations"],
    ["rocket_tanks", "Fusée : les réservoirs", "Le plein, juste avant le départ.", `${n("rocket_fuel")}rocket_fuel`, "carburant"],
  ]) kind(7, "grow_research7", id, name, text, st(cost), { unlock, seconds: 60 }), fusee.push(id);
  note(7, "La fusée", `on remplit le pas de tir : ${say(l.needs)}`, "quatre blocs à poser sur le pas de tir, pour les mêmes objets", "la fusée se construit comme le reste");
}
quarter(7, "grow_craft7", "Les usines du ciel", "grow_craft7", "40brick 20steel 10glass", [24], "neuf usines se posaient une par une");
kind(7, "grow_craft7", "loop7", "Parvis des usines", "La grande place des ateliers.", st("20cutstone 6steel"), { seats: 4 });
kind(7, "grow_craft7", "hall7", "Atrium", "Une cour couverte : elle fait de la place.", st("12steel 6glass"), { most: 14, seats: 1 });
for (const id of ["refinery", "plasticworks", "circuitfab", "alloyfurnace", "hullworks", "engineworks", "fuelplant", "rationplant"]) inside(7, "grow_craft7", id, { most: 4 });
inside(7, "grow_craft7", "solarfarm", { most: 2, text: "Du courant sans charbon pour tout le quartier." });
kind(7, "grow_craft7", "gate7", "Portique d’assemblage", "Il ouvre une 2e branche dans le quartier.", st("16steel 4alloy"), { unlock: "alliages" });
kind(7, "grow_craft7", "arms7", "Bras robotisés", "Les ateliers sortent plus de pièces.", st("10steel 6circuit"), { unlock: "calcul" });
kind(7, "grow_craft7", "canteen7", "Cafétéria", "Une pause au soleil.", st("10brick 4plastic"), { most: 4, seats: 6 });
kind(7, "grow_craft7", "thing7", "Bornes et bacs plantés", "Le décor de l’âge.", st("2steel 1plastic"), { most: 6, seats: 1 });
quarter(7, "grow_store7", "Le port du ciel", "grow_store7", "40brick 20steel", [14], "l’âge n’avait pas de réserve pour ses pièces");
kind(7, "grow_store7", "apron7", "Tarmac", "Une grande dalle : elle fait de la place.", st("20cutstone 4steel"), { most: 5 });
kind(7, "grow_store7", "hangar7", "Hangar des pièces", "3 000 places pour la coque, les moteurs et les alliages.", st("16steel 8glass"), { most: 3, gives: { capacity: 3000, storeAge: 7 } });
kind(7, "grow_store7", "sphere7", "Sphères sous pression", "2 700 places pour les carburants, le pétrole et le plastique.", st("20steel 8pipe"), { most: 3, gives: { capacity: 2700, storeAge: 7 } });
kind(7, "grow_store7", "hive7", "Ruche", "3 000 places pour les circuits, les rations et le plastique.", st("18steel 8glass"), { most: 3, gives: { capacity: 3000, storeAge: 7 } });
inside(7, "grow_store7", "robothub", { text: "Des robots porteurs partent d’ici." });
inside(7, "grow_store7", "airport", { text: "Il ouvre les liaisons en avion." });
kind(7, "grow_store7", "lounge7", "Salon des pilotes", "On s’y repose entre deux vols.", st("8brick 4plastic"), { most: 2, seats: 5 });
kind(7, "grow_store7", "thing7", "Balises et manches à air", "Le décor de l’âge.", st("2steel 1plastic"), { most: 3, seats: 1 });
quarter(7, "grow_home7", "Les jardins du ciel", "grow_home7", "30brick 16steel 10glass", [16], "l’âge n’avait pas de maisons");
Object.assign(entry(7, "builds", "grow_home7"), { role: "house", houses: 4, dweller: "townsman", dwellerAge: 6 }); // people live there, as in the homes of the other ages
entry(7, "unlocks", "immeubles").effects.builds = ["grow_home7"];
research(7, "immeubles", { needs: ["calcul"], name: "Les jardins du ciel", text: "Des tours claires, avec des arbres à chaque étage." }, "les maisons de l’âge n’attendent plus la fin de l’âge");
kind(7, "grow_home7", "lawn7", "Grand jardin", "La place centrale, avec son bassin.", st("16cutstone 4glass"), { seats: 6 });
kind(7, "grow_home7", "court7", "Terrasse plantée", "Une cour suspendue : elle fait de la place.", st("8cutstone 2glass"), { most: 5, seats: 2 });
inside(7, "grow_home7", "tower", { most: 8, name: "Tour claire", text: "Des logements hauts et lumineux : 9 lits.", cost: "16cutstone 10glass 6plastic", unlock: "immeubles", gives: { beds: 9, dweller: "townsman", dwellerAge: 6 } });
kind(7, "grow_home7", "garden_tower7", "Tour-jardin", "Un arbre à chaque étage : 8 lits.", st("16cutstone 8glass 4steel"), { most: 6, gives: { beds: 8, dweller: "townsman", dwellerAge: 6 } });
kind(7, "grow_home7", "greens7", "Potager vertical", "On mange mieux dans tout le quartier.", st("6steel 8glass"));
kind(7, "grow_home7", "shuttle7", "Navette", "On traverse la ville sans marcher.", st("10steel 4circuit"));
kind(7, "grow_home7", "pool7", "Bassin et solarium", "Pour se reposer.", st("12cutstone 6glass"), { most: 2, seats: 6 });
kind(7, "grow_home7", "thing7", "Bancs et lumières", "Le décor de l’âge.", st("2steel 1plastic"), { most: 4, seats: 1 });
inside(7, "grow_mine2", "oilwell", { most: 3 });
entry(7, "unlocks", "raffinerie").needs = ["petrole", "usines_ciel"];
after(7, "rations", ["usines_ciel"]);
research(7, "moteurs", { needs: ["alliages"] }, "les moteurs se posent en premier sur le pas de tir");
research(7, "coque", { needs: ["moteurs"] }, "la coque se dresse au-dessus des moteurs");
after(7, "carburant", ["rations"]);
after(7, "rations", ["coque"]);

// ------------------------------------------------ à chaque âge, de quoi produire plus dans la récolte, les mines et la ferme
/** Les blocs qui accélèrent, et l'ancien bâtiment dont ils reprennent le dessin. */
const outillage: Record<string, string | null> = {};
{
  const open = (age: number, id: string, name: string, text: string, cost: string, needs: string[]) => {
    F[age].unlocks.push({ id, name, text, cost: st(cost), needs, age, seconds: 3, effects: {} });
    note(age, `Recherche « ${name} »`, "absente", `${say(st(cost))} ; après ${needs.join(", ")}`, "la récolte, les mines et la ferme ne recevaient plus rien à cet âge");
  };
  const tool = (age: number, quarter: string, id: string, name: string, text: string, cost: string, unlock: string, look: string | null = null) => {
    kind(age, quarter, id, name, text, st(cost), { unlock }), outillage[`${quarter}/${id}`] = look;
    note(age, `Bloc « ${name} » (${quarterOf(quarter).name})`, look ? `« ${defOf(look).name} », sans grande utilité` : "absent", text, "à chaque âge, de quoi produire plus dans les quartiers de base");
  };
  const says = (age: number, id: string, text: string) => { const u = entry(age, "unlocks", id), was = u.text; u.text = text, note(age, `Recherche « ${u.name} »`, was ?? "un bonus qui ne se voit pas", text, "le bonus devient des blocs à poser"); };
  const H = "grow_harvest1", M = "grow_mine2", FA = "grow_farm2";
  says(3, "outils_cuivre", "Toutes les récoltes vont plus vite. Ouvre l’affûtoir, le treuil des mines et le puits d’irrigation.");
  tool(3, H, "sharp3", "Affûtoir", "Des lames toujours neuves : tous les métiers du camp vont plus vite.", "6plank 4cutstone 2copper_ingot", "outils_cuivre");
  tool(3, M, "winch3", "Treuil et seaux", "On remonte plus de minerai à chaque descente.", "4beam 4rope 2bucket", "outils_cuivre");
  tool(3, FA, "well3", "Puits d’irrigation", "De l’eau dans les sillons : les champs donnent plus.", "8cutstone 2beam 2bucket", "outils_cuivre", "village_well");
  open(4, "outils_acier", "L’outillage d’acier", "Ouvre la carriole et la serre à semis du camp, la forge de mine et la grange à foin.", "10book", ["acier", "verrerie"]);
  tool(4, H, "cart4", "Carriole de débardage", "Les porteurs du camp emportent plus à chaque voyage.", "8plank 2wheel 2steel", "outils_acier", "carriage");
  tool(4, H, "seed4", "Serre à semis", "Les jeunes plants poussent à l’abri : les récoltes donnent plus.", "10plank 8glass", "outils_acier");
  tool(4, M, "smith4", "Forge de mine", "Des pics d’acier réparés sur place : on creuse plus vite.", "10cutstone 4steel", "outils_acier");
  tool(4, FA, "barn4", "Grange à foin", "Du foin tout l’hiver : les bêtes donnent plus.", "16plank 8cutstone", "outils_acier", "warehouse");
  says(5, "engrenages", "Toutes les récoltes vont plus vite. Ouvre la scie mobile, la pompe des mines et la batteuse.");
  tool(5, H, "saw5", "Scie à vapeur mobile", "Elle débite sur place le bois et la pierre.", "12brick 6steel 4gear", "engrenages");
  tool(5, M, "pump5", "Pompe à vapeur", "Les galeries restent au sec : on creuse plus profond.", "14brick 6steel 4gear", "engrenages", "steamengine");
  tool(5, FA, "thresher5", "Batteuse à vapeur", "Elle bat le blé pendant qu’on moissonne.", "6plank 6steel 4gear", "engrenages");
  tool(5, M, "track5", "Voie de mine", "Des wagonnets sur rails : les porteurs emportent plus.", "10rail 6plank", entry(5, "builds", "railmill") && F[5].unlocks.find((u: any) => u.effects?.builds?.includes("railmill")).id);
  open(6, "outils_electriques", "L’outillage électrique", "Ouvre l’atelier des outils du camp, le concasseur et le tapis des mines, la serre chauffée et la traite.", "12dispatch", ["eclairage"]);
  tool(6, H, "power6", "Atelier des outils électriques", "Tronçonneuses et débroussailleuses : tout le camp produit plus.", "10brick 6steel 8wire", "outils_electriques");
  tool(6, M, "crusher6", "Concasseur électrique", "Rien ne se perd : chaque bloc donne plus de minerai.", "10brick 10steel 8wire", "outils_electriques");
  tool(6, M, "belt6", "Tapis de mine", "Le minerai sort seul de la galerie : les mineurs ne s’arrêtent plus.", "10steel 6wire", "outils_electriques", "beltarm");
  tool(6, FA, "glass6", "Serre chauffée", "On récolte même en hiver.", "14glass 6steel 4bulb", "outils_electriques");
  tool(6, FA, "milk6", "Traite électrique", "Les étables vont plus vite.", "8steel 6wire", "outils_electriques");
  open(7, "machines_seules", "Les machines autonomes", "Ouvre les drones de semis, la foreuse automatique et les robots des champs.", "10chip", ["calcul"]);
  tool(7, H, "drone7", "Drones de semis", "Ils sèment et surveillent : les récoltes s’enchaînent.", "8steel 4circuit 4plastic", "machines_seules");
  tool(7, M, "drill7", "Foreuse automatique", "Elle creuse jour et nuit.", "16steel 4circuit", "machines_seules");
  tool(7, FA, "robot7", "Robots des champs", "Ils sarclent, arrosent et cueillent.", "8steel 4circuit 4plastic", "machines_seules");
}

// les quêtes qui demandaient un bâtiment seul demandent maintenant son bloc
{
  const all = () => Object.values(F).flatMap((f: any) => f.objectives as any[]);
  /** Takes a quest out of the chain, in every file that names it. */
  const cut = (id: string, why: string) => {
    const l = all().filter((o) => o.id === id), to = l.find((o) => o.next)?.next, said = l.find((o) => o.text);
    for (const f of Object.values(F) as any[]) f.objectives = f.objectives.filter((o: any) => o.id !== id);
    for (const o of all()) if (o.next === id) { if (to) o.next = to; else delete o.next; }
    note(Number(Object.keys(F).find((a) => F[a as any].objectives.some((o: any) => o.next === to))) || 1, `Quête « ${id} »`, said?.text ?? "", "retirée", why);
  };
  const ask = (age: number, id: string, build: string, text: string) => { const a = accueil[build]; reword(age, id, text, { type: "grown", build: a.quartier, n: 1, kind: a.bloc }); };
  // sans feu, personne ne vient : la place du hameau garde sa quête, juste après lui
  chain(1, "m_knife", ["m_hut", "m_fire", "m_citizen"]);
  ask(1, "m_fire", "campfire", "Ajoute la Grande place à ton hameau : son feu attire les habitants.");
  reword(1, "m_hut", "Pose ton hameau, puis bâtis sa première hutte : les habitants y dormiront.");
  cut("m_first_relay", "le relais est un bloc du quartier de stockage, demandé juste après");
  quest(2, "m_mineurs", "Recherche « Le camp de mineurs », puis pose-le sur un gisement de pierre.", { type: "grown", build: "grow_mine2", n: 1, kind: "quarry" });
  chain(2, "m_ironfind", ["m_mineurs", "m_coal"]);
  ask(2, "m_coal", "coalmine", "Recherche « Le charbon », puis pose un camp de mineurs sur la pierre noire, avec un charbonnage.");
  ask(2, "m_clay", "claypit", "Recherche « La terre cuite », puis pose un camp de mineurs sur l’argile, avec une glaisière.");
  ask(2, "m_mine", "ironmine", "Recherche « Les mines », puis pose un camp de mineurs sur le fer, avec une mine de fer.");
  ask(2, "m_resin", "resintap", "Recherche « La résine », puis ajoute un résinier à un Camp de récolte, près des pins.");
  ask(2, "m_hall", "hall", "Recherche « La Grande halle », puis bâtis-la dans ta Maison du savoir : elle ouvre l’âge 3.");
  ask(3, "m_coppermine", "coppermine", "Recherche « Le cuivre », puis pose un camp de mineurs sur le filon orange, avec une mine de cuivre.");
  ask(3, "m_cloche", "belfry", "Recherche « Le beffroi », puis bâtis-le dans ton Scriptorium : il ouvre l’âge 4.");
  ask(4, "m_obs", "observatory", "Recherche « L’observatoire », puis bâtis-le dans ton Académie : il ouvre l’âge 5.");
  ask(5, "m_orchard", "orchard", "Des pommes pour la route. Recherche les vergers, puis ajoute un verger à ta Ferme.");
  ask(5, "m_caravanserai", "caravanserai", "Recherche « La caravane », puis ajoute un caravansérail aux grands entrepôts.");
  ask(5, "m_watchtower", "watchtower", "Ajoute une tour de guet au Quartier des sciences et regarde au loin.");
  ask(5, "m_beltarm", "beltarm", "Ajoute un bras mécanique aux ateliers de la vapeur : il prend derrière et pose devant.");
  ask(5, "m_engine", "steamengine", "Ajoute une machine à vapeur aux ateliers, nourrie de charbon.");
  ask(5, "m_greatforge", "greatforge", "Ajoute la grande forge aux ateliers de la vapeur : tout le quartier produit plus.");
  reword(5, "m_lighthouse", "Recherche « Le phare », puis monte sa tour dans le Quartier des sciences.", { type: "stage", build: "lighthouse", n: 2 });
  F[5].objectives.push({ id: "m_phare_fin", line: "minute", text: "Finis le phare : sa machinerie et ses rails. L’allumer ouvre l’âge 6.", when: { type: "grown", build: "grow_research5", n: 1, kind: "lighthouse" } });
  chain(5, "m_greatforge", ["m_phare_fin"]);
  F[6].objectives.find((o: any) => o.id === "m_greatforge").id = "m_phare_fin";
  cut("p_greatforge", "un seul monument par âge");
  reword(5, "p_lighthouse", "Une grande lumière sur la ville : bâtis le phare.", { type: "age", n: 6 });
  for (const id of ["m_viaduct_piles", "m_viaduct_arches", "p_viaduct"]) cut(id, "le viaduc n’est plus un monument");
  ask(6, "m_station", "station", "Recherche « La gare », puis ajoute-la aux grands entrepôts : les trains s’y arrêtent.");
  ask(6, "m_viaduct", "viaduct", "Recherche « Le viaduc », puis ajoute-le aux grands entrepôts : le train passe la vallée.");
  ask(6, "m_powerplant", "powerplant", "Ajoute une centrale à la cité électrique, nourrie de charbon.");
  ask(6, "m_pole", "pole", "Recherche les poteaux, puis ajoute un transformateur : le courant arrive aux ateliers.");
  ask(6, "m_antenna", "antenna", "Finis l’antenne du Quartier des sciences : elle ouvre l’âge 7.");
  quest(7, "m_fusee", "Le savoir passe en premier : recherche « Le quartier de la fusée », puis fonde-le.", { type: "grown", build: "grow_research7", n: 1 });
  quest(7, "m_usines", "Recherche « Les usines du ciel », puis fonde-les.", { type: "grown", build: "grow_craft7", n: 1 });
  quest(7, "m_portciel", "Recherche « Le port du ciel » : les pièces de la fusée prennent de la place.", { type: "grown", build: "grow_store7", n: 1 });
  chain(7, "m_antenna", ["m_fusee", "m_usines", "m_portciel", "m_oil_res"]);
  chain(7, "m_belt_res", ["m_engine_res", "m_engine9", "m_hull_res", "m_hull", "m_ration_res"]);
  ask(7, "m_oilwell", "oilwell", "Pose un camp de mineurs sur le filon noir, avec un puits de pétrole.");
  ask(7, "m_pad", "launchpad", "Finis le pas de tir du quartier de la fusée.");
  for (const [id, k, text] of [["m_rocket1", "rocket_engines", "Pose les moteurs sur le pas de tir."], ["m_rocket2", "rocket_hull", "Dresse la coque au-dessus des moteurs."], ["m_rocket3", "rocket_cabin", "Installe la cabine : des vivres et un calculateur."], ["m_rocket4", "rocket_tanks", "Fais le plein des réservoirs, puis embarque : tu pars, la ville reste."]]) quest(7, id, text, { type: "grown", build: "grow_research7", n: 1, kind: k });
  chain(7, "m_pad", ["m_rocket1", "m_rocket2", "m_rocket3", "m_rocket4"]);
  delete entry(7, "objectives", "m_rocket4").next;
  reword(7, "p_launch", "Assemble la fusée : les étoiles t’attendent.", { type: "grown", build: "grow_research7", n: 1, kind: "rocket_tanks" });
}
// ------------------------------------------------ des quêtes qui disent la recherche à faire, et les bons nombres
{
  const QUETES: [number, string, string][] = [
    [2, "m_flax", "Recherche « Le lin », puis ajoutes-en à ton Camp de récolte, près des fleurs violettes (une cour d'abord, s'il est à l'étroit)."],
    [2, "m_engraver", "Recherche « Préparateur de sève », puis ajoute-le à ta Maison du savoir : avec des planches et du lin (fleurs violettes), il fait les fioles de sève."],
    [2, "m_loom", "Recherche « Le tissage », puis ajoute un métier à tisser à ta Cour des artisans : 3 lins font 1 toile."],
    [2, "m_kiln", "Recherche « Le four à briques », puis ajoute-le à ta Cour des artisans : 2 argiles et 1 charbon font 3 briques."],
    [3, "m_framer_part", "Recherche « Les poutres », puis ajoute un charpentier de poutres à ta Manufacture."],
    [3, "m_timber", "Recherche « La réserve à poutres », puis ajoute-la à ton Entrepôt de pierre : de la place pour le beffroi."],
    [4, "m_salt", "Tes voisins de la côte tirent le sel de l'eau qui bout. Recherche « La saunerie », puis ajoute-la à tes Ateliers de la cité."],
    [4, "m_glassworks", "Recherche « Le verre », puis ajoute une verrerie à tes Ateliers de la cité : un grand feu, un peu de sel."],
    [4, "m_magasins_market", "Recherche « Halle marchande », puis ajoute-la à tes Magasins de la cité."],
    [5, "m_poulies_res", "Recherche « La poulie » : la tour du phare en demande."],
  ];
  for (const [age, id, text] of QUETES) reword(age, id, text);
  quest(7, "m_jardins7", "Recherche « Les jardins du ciel », puis fonde-les : des tours claires, avec des arbres à chaque étage.", { type: "grown", build: "grow_home7", n: 1 });
  chain(7, "m_chip", ["m_jardins7", "m_alloy_res"]);
  // le feu est la place du hameau : le guide l'y fait bâtir
  F[1].texts.tuto_fire_do = "Clique sur ton hameau (sous la flèche), puis ajoute la Grande place. Son feu attire les habitants.";
  F[1].texts.tuto_fire_where = "Ouvre le hameau (sous la flèche) et donne ce qui manque.";
  F[1].texts.tuto_hut_do = "Appuie sur {key}, puis clique sur « Le hameau de huttes ». Deux habitants y dormiront. Apporte ensuite de quoi bâtir sa première hutte.";
  F[1].texts.tuto_hut_where = "Clique sur l'herbe, là où sera ton camp.";
}

// ------------------------------------------------ des blocs qui ont changé de rôle (mecaniques.ts) : leur nom et leur texte le disent
{
  const say = (quarter: RegExp, id: string, text: string, name?: string) => {
    const l = kindsOf((q, k) => quarter.test(q) && k.id === id);
    if (!l.length) throw new Error(`bloc absent : ${quarter} ${id}`);
    note(l[0].age, `Bloc « ${l[0].k.name} » (${l[0].b.id})`, l[0].k.text, `${name ? `${name} : ` : ""}${text}`, "le texte promettait ce que le bloc ne donne plus");
    for (const { k } of l) k.text = text, name && (k.name = name);
  };
  const craft = /^grow_craft/, home = /^grow_home/;
  // l'alchimiste et le préparateur font leurs fioles au centre du savoir : dans les ateliers, ce sont des bonus, sans recherche, comme aux âges 2 et 3
  say(craft, "alchemist3", "On y essaie, on y corrige : chaque lot rend plus.", "Atelier d’essai");
  say(craft, "engraver2", "Le compagnon montre les bons gestes : les ateliers vont plus vite.", "Loge du compagnon");
  for (const { k } of kindsOf((q, k) => craft.test(q) && ["alchemist3", "engraver2"].includes(k.id))) delete k.unlock;
  for (const id of ["gate5", "gate6"]) say(craft, id, "Un passage sous la halle : il ouvre une 2e branche de métiers dans le quartier.");
  say(/^grow_research5$/, "gate5", "Un passage sous l’horloge : il ouvre la Machine à calculer.");
  say(/^grow_store5$/, "gate5", "Un passage et son palan : de la place pour d’autres réserves.");
  say(home, "gate3", "Un passage sous la maison, entre deux autres : 2 lits d’artisans, et il ouvre la Maison d’artisan.");
  say(home, "gate4", "Une voûte sous la maison, entre deux autres : 2 lits de citadins, et elle ouvre la Grande maison.");
  say(home, "gate5", "Un passage sous l’immeuble : 2 lits de citadins, et il ouvre l’Immeuble d’angle.");
  say(home, "gate6", "Un passage planté entre deux tours : 4 lits de citadins, et il ouvre la Tour à la piscine et les Tours jumelles.");
  say(home, "terrace4", "Une maison basse et sa terrasse plantée : ceux qui habitent ici travaillent mieux.");
  say(home, "lift6", "Une cage de verre contre la façade : ceux qui habitent ici travaillent mieux.");
  say(home, "winter5", "Une verrière et ses plantes : ceux qui habitent ici mangent moins.");
  say(home, "winter6", "Des plantes toute l’année : ceux qui habitent ici mangent moins.");
}
Deno.writeTextFileSync(`${OUT}accueil.json`, JSON.stringify({ description: "Où va chaque bâtiment qui se posait seul. Écrit par agent-tools/archive/seven-ages/modifier.ts.", dehors: ["slab", "woodpile"], blocs: accueil, fusee, outillage, retires }, null, 1) + "\n");

// ------------------------------------------------ les gisements de la carte de départ
const items = JSON.parse(Deno.readTextFileSync(`${ROOT}iso-config/generator-map/bois-vallee/items.json`)), dep = structuredClone(items.deposits);
const stone = dep.kinds.find((k: any) => k.ore === "vox_ore_stone"), clay = dep.kinds.find((k: any) => k.ore === "vox_ore_clay");
stone.total = [12000, 120000], stone.size = [4, 6];
dep.start.find((s: any) => s.ore === "vox_ore_stone").r = 5;
clay.amount = [250, 16000];
Deno.writeTextFileSync(`${OUT}gisements_bois-vallee.json`, JSON.stringify(dep, null, 2) + "\n");
note(2, "Gisements de pierre", "200 à 3 000 pièces par gisement", "12 000 à 120 000", "le premier gisement ne suffit pas à l’âge 2");
note(2, "Gisements d’argile", "80 à 8 000 par case", "250 à 16 000 par case", "l’argile manque à l’âge 6");

// ------------------------------------------------ décisions du 28/12/2026 : ni mystère, ni pièces de capsule ; on part seul
{
  // la fusée n'attend plus les sept pièces retrouvées et réparées
  const names = Object.values(F).flatMap((f: any) => f.parts ?? []).map((p: any) => p.name).join(", "), lost = /_(broken|fixed)$/;
  for (const f of Object.values(F) as any[]) {
    delete f.parts;
    for (const list of ["items", "recipes"]) if (f[list]) f[list] = f[list].filter((x: any) => !lost.test(x.id));
    for (const key of Object.keys(f.texts ?? {})) if (/^item_use_.*_(broken|fixed)$/.test(key)) delete f.texts[key];
  }
  const drop = (age: number, id: string) => { F[age].objectives = F[age].objectives.filter((o: any) => o.id !== id); };
  const before = (age: number, id: string) => F[age].objectives.find((o: any) => o.next === id);
  /** Takes out the last long quest of an age: the next age then follows the one before it. */
  const cutLast = (age: number, id: string) => { const o = before(age, id); delete o.next; drop(age, id); F[age + 1].objectives.find((x: any) => x.id === id).id = o.id; };
  cutLast(5, "l_solar"), cutLast(6, "l_navcore");
  before(6, "l_computer").next = entry(6, "objectives", "l_computer").next, drop(6, "l_computer");
  note(1, "Pièces de la capsule", `sept pièces à retrouver et à réparer, demandées au décollage : ${names}`, "retirées, avec leurs objets, leurs réparations et leurs quêtes", "on les oubliait jusqu’à la fin ; la fusée se construit entièrement en ville");

  // l'histoire dit où l'on va, sans énigme
  const say5 = "Ils te font une place près du feu. Avec eux, tu vas bâtir de quoi repartir.";
  note(1, "Dernière phrase d’ouverture", F[1].texts.story_5, say5, "plus de mystère : le but est dit tout de suite"), F[1].texts.story_5 = say5;
  for (const [age, id, text] of [[1, "relic_hands", "Des mains peintes sur la pierre, en rouge et en ocre."], [3, "relic_library", "Des rouleaux secs, encore lisibles."], [4, "relic_tower", "Une tour couchée dans l'herbe. Son verre est encore bon."]] as [number, string, string][]) {
    const r = entry(age, "relics", id);
    note(age, `Lieu « ${r.name} »`, r.text, text, "plus de mystère"), r.text = text;
  }
  for (const [age, text] of [[4, "Une cloche de cuivre sonne sur le bourg. Il est temps de bâtir en pierre."], [7, "L'antenne est debout : elle guidera la fusée. Il est temps de repartir."]] as [number, string][]) {
    const a = F[age].ages[0];
    note(age, "Texte de l’âge", a.text, text, "plus de mystère : personne n’appelle, personne ne répond"), a.text = text;
  }
  const again = (age: number, id: string, text: string, why: string, when?: any) => { const o = entry(age, "objectives", id); note(age, `Quête « ${id} »`, o.text, text, why), o.text = text; if (when) o.when = when; };
  again(6, "m_antenne_res", "Une fusée se guide de loin. Recherche l'antenne.", "plus de mystère");
  again(6, "p_antenna", "De quoi guider une fusée : bâtis l'antenne.", "plus de mystère");

  // les voisins sont seulement nommés : leur rôle se décide plus tard
  again(2, "m_ironfind", "Passe la rivière vers l'est. Des voisins vivent par là, au bord de l'eau et dans la forêt. Touche le minerai bleu.", "dire qu’il y a des voisins");
  again(3, "m_cuivre", "Le métal orange dort au fond de la forêt de pins. Tes voisins du Haut-Col en creusent aussi. Apprends à le reconnaître.", "dire qu’il y a des voisins");
  again(4, "m_salt", "Tes voisins de la côte tirent le sel de l'eau qui bout. Recherche « La saunerie », puis ajoute-la à tes Ateliers de la cité.", "dire qu’il y a des voisins");

  // des buts à la taille de l'âge
  const crowd = "le but était dépassé dès le début de l’âge";
  again(2, "l_people", "Un hameau de 60 habitants.", crowd, { type: "population", n: 60 });
  again(4, "l_city", "Une cité vivante compte 200 habitants.", crowd, { type: "population", n: 200 });
  again(5, "l_town", "Un grand bourg : 330 habitants.", crowd, { type: "population", n: 330 });
  again(7, "l_village", "Une grande ville t'entoure : 580 habitants.", crowd, { type: "population", n: 580 });
  // 330 habitants, c'est la fin de l'âge : ce but passe en dernier, il ne retient plus les autres
  before(5, "l_town").next = entry(5, "objectives", "l_town").next, delete entry(5, "objectives", "l_town").next;
  entry(5, "objectives", "l_rail").next = "l_town", F[6].objectives.find((o: any) => o.id === "l_rail").id = "l_town";
  const bread = entry(2, "objectives", "l_bread");
  drop(2, "l_bread"), delete entry(2, "objectives", "l_people").next;
  F[3].objectives.push({ id: "l_people", next: "l_bread" }, bread);
  note(3, "Quête « l_bread »", "à l’âge 2", "à l’âge 3", "elle demande la Manufacture, qui arrive à l’âge 3");
}

// ------------------------------------------------ le commerce avec les villages (commerce.md) : le Comptoir, un par quartier de stockage
F[1].settings.trade = { keep: 20, most: 4, postMost: 6, speed: 2, stay: 10 };
Object.assign(F[1].texts, {
  trade_no_post: "Il faut un comptoir.", trade_no_path: "Aucun chemin ne mène à ce village.", trade_no_worker: "Personne au comptoir pour cette route.",
  trade_no_wants: "Il manque : {item} ({need} en réserve, garde comprise).", trade_full_limit: "La limite de chaque marchandise est atteinte.", trade_full_store: "Les réserves sont pleines.",
  trade_too_many: "Pas plus de {n} marchands ici.", trade_no_way: "Aucun passage possible jusqu'à ce village.", trade_linked: "Un chemin mène déjà à ce village.", trade_building: "Le chemin est en cours.", trade_no_depot: "Il faut d'abord une réserve.",
});
F[2].builds.push({ id: "tradepost", name: "Comptoir", building: "relais", look: "relais", role: "trade", age: 2, seconds: 5, cost: st("8wood 4rope 4stone"), places: 6, hidden: true });
for (const [age, quarter, cost] of [[2, "grow_store2", "8wood 4rope 4stone"], [3, "grow_stone", "8plank 4cutstone 2rope"], [4, "grow_store4", "12plank 6cutstone 2basket"], [5, "grow_store5", "10plank 8brick 4rope"]] as const) {
  kind(age, quarter, "trade", "Comptoir", "Ses marchands vont échanger avec les villages reliés par un chemin.", st(cost), { gives: { work: { build: "tradepost" } } });
  const k = at(age, quarter).grows.kinds.at(-1)!;
  k.role = "bonus", k.most = 1;
  note(age, `Bloc « Comptoir » (${quarter})`, "absent", say(st(cost)), "le commerce avec les villages remplace leurs cadeaux");
}

// ------------------------------------------------ les stocks d'atelier, l'équipement des porteurs, des chemins plus rapides
F[1].settings.workshopStock = { perWorkshop: 1, most: 60 };
F[1].settings.carriers = [
  { name: "Sangles et paniers", load: 0.25, cost: st("8plank 4cutstone") },
  { name: "Brouettes solides", load: 0.25, cost: st("10brick 10plank") },
  { name: "Charrettes légères", load: 0.25, cost: st("8beam 12brick") },
];
F[1].texts.carriers_level = "Il faut le palier {n}.";
for (const [age, kind, speed] of [[1, "planks", 1.4], [1, "stone", 2], [2, "gravel", 1.7], [4, "flagstone", 2.1]] as const) F[age].settings.pathKinds[kind].speed = speed;
note(2, "Chemins", "planches 1,3 ; gravier 1,45 ; pierre 1,6 ; dalles 1,9", "planches 1,4 ; gravier 1,7 ; pierre 2 ; dalles 2,2", "un meilleur chemin doit se sentir");
note(1, "Réserves des ateliers d’un quartier", "le stock d’entrée du métier", "ce stock fois 1 + le nombre d’ateliers du quartier, 60 au plus", "un porteur chargé n’y arrivait plus en une fois");
note(2, "Équipement des porteurs (réserves)", "absent", "3 niveaux de + 25 % de charge, au plus le palier de la réserve", "les longs trajets");

// ------------------------------------------------ écriture et contrôle du jeu
for (const [n, f] of Object.entries(files)) Deno.writeTextFileSync(`${OUT}${n}.json`, formatPhase(f));
Deno.writeTextFileSync(`${OUT}changements.json`, JSON.stringify(log, null, 2) + "\n");
const merged = mergePhases(files), checked = checkRules(merged.value) as any;
const problems = [...merged.problems, ...(checked.problems ?? [])];
console.log(`${log.length} changements, ${problems.length} problème(s) relevé(s) par le contrôleur du jeu`);
for (const p of problems) console.log(" -", p);
