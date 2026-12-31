/**
 * Refait les pages de ce dossier à partir de ../regles (à lancer après modifier.ts, ou après une retouche à la main).
 *   deno run -A --no-check --config deno.json agent-tools/archive/seven-ages/generer.ts
 */
import { catalog, quartersOf } from "../../../apps/quarter-inventory/web/blocks/inventory.ts";
import { BUILDINGS } from "../../../libs/engine/generator/building/tests/buildings.ts";
import { normalizeConfig } from "../../../libs/engine/generator/building/config/normalize.ts";
import { patches } from "./gisements.ts";
import pictures from "../../../libs/web/itemIconsData.json" with { type: "json" };
import { itemAge } from "../../../libs/engine/game/sites/levels.ts";
import { BLOCS, type Bloc, BRANCHES, CHOIX, DEMANDE, DEMANDE_BLOC, GARDE, LIMITES, LITS_LIBRES, LOT, MALUS, MECANIQUES, MINEURS_PAR_SITE, MONUMENT, FOULE, PAR_DECO, PAR_REPOS, place, PAR_BONUS, PAR_BONUS_TERRE, PLAFOND, PLAFOND_TERRE, PLANS, REPOUSSE, RESERVES, STOCK_SPECIAL, TERRAIN, TERRE, VAGUES, VOISINES } from "./mecaniques.ts";
import { type AgeInput, type Options, simulate, type Task } from "./simuler.ts";
import { harvestRuleFor, modelInput, readRulesDir, researchOrder, TYPE, VIAL_AGE, VIALS } from "./regles.ts";

const HERE = new URL("../seven-ages/", import.meta.url).pathname, DIR = new URL("../../../documents/refonte-ages/", import.meta.url).pathname, ROOT = new URL("../../../", import.meta.url).pathname;
const R = readRulesDir(`${DIR}regles`), OLD = readRulesDir(`${ROOT}documents/refonte-ages/avant`), { rules } = R;
const IMG: Record<string, string> = JSON.parse(Deno.readTextFileSync(`${HERE}images.json`));
const M = new Function(Deno.readTextFileSync(`${HERE}modele.js`) + "; return { DEFAULTS, solve, view, workRate, MINERAL, NEEDS, classMix };")(), P = M.DEFAULTS, ACC = JSON.parse(Deno.readTextFileSync(`${DIR}regles/accueil.json`)) as { dehors: string[]; blocs: Record<string, { age: number; quartier: string; bloc: string }>; fusee: string[]; retires: string[] }, G = modelInput(R, ACC);
/** The quarters of this rework that have no drawing yet: the catalogue of the game does not know them. */
const NEUFS = new Set(["grow_mine2", "grow_research7", "grow_craft7", "grow_store7", "grow_home7"]);
const CHANGES: any[] = JSON.parse(Deno.readTextFileSync(`${DIR}regles/changements.json`)), T = JSON.parse(Deno.readTextFileSync(`${HERE}textes.json`));
const AGES = [1, 2, 3, 4, 5, 6, 7], COL = ["#b08a5a", "#4caf6a", "#3d9be0", "#9b7ad6", "#e0813a", "#d9527a", "#35bdb2"], col = (a: number) => COL[(a - 1) % 7];
const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const r1 = (x: number) => x >= 1000 ? Math.round(x).toLocaleString("fr-FR") : x >= 10 ? String(Math.round(x)) : String(Math.round(x * 10) / 10).replace(".", ",");
const nm = (i: string) => G.items[i]?.n ?? rules.items.find((x: any) => x.id === i)?.name ?? i;
/** The picture of a thing in the game, written once in ../icones. */
const PIC = pictures as Record<string, string>, drawnIcons = new Map<string, string>();
Deno.mkdirSync(`${DIR}icones`, { recursive: true });
const icon = (i: string) => {
  if (!PIC[i]) return "";
  if (!drawnIcons.has(i)) {
    const [head, data] = PIC[i].split(","), file = `${i}.${head.includes("png") ? "png" : "webp"}`;
    Deno.writeFileSync(`${DIR}icones/${file}`, Uint8Array.from(atob(data), (c) => c.charCodeAt(0))), drawnIcons.set(i, `icones/${file}`);
  }
  return drawnIcons.get(i)!;
};
const ic = (i: string) => icon(i) ? `<img class="ic" loading="lazy" src="${icon(i)}" alt="${esc(nm(i))}" title="${esc(nm(i))}">` : "";
const thing = (i: string) => `<span class="th">${ic(i)}${esc(nm(i))}</span>`;
/** Many things: the pictures alone, the name under the mouse. */
const things = (l: string[], most = 99) => l.length > 4 || l.length > 1 && most < 99 ? `<span class="many">${l.slice(0, most).map(ic).join("")}${l.length > most ? `<small>+${l.length - most}</small>` : ""}</span>` : l.map(thing).join(" ");
const pic = (src?: string, t = "") => src ? `<a href="../../../agent-tools/${src}" target="_blank" title="${esc(t)}"><img loading="lazy" src="../../../agent-tools/${src}" alt="${esc(t)}"></a>` : `<span class="mut">${esc(t) || "sans image"}</span>`;
const badge = (a: number, t = `âge ${a}`) => `<b class="b" style="background:${col(a)}">${t}</b>`;
const table = (head: string[], rows: [number, ...unknown[]][]) => rows.length ? `<div class="scroll"><table><thead><tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.map(([a, ...c]) => `<tr${a ? ` data-a="${a}" style="--c:${col(a)}" class="aged"` : ""}>${c.map((x) => `<td>${x}</td>`).join("")}</tr>`).join("")}</tbody></table></div>` : `<p class="mut">Rien à cet âge.</p>`;
const stacks = (l: any[] = [], k = 1) => l.map((s) => `<span class="th">${ic(s.id)}${Math.max(1, Math.round(s.n * k))} ${esc(nm(s.id))}</span>`).join(" ") || "gratuit";
const vials = (l: any[] = []) => l.filter((s) => VIAL_AGE[s.id]).map((s) => `<span class="v" style="border-color:${col(VIAL_AGE[s.id])}">${ic(s.id)}${s.n} ${esc(nm(s.id))} <small>savoir ${VIAL_AGE[s.id]}</small></span>`).join(" ") + (l.some((s) => !VIAL_AGE[s.id]) ? ` <small>+ ${stacks(l.filter((s) => !VIAL_AGE[s.id]))}</small>` : "") || `<span class="mut">offert</span>`;

// ------------------------------------------------ quarters and references
const QN: Record<string, [string, string]> = { research: ["Centre du savoir", "SAV"], craft: ["Ateliers", "ATE"], harvest: ["Récolte végétale", "REC"], mineral: ["Mines", "MIN"], farm: ["Ferme et cuisine", "FER"], store: ["Stockage", "STO"], home: ["Maisons", "MAI"], town: ["Hors quartier", "VIL"] };
const ROWS = ["research", "craft", "harvest", "mineral", "farm", "store", "home", "town"];
const quarterDefs = rules.builds.filter((b: any) => b.grows).map((b: any) => ({ id: b.id, def: b, type: TYPE(b.id), age: R.buildAge[b.id] })) as any[];
const kinds = quarterDefs.flatMap((q) => q.def.grows.kinds.filter((k: any) => !k.way).map((k: any) => ({ q, k, a: R.kindAge[`${q.id}/${k.id}`] })));
const unlockName = new Map<string, string>(rules.unlocks.map((u: any) => [u.id, u.name])), unlockOf = new Map<string, any>(rules.unlocks.map((u: any) => [u.id, u]));
const configs = new Map(Object.entries(BUILDINGS).map(([id, c]) => [id, normalizeConfig(structuredClone(c) as any)]));
const KEY = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const STARS = /etoile|lunette|coupole|planetarium|globe|parabole|anneau|phare/;
/** The order that numbers the references: it stays whatever the order of the inventory, so that a reference keeps its block. */
const RANKS = [["slim"], ["body"], ["grow"], ["passage", "gallery"], ["lean", "nook"], ["head"], ["alone"], ["thing", "path"], ["garden"], ["yard"], ["court"]];
const rank = (sort: string) => RANKS.findIndex((r) => r.includes(sort));
const SHAPE: Record<string, string> = { body: "forme découpée", passage: "passage", head: "bout d’aile", lean: "bloc adossé", nook: "bloc d’angle", slim: "forme découpée, 2 de large", alone: "bloc isolé", grow: "case par case", gallery: "galerie de cour", path: "bord de chemin", thing: "décor isolé", garden: "champ", yard: "plein air", court: "place" };
/** What each store takes ("*": anything); a store that is not listed keeps the rule of the game, things of its age. */
const STOCK: Record<string, string[]> = { ...Object.fromEntries(Object.entries(JSON.parse(Deno.readTextFileSync(`${DIR}regles/stockage.json`))).filter(([k]) => k.startsWith("research/"))) as any, ...Object.fromEntries(Object.entries(RESERVES).map(([k, [, l]]) => [k, l.split(" ")])), "research/brain6": ["dispatch", "tape"], "research/memory7": ["chip"] };
/** The list of a store; the reserve of age 1 and that of age 2 share their name. */
const stockOf = (type: string, kind: string | undefined, storeAge?: number) => STOCK[`${type}/${kind}`] ?? (type === "store" && kind === "reserve" && storeAge !== 1 ? STOCK["store2/reserve"] : undefined);
const groupOf = (type: string, kind: string | undefined, storeAge?: number) => RESERVES[`${type}/${kind}`]?.[0] ?? (type === "store" && kind === "reserve" ? storeAge === 1 ? "Tout l’âge 1" : RESERVES["store2/reserve"][0] : undefined);
const heartOf = (q: any) => [...q.def.grows.kinds].filter((k: any) => !k.way).sort((a: any, b: any) => (b.seats?.n ?? 0) - (a.seats?.n ?? 0))[0];
const catalogue = catalog(quartersOf(rules).filter((q: any) => !NEUFS.has(q.def.id)), configs) as any[];
const ALIAS: Record<string, string> = { pine_nursery: "nursery", FP: "patio1", grove: "woodlot" };
const imgOf = (q: string, t: string): string | undefined => IMG[`q/${q}/${t}`] ?? IMG[`q/${q}/${ALIAS[t]}`] ?? Object.entries(IMG).find(([k]) => k.startsWith(q.replace(/^/, "q/").slice(0, 8)) && k.endsWith(`/${t}`))?.[1];
/** The rules name some drawings otherwise: "FP" is the court of the quarter, "grove" its plantation. */
const drawn = (k: any, target: string) => k.target === target || (k.target === "FP" && /^patio\d$/.test(target)) || (k.target === "grove" && target === "woodlot");
const refs: any[] = [];
{
  const n = new Map<string, number>(), sorted = catalogue.map((e) => {
    // the quarter of an older age may have got the block later: its own age is the one of the rule that adds it
    const type = e.quarter.type, ages = kinds.filter((x) => x.q.type === type && drawn(x.k, e.target) && x.q.age <= e.age).map((x) => x.a);
    return { e, a: ages.length ? Math.max(e.age, Math.min(...ages)) : e.age, type };
  }).sort((x, y) => x.a - y.a || ROWS.indexOf(x.type) - ROWS.indexOf(y.type) || x.e.age - y.e.age || rank(x.e.sort) - rank(y.e.sort) || x.e.name.localeCompare(y.e.name, "fr"));
  for (const { e, a, type } of sorted) {
    const same = kinds.filter((x) => x.q.type === type && drawn(x.k, e.target)), here = same.find((x) => x.k.id === "grove") ?? same.find((x) => x.q.id === e.quarter.def.id) ?? same[0], k = here?.k;
    if (k) e.name = k.name;
    const g = new Set(e.gives.map((x: any) => x.what)), own = e.gives.filter((x: any) => x.what !== "seats").map((x: any) => x.text).join(", "), work = k?.gives?.work?.build, W = work && rules.builds.find((b: any) => b.id === work), seat = k?.seats ?? W?.seats;
    let role = "Décor", effect = "embellit le quartier", state = "existe";
    const out = W?.workshop?.out?.map((o: any) => nm(o.id)).join(", ");
    const former = !k && OLD.rules.builds.filter((b: any) => b.grows && TYPE(b.id) === type).flatMap((b: any) => b.grows.kinds).find((x: any) => x.target === e.target);
    const heart = /^Cœur/.test(e.name);
    if (heart) e.name = "Cœur du quartier";
    if (former) e.name = `${former.name}, ancien dessin`;
    if (!k && !heart) role = "Dessin libre", effect = former ? "déplacé au centre du savoir ou retiré" : "aucune règle ne le pose", state = "à réutiliser";
    else if (heart) role = "Place centrale", effect = "fonde le quartier, on s’y repose";
    else if (W?.planter) role = "Culture", effect = `sème : ${nm(W.planter.item)}`;
    else if (g.has("grove")) role = "Culture", effect = "terrain pour la pépinière";
    else if (g.has("beds")) role = e.sort === "lean" || e.sort === "nook" ? "Extension de maison" : "Logement", effect = own;
    else if (g.has("room")) role = "Stockage", effect = (stockOf(type, k?.id, k?.gives?.storeAge) ? `${stockOf(type, k?.id, k?.gives?.storeAge)!.map(nm).join(", ")} : ` : k?.gives?.storeAge ? `objets de l’âge ${k.gives.storeAge} : ` : "") + own;
    else if (/^study/.test(work ?? "")) role = "Recherche", effect = `2 places pour chercher (savoir ${work.slice(5)})`;
    else if (g.has("porters")) role = "Porteurs", effect = own;
    else if (g.has("hands")) role = "Bras en plus", effect = own;
    else if (W && (W.workshop || W.extractor || W.power || ["slab", "hearth", "beltarm", "pole", "silos", "steamengine"].includes(work))) {
      const vial = W.workshop?.out?.some((o: any) => VIAL_AGE[o.id]);
      role = vial ? "Fabrique de fioles" : W.extractor ? "Récolte" : out ? "Atelier" : "Machine", effect = out ? `produit : ${out}` : W.extractor ? `récolte : ${nm(W.extractor.item)}` : W.name;
    } else if (e.sort === "court" || /^yard/.test(k?.id ?? "")) role = "Place de repos", effect = type === "store" ? "ouvre 5 réserves de plus" : "aère le quartier : sans elle, moins de métiers";
    else if (type === "research" && STARS.test(KEY(e.name))) role = "Astronomie", effect = "points de trajectoire pour la fusée", state = "à coder";
    else if (e.sort === "lean" || e.sort === "nook") role = "Amélioration", effect = "collée à un métier : +20 % de cadence", state = "à coder";
    else if (e.sort === "head") role = "Couronnement", effect = "au bout d’une aile : +10 % pour l’aile, un seul par aile", state = "à coder";
    else if (e.sort === "passage" || e.sort === "gallery" || g.has("link")) role = "Liaison", effect = "les deux bâtiments se passent leurs objets sans porteur", state = "à coder";
    else if (seat) role = "Place de repos";
    else if (W) role = "Service", effect = work === "stable" ? "élève les chevaux" : W.name;
    if (seat) effect = `${effect === "embellit le quartier" ? "" : `${effect} ; `}${seat.n} place${seat.n > 1 ? "s" : ""} pour se reposer`;
    const key = `${QN[type][1]}${a}`, i = (n.get(key) ?? 0) + 1;
    n.set(key, i);
    refs.push({ ref: `${key}-${String(i).padStart(2, "0")}`, name: e.name, age: a, type, q: e.quarter.def.id, kind: k?.id ?? e.target, target: e.target, shape: SHAPE[e.sort] ?? e.sort, role, effect, state, seat, unlock: k?.unlock, cost: k?.cost ?? [], work, img: imgOf(e.quarter.def.id, e.target), used: [...new Set(e.used.map((q: any) => q.age))] });
  }
  // the crops reuse the drawing of the plantation: the catalogue, one entry a drawing, does not see them
  for (const { q, k, a } of kinds) if (!refs.some((r) => r.type === q.type && r.kind === k.id) && a === 2 && q.id === "grow_harvest1" && k.target === "grove") {
    const key = `REC2`, i = (n.get(key) ?? 0) + 1, W = rules.builds.find((b: any) => b.id === k.gives?.work?.build);
    n.set(key, i), refs.push({ ref: `${key}-${String(i).padStart(2, "0")}`, name: k.name, age: 2, type: "harvest", q: q.id, kind: k.id, target: k.target, shape: "champ", role: "Culture", effect: W ? `sème : ${nm(W.planter.item)}` : "le terrain où la pépinière plante", state: W ? "dessin repris de la Plantation" : "existe", unlock: k.unlock, cost: k.cost, work: W?.id, img: IMG["q/grow_harvest1/woodlot"], used: [2] });
  }
  // the blocks that were buildings of their own, and those of the new quarters: no drawing of the quarter shows them yet
  const seen = new Set(refs.map((r) => `${r.type}/${r.kind}`));
  for (const { q, k, a } of [...kinds].sort((x, y) => x.a - y.a)) {
    if (seen.has(`${q.type}/${k.id}`) || !(NEUFS.has(q.id) || `${q.id}/${k.id}` in ACC.outillage || Object.values(ACC.blocs).some((x) => x.quartier === q.id && x.bloc === k.id))) continue;
    seen.add(`${q.type}/${k.id}`);
    const W = rules.builds.find((b: any) => b.id === k.gives?.work?.build), v = k.gives ?? {}, mon = W?.role === "totem" || W?.role === "launchpad", key = `${QN[q.type][1]}${a}`, i = (n.get(key) ?? 0) + 1, seat = k.seats ?? W?.seats, img = W && IMG[`b/${W.id}`] || (k.id === "tower" ? IMG["b/tower"] : undefined) || IMG[`b/${ACC.outillage[`${q.id}/${k.id}`]}`];
    n.set(key, i);
    const vial = W?.workshop?.out?.some((o: any) => VIAL_AGE[o.id]), role = mon ? "Monument" : ACC.fusee.includes(k.id) ? "Fusée" : W?.extractor ? "Récolte" : vial ? "Fabrique de fioles" : W?.workshop ? "Atelier" : W?.planter ? "Culture" : /^study/.test(W?.id ?? "") ? "Recherche" : v.beds ? "Logement" : v.capacity ? "Stockage" : W ? "Service" : seat ? "Place de repos" : "Décor";
    const effect = mon ? W.role === "totem" ? `ouvre l’âge ${W.ageUp}` : "la fusée se pose dessus" : ACC.fusee.includes(k.id) ? "un morceau de la fusée" : W?.extractor ? `récolte : ${nm(W.extractor.item)}` : W?.workshop ? `produit : ${W.workshop.out.map((o: any) => nm(o.id)).join(", ")}` : W?.planter ? `sème : ${nm(W.planter.item)}` : /^study/.test(W?.id ?? "") ? "2 places pour chercher (savoir 7)" : v.beds ? `${v.beds} lits` : v.capacity ? `${v.capacity} places` : "embellit le quartier";
    refs.push({ ref: `${key}-${String(i).padStart(2, "0")}`, name: k.name, age: a, type: q.type, q: q.id, kind: k.id, target: k.target, shape: mon ? "grand bloc, bâti par étapes" : ACC.fusee.includes(k.id) ? "posé sur le pas de tir" : "bloc du quartier", role, effect, state: ACC.outillage[`${q.id}/${k.id}`] ? "dessin repris d’un bâtiment retiré" : a === 7 ? "à redessiner" : img ? "dessin à faire entrer dans le quartier" : "à dessiner", seat, unlock: k.unlock, cost: k.cost ?? [], work: W?.id, img, used: AGES.filter((x) => x >= a && !quarterDefs.some((y) => y.type === q.type && y.age > q.age && y.age <= x && q.type === "research")) });
    if (img) IMG[`q/${q.id}/${k.target}`] ??= img;
  }
  for (const id of ACC.dehors) {
    const b = rules.builds.find((x: any) => x.id === id), i = (n.get("VIL1") ?? 0) + 1;
    n.set("VIL1", i), refs.push({ ref: `VIL1-${String(i).padStart(2, "0")}`, name: b.name, age: 1, type: "town", q: "", kind: id, target: id, shape: "posé seul", role: id === "slab" ? "Établi du début" : "Stockage", effect: id === "slab" ? "tu y fabriques tes premiers outils" : `${b.capacity} pièces rangées, tout objet`, state: "existe", seat: b.seats, unlock: id, cost: b.cost, work: id, img: IMG[`b/${id}`], used: [1, 2] });
  }
  // one name, one thing
  const names = new Map<string, any[]>();
  for (const r of refs) names.set(r.name, [...names.get(r.name) ?? [], r]);
  for (const l of names.values()) if (l.length > 1) for (const r of l) r.name += new Set(l.map((x) => x.age)).size === l.length ? ` (âge ${r.age})` : ` (${QN[r.type][0].toLowerCase()}, âge ${r.age})`;
}
// ------------------------------------------------ la mécanique des quartiers (mecaniques.ts)
const QTYPE: Record<string, string> = { craft: "Ateliers", harvest: "Récolte", farm: "Ferme", store: "Stockage", home: "Maisons", research: "Centre du savoir", mineral: "Mines" };
/** The rule of a block. In the workshops the old vial makers became bonus blocks. */
const meca = (type: string, kind: string | undefined, work?: string): (Bloc & { id: string }) | undefined => {
  const id = type === "craft" && work === "engraver" ? "craft/engraver" : type === "craft" && work === "scriptorium" ? "craft/alchemist" : type === "store" && work === "puits_fleuri" ? "store/flower" : `${type}/${kind}`;
  return BLOCS[id] && { ...BLOCS[id], id };
};
const mecaOf = (r: any) => meca(r.type, r.kind, r.work);
/** Blocks whose drawing goes to another kind of quarter: they leave the old one, in the pages and in the order of the researches. */
for (const [id, b] of Object.entries(BLOCS)) if (b.vers) {
  const [from, kind] = id.split("/"), to = b.vers, r = refs.find((x) => x.type === from && x.kind === kind);
  if (!r) { console.log("mécanique : bloc à déplacer introuvable", id); continue; }
  const k = kinds.find((x) => x.q.type === from && x.k.id === kind)!.k;
  for (const q of quarterDefs.filter((x) => x.type === from)) q.def.grows.kinds = q.def.grows.kinds.filter((x: any) => x.id !== kind);
  for (let i = kinds.length - 1; i >= 0; i--) if (kinds[i].q.type === from && kinds[i].k.id === kind) kinds.splice(i, 1);
  for (const q of quarterDefs.filter((x) => x.type === to)) q.def.grows.kinds.push(k), R.kindAge[`${q.id}/${kind}`] = Math.max(q.age, r.age), kinds.push({ q, k, a: Math.max(q.age, r.age) }), IMG[`q/${q.id}/${k.target}`] ??= r.img;
  Object.assign(r, { type: to, q: quarterDefs.filter((x) => x.type === to).pop().id, came: from });
  BLOCS[`${to}/${kind}`] = { ...b, vers: undefined }, delete BLOCS[id];
}
{ // the old school serves twice: in the first workshop, and in the camp of harvest
  const r = refs.find((x) => x.type === "craft" && x.kind === "school1");
  refs.push({ ...r, ref: "REC1-09", type: "harvest", q: "grow_harvest1", came: "craft" });
  // the court of the camp has the same drawing as the one of the farm
  refs.push({ ...refs.find((x) => x.type === "farm" && x.kind === "yard"), ref: "REC1-10", name: "Cour (récolte végétale, âge 1)", type: "harvest", q: "grow_harvest1" });
}
const oldKinds = OLD.rules.builds.filter((b: any) => b.grows).flatMap((b: any) => b.grows.kinds.map((k: any) => ({ type: TYPE(b.id), k })));
for (const r of refs) {
  const m = mecaOf(r);
  if (!m) continue;
  if (r.role === "Dessin libre") r.state = "dessin à remettre", r.cost = oldKinds.find((x: any) => x.k.target === r.target)?.k.cost ?? [{ id: "wood", n: 4 }, { id: "fiber", n: 2 }];
  else if (r.came) r.state = "change de quartier"; else r.state = m.avant ? "change de rôle" : r.state === "à coder" ? "existe" : r.state;
  if (m.nom) r.name = m.nom;
}
// an old drawing and its copy in a later quarter became the same block: one is enough
for (const id of ["craft/engraver", "craft/alchemist"]) { const l = refs.filter((r) => mecaOf(r)?.id === id); for (const r of l.slice(1)) l[0].used = [...new Set([...l[0].used, ...r.used])].sort(), refs.splice(refs.indexOf(r), 1); }
const FAMILLE = new Map(Object.entries(BRANCHES).flatMap(([type, l]) => Object.entries(l).flatMap(([id, [nom, works]]) => works.map((w) => [`${type}/${w}`, { id, nom }] as [string, { id: string; nom: string }]))));
const branchOf = (r: any) => FAMILLE.get(`${r.type}/${r.work ?? r.kind}`) ?? FAMILLE.get(`${r.type}/${r.kind}`);
const branchName = (type: string, id: string) => id === "principale" ? "la branche principale" : BRANCHES[type]?.[id]?.[0] ?? id;
/** Does the block of this quarter answer to this name (a build, or a kind)? */
const answers = (x: any, want: string) => x.k.id === want || x.k.gives?.work?.build === want;
const wantsOf = (type: string, kind: string, work?: string) => [...DEMANDE_BLOC[`${type}/${kind}`] ?? [], ...DEMANDE[work ?? kind] ?? DEMANDE[kind] ?? []];
const refFor = (type: string, want: string) => refs.find((r) => r.type === type && r.kind === want) ?? refs.find((r) => r.type === type && r.work === want);
const SURE: Record<string, [string, string]> = { vitesse: ["bonus", "de vitesse"], production: ["bonus", "de production"], capacite: ["store", "de places"], porteurs: ["worker", "d’objets par porteur"], marche: ["worker", "de marche"], travail: ["worker", "de travail"], nourriture: ["bonus", "de nourriture mangée"], recherche: ["research", "de recherche"], recolte: ["harvest", "sur les récoltes"], atelier: ["craft", "sur les ateliers"] };
const PORTEE: Record<string, string> = { home: "ses habitants", research: "toute la ville" };
const bonusText = (type: string, b: any) => `${b.sur === "nourriture" ? "−" : "+"}${b.n} % ${SURE[b.sur][1]}`;
const scopeText = (type: string, b: any) => PORTEE[type] ?? (b.pour ? b.pour.map((x: string) => branchName(type, x)).join(", ") : "le quartier");
const opensText = (o: string) => o === "branche2" ? "une 2e branche dans le quartier" : o === "groupe2" ? "un 2e groupe d’objets" : o;

for (const r of refs) { const m = mecaOf(r); if (r.effect === "embellit le quartier" && m?.bonus.length) r.role = "Amélioration", r.effect = m.bonus.map((b) => `${bonusText(r.type, b)} : ${scopeText(r.type, b)}`).join(" ; "); }

// l'ordre et la place de chaque recherche
const ORDER = researchOrder(R);
if (ORDER.stuck.length || ORDER.notes.length) console.log("ATTENTION ordre des recherches", ORDER.stuck, ORDER.notes);
interface Card { id: string; age: number; step: number; rank: number; key: boolean; row: string; name: string; what: string; where: string; whereAge: number; cost: any[]; needs: string[]; img: string[]; fresh: string; size: boolean; holds: string; fx: string; tip?: string; room?: string; parts?: string[] }
function lockOf(b: string) { return rules.unlocks.filter((u: any) => u.effects?.builds?.includes(b)).map((u: any) => u.id) as string[]; }
function build(id?: string) { return rules.builds.find((b: any) => b.id === id) as any; }
const cards: Card[] = ORDER.steps.map((s) => {
  const u = unlockOf.get(s.id), builds = (u.effects?.builds ?? []) as string[], quarter = quarterDefs.find((q) => builds.includes(q.id));
  const open = kinds.filter((x) => x.k.unlock === s.id), first = open[0] ?? kinds.find((x) => builds.includes(x.k.gives?.work?.build)), alone = refs.filter((r) => builds.includes(r.kind) && !r.q);
  const mine = [...new Set(open.map((x) => refs.find((r) => r.type === x.q.type && r.kind === x.k.id)).filter(Boolean))];
  const row = quarter?.type ?? (first ? first.q.type : undefined) ?? alone[0]?.type ?? (s.id.includes("piece_rack6") ? "store" : "town");
  let what = "Bonus", where = "toute la ville", whereAge = s.age, holds = "";
  const e = u.effects ?? {};
  if (quarter) {
    what = "Fonde un quartier", where = quarter.def.name, whereAge = quarter.age;
    holds = quarter.def.grows.kinds.filter((k: any) => !k.way && !k.unlock && R.kindAge[`${quarter.id}/${k.id}`] === quarter.age).map((k: any) => k.name).join(", ");
  } else if (first) what = builds.some((b) => ["totem", "launchpad"].includes(build(b)?.role)) ? "Monument" : "Ajoute un bloc", where = first.q.def.name, whereAge = first.q.age;
  else if (alone.length) what = alone.some((r) => r.role === "Monument") ? "Monument" : "Ajoute un bâtiment", where = "sur la carte";
  else if (builds.length) what = "Ajoute un bâtiment", where = "sur la carte";
  else where = e.carry ? `les porteurs portent ${e.carry}` : e.bag ? `ton sac : ${e.bag} places` : e.walk ? `marche +${Math.round(e.walk * 100)} %` : e.posts ? `récoltes +${Math.round(e.posts * 100)} %` : e.fed ? `village nourri : +${Math.round(e.fed.bonus * 100)} % de travail` : e.houses ? `+${e.houses} lit par maison` : e.builders ? "chantiers 2 fois plus rapides" : e.bridge || e.bridgeMax ? "traverser l’eau" : e.brush ? "outils du sol plus larges" : e.towns ? "fonder une autre ville" : e.ores ? "reconnaître un minerai" : "un confort de jeu";
  const imgs = quarter ? [imgOf(quarter.id, heartOf(quarter).target)] : mine.length ? mine.map((r: any) => r.img) : alone.length ? alone.map((r) => r.img) : first ? [imgOf(first.q.id, first.k.target)] : builds.map((b) => IMG[`b/${b}`]);
  const o = OLD.rules.unlocks.find((x: any) => x.id === s.id), same = (a: any, b: any) => JSON.stringify(a ?? []) === JSON.stringify(b ?? []);
  return { ...s, row, name: u.name, what, where, whereAge, cost: u.cost ?? [], needs: u.needs ?? [], img: [...new Set(imgs.filter(Boolean))].slice(0, 2) as string[], fresh: !o ? "nouveau" : !same(o.cost, u.cost) || !same(o.needs, u.needs) ? "modifié" : "", size: false, holds, fx: "" };
});
/** The block at the centre of a quarter: raising it raises the size of the quarter (rules: `sizes`, `levels`). */
const centre = (q: any) => refs.find((r) => r.q === q.id && r.kind.startsWith("core")) ?? refs.find((r) => r.q === q.id && r.kind === "yard") ?? refs.filter((r) => r.type === q.type && r.kind === "yard" && r.age <= q.age).pop() ?? { name: "Cour", img: imgOf(q.id, heartOf(q).target) };
const grow = quarterDefs.flatMap((q) => (q.def.levels ?? []).filter((l: any) => l.gain === "size").map((l: any) => ({ q, level: l.level, age: l.age, from: q.def.grows.sizes[l.level - 2], to: l.bonus, cost: l.cost, beds: l.beds, at: centre(q) }))) as any[];
const plain = (r: any) => r.name.replace(/ \(.*\)$/, "");
for (const g of grow) cards.push({ id: `taille_${g.q.id}_${g.level}`, age: g.age, step: 4, rank: 1e4 + g.age * 10 + g.level, key: false, row: g.q.type, name: `${g.q.def.name}, niveau ${g.level}`, what: "", where: "", whereAge: g.q.age, cost: g.cost, needs: [], img: [g.at.img].filter(Boolean), fresh: "", size: true, holds: "", fx: `<span class="fx"><i>📐</i>${g.from} → <b>${g.to} blocs</b></span>${g.beds ? ` <span class="fx"><i>🛏️</i>+${g.beds} par maison</span>` : ""}<br><small>Bâtiment à améliorer : ${esc(plain(g.at))}</small>` });
// ------------------------------------------------ the room of a quarter, counted as libs/engine/game/growing/growing.ts does
const sizesOf = (q: any): number[] => { const s = q.def.grows.sizes ?? [q.def.grows.max]; return s.slice(0, 1 + (q.def.levels ?? []).filter((l: any) => l.gain === "size").length); };
const tierAt = (q: any, n: number) => q.def.grows.tiers?.find((t: any) => t.upTo >= n);
const mostOf = (q: any, k: any): number[] => sizesOf(q).map((n) => Math.min(n, tierAt(q, n)?.most[k.id] ?? n));
const steps = (l: unknown[]) => l.every((x) => x === l[0]) ? `${l[0]}` : l.join(" → ");
const isYard = (k: any) => k.target === "FP" || /^patio\d$/.test(k.target);
const hasCap = (q: any) => q.def.grows.tiers?.some((t: any) => t.working !== undefined);
const yardGives = (q: any) => q.def.grows.kinds.find((k: any) => k.perYard)?.perYard ?? 0;
const takesHtml = (q: any, k: any) => [`<span class="fx" title="place dans le quartier"><i>▦</i>1</span>`, k.gives?.work && hasCap(q) ? `<span class="fx" title="métier"><i>👷</i>1</span>` : "", k.perYard ? `<span class="fx" title="réserve"><i>📦</i>1</span>` : ""].join("");
const addsHtml = (q: any, k: any) => [isYard(k) && yardGives(q) ? `<span class="fx" title="réserves permises"><i>📦</i>+${yardGives(q)}</span>` : "", k.gives?.hands ? `<span class="fx" title="bras pour les ateliers"><i>💪</i>+${k.gives.hands}</span>` : ""].join("");
/** The quarter a page of this age shows for a block, and the block in it. */
const inQuarter = (r: any, age: number) => {
  // a later quarter writes the same block with its age after it: "smelter", then "smelter2"
  const bare = (id: string) => id.replace(/\d$/, ""), name = kinds.find((x) => x.q.id === r.q && x.k.id === r.kind)?.k.name, same = kinds.filter((x) => x.q.type === r.type && (x.k.id === r.kind || x.k.name === name && bare(x.k.id) === bare(r.kind)));
  return same.filter((x) => x.a <= age && x.q.age <= age).sort((a, b) => b.q.age - a.q.age)[0] ?? same[0];
};
const roomCells = (r: any, age: number) => { const x = inQuarter(r, age); return x ? [takesHtml(x.q, x.k), addsHtml(x.q, x.k) || "—", `<b>${steps(mostOf(x.q, x.k))}</b>`] : ["—", "—", "—"]; };
/** The branches and the trades a quarter takes, by level. */
function limOf(q: any) { const l = LIMITES[q.type]; return l && q.type === "store" && q.age >= STOCK_SPECIAL ? { ...l, branches: [1, 1, 1] } : l; }
const levelAge = (q: any, i: number) => i ? (q.def.levels ?? []).filter((l: any) => l.gain === "size")[i - 1]?.age ?? q.age : q.age;
const roomHtml = (q: any) => {
  const ups = [null, ...(q.def.levels ?? []).filter((l: any) => l.gain === "size")], lim = limOf(q), what = q.type === "home" ? "Logements" : q.type === "store" ? "Réserves" : q.type === "research" ? "Salles et fioles" : "Métiers";
  const small = q.id === "grow_craft1";
  return table(["Niveau", "Dès", "Blocs en tout", `${what} : au départ`, "Cours utiles", `${what} au plus`, ...lim && !small ? [q.type === "store" ? "Groupes d’objets" : "Branches", q.type === "store" ? "Réserves différentes" : "Métiers différents"] : [], "Bonus au plus", "Décor demandé", "Prix du niveau"], sizesOf(q).map((n, i): [number, ...unknown[]] => {
    const p = place(n, q.type);
    return [levelAge(q, i), `Niveau ${i + 1}`, badge(levelAge(q, i)), `<b>${n}</b>`, p.depart, `${p.cours} (+2 chacune)`, `<b>${p.utiles}</b>`, ...lim && !small ? [`<b>${lim.branches[i]}</b>`, `<b>${lim.types[i]}</b>`] : [], p.bonus, p.deco, ups[i] ? stacks(ups[i].cost) : "—"];
  }));
};
for (const g of grow) {
  const c = cards.find((x) => x.id === `taille_${g.q.id}_${g.level}`)!, ks = g.q.def.grows.kinds.filter((k: any) => !k.way), most = (k: any) => mostOf(g.q, k), i = g.level - 1;
  const more = ks.map((k: any) => ({ k, a: most(k)[i - 1], b: most(k)[i] })).filter((x: any) => x.b > x.a), a = tierAt(g.q, g.from)?.working, b = tierAt(g.q, g.to)?.working;
  c.fx = c.fx.replace(/<br><small>/, "<br><small>") ;
  c.tip = "";
}
// ------------------------------------------------ what a block does, with pictures
const ROLE: Record<string, string> = { "Place de repos": "🪑", Atelier: "🔨", "Atelier isolé": "🔨", Machine: "⚙️", Stockage: "📦", Logement: "🛏️", "Extension de maison": "🛏️", "Place centrale": "🏠", "Décor": "🌼", "Récolte": "🧺", "Fabrique de fioles": "🧪", Recherche: "🔬", Monument: "🏛️", "Dessin libre": "✏️", Culture: "🌱", Astronomie: "🔭", "Bras en plus": "💪", Ville: "🏘️", Liaison: "🔗", Porteurs: "🚶", Service: "🛠️", Couronnement: "👑", "Amélioration": "⏫" };
const roleHtml = (r: any) => `<span class="fx"><i>${ROLE[r.role] ?? "•"}</i>${r.role}</span>`;
const holdsOf = (r: any) => stockOf(r.type, r.kind, kinds.find((x) => x.q.id === r.q && x.k.id === r.kind)?.k.gives?.storeAge);
const fxHtml = (r: any, most = 99) => {
  const k = kinds.find((x) => x.q.id === r.q && x.k.id === r.kind)?.k ?? kinds.find((x) => x.q.type === r.type && x.k.id === r.kind)?.k, W = rules.builds.find((b: any) => b.id === r.work), out: string[] = [], add = (i: string, s: string) => out.push(`<span class="fx"><i>${i}</i>${s}</span>`), i = ROLE[r.role] ?? "•";
  if (k?.gives?.capacity || r.role === "Stockage") {
    const cap = k?.gives?.capacity ?? W?.capacity, l = holdsOf(r);
    add("📦", `<b>${cap}</b> places`), out.push(l && l[0] !== "*" ? things(l, most) : !l && k?.gives?.storeAge ? `objets de l’${badge(k.gives.storeAge)}` : "tout objet");
  } else if (/Atelier|Fabrique|Machine/.test(r.role) && W?.workshop?.out) add(i, things(W.workshop.out.map((o: any) => o.id), most));
  else if (r.role === "Récolte" && W?.extractor) add(i, thing(W.extractor.item));
  else if (r.role === "Culture" && W?.planter) add(i, thing(W.planter.item));
  else { const s = r.effect.replace(/( ; )?\d+ places? pour se reposer$/, ""); if (s) add(i, esc(s)); }
  if (r.seat) add("🪑", `${r.seat.n} place${r.seat.n > 1 ? "s" : ""} de repos`);
  for (const g of grow) if (g.at === r) add("📐", `${grow.some((x) => x.at === r && x.q !== g.q) ? `${esc(g.q.def.name)} ` : ""}${badge(g.age)} ${g.from} → ${g.to} blocs`);
  return out.join(" ");
};
// the flat stone and the hearth stand alone before any quarter takes them in
for (const c of cards) if (c.what === "Ajoute un bloc" && unlockOf.get(c.id)?.effects?.builds?.some((b: string) => ACC.dehors.includes(b))) c.what = "Ajoute un bâtiment", c.where = "sur la carte", c.whereAge = c.age;
// ------------------------------------------------ what a research unlocks, said on its card
interface Gain { icon: string; big: string; text: string; items?: string[]; makes?: string }
const ITEMUSE = new Map<string, Set<string>>();
for (const r of [...rules.recipes.map((r: any) => [r.in, [r.out]]), ...rules.builds.filter((b: any) => b.workshop).map((b: any) => [b.workshop.in, b.workshop.out])]) for (const i of r[0] ?? []) for (const o of r[1] ?? []) if (i.id !== o.id) ITEMUSE.set(i.id, (ITEMUSE.get(i.id) ?? new Set()).add(o.id));
const pct = (x: number) => `+${Math.round(x * 100)} %`;
const plural = (n: number, w: string) => n > 1 ? w : w.replace(/s\b/, "");
/** What a building gives, read in its rules. */
const buildGains = (b: any, inside = false): Gain[] => {
  const g: Gain[] = [];
  if (!b) return g;
  for (const o of b.workshop?.out ?? []) g.push({ icon: "craft", big: "", text: VIAL_AGE[o.id] ? "Nouvelle fiole" : "Fabrique", items: [o.id], makes: o.id });
  if (b.extractor) g.push({ icon: "harvest", big: "", text: "Récolte", items: [b.extractor.item], makes: b.extractor.item });
  if (b.planter) g.push({ icon: "harvest", big: "", text: "Fait pousser", items: [b.planter.item], makes: b.planter.item });
  if (b.houses && !inside) g.push({ icon: "bed", big: `+${b.houses}`, text: plural(b.houses, "lits") });
  if (b.capacity && !inside) g.push({ icon: "store", big: `+${b.capacity}`, text: "places de stock" });
  if (b.porters && !inside) g.push({ icon: "worker", big: `+${b.porters}`, text: plural(b.porters, "porteurs") });
  if (b.boost) g.push({ icon: "bonus", big: pct(b.boost.bonus), text: b.boost.only ? "pour les enclos voisins" : "pour les ateliers voisins" });
  if (b.power?.gives) g.push({ icon: "bonus", big: `+${b.power.gives}`, text: "de force" });
  if (b.fire && b.role === "table") g.push({ icon: "bonus", big: "", text: "Cuit la viande" });
  if (b.role === "table" && !b.fire) g.push({ icon: "craft", big: "", text: "Ton établi : outils et fioles" });
  if (b.trader) g.push({ icon: "bonus", big: "", text: "Les marchands viennent à toi" });
  if (b.scout) g.push({ icon: "map", big: "", text: "La brume recule autour" });
  if (b.id === "shipyard") g.push({ icon: "bonus", big: "−50 %", text: "sur le prix des bateaux" });
  if (b.role === "launchpad") g.push({ icon: "bonus", big: "", text: "La fusée se pose dessus, morceau par morceau" });
  if (b.role === "totem" && b.ageUp) g.push({ icon: "town", big: "", text: `Ouvre l’âge ${b.ageUp}` });
  if (b.seats && !inside) g.push({ icon: "seat", big: `+${b.seats.n}`, text: plural(b.seats.n, "places de repos") });
  return g;
};
const kindGains = (q: any, k: any, r = refs.find((r) => r.type === q.type && r.kind === k.id)): Gain[] => {
  const g: Gain[] = [], v = k.gives ?? {}, W = build(v.work?.build ?? r?.work), l = r && holdsOf(r), m = meca(q.type, k.id, v.work?.build);
  if (m?.classe) return mecaGains(q.type, m, k.seats?.n ?? W?.seats?.n);
  if (v.beds) g.push({ icon: "bed", big: `+${v.beds}`, text: plural(v.beds, "lits") });
  const cap = v.capacity ?? (r?.role === "Stockage" ? W?.capacity : 0);
  if (cap) g.push({ icon: "store", big: `+${cap}`, text: l && l[0] !== "*" ? "places pour" : v.storeAge ? `places (objets d’âge ${v.storeAge})` : "places de stock", items: l && l[0] !== "*" ? l : undefined });
  g.push(...buildGains(W, true));
  if (v.hands) g.push({ icon: "worker", big: `+${v.hands}`, text: plural(v.hands, "places d’atelier") });
  if (!g.length && r) { const t = r.effect.replace(/( ; )?\d+ places? pour se reposer$/, ""); const n = t.match(/^(\d+) (.*)$/); if (n) g.push({ icon: /chercher/.test(t) ? "research" : "worker", big: `+${n[1]}`, text: n[2] }); else if (t && r.role !== "Machine") g.push({ icon: "bonus", big: "", text: t[0].toUpperCase() + t.slice(1) }); }
  const seats = k.seats?.n ?? r?.seat?.n;
  if (seats) g.push({ icon: "seat", big: `+${seats}`, text: plural(seats, "places de repos") });
  if (m) g.push(...mecaGains(q.type, m));
  return g;
};
/** What a block brings by the mechanics: places, a bonus and its reach, what it opens. */
function mecaGains(type: string, m: Bloc, seats = 0): Gain[] {
  const g: Gain[] = [];
  if (m.places) g.push({ icon: "size", big: `+${m.places}`, text: "blocs utiles dans le quartier" });
  for (const b of m.bonus) g.push({ icon: SURE[b.sur][0], big: `${b.sur === "nourriture" ? "−" : "+"}${b.n} %`, text: `${SURE[b.sur][1]} : ${scopeText(type, b)}` });
  if (m.ouvre) g.push({ icon: "map", big: "", text: `Ouvre ${opensText(m.ouvre)}` });
  const keeps = GARDE[(m as any).id];
  if (keeps) g.push({ icon: /lit/.test(keeps) ? "bed" : /porteur/.test(keeps) ? "worker" : "bonus", big: "", text: keeps });
  if (m.classe === "deco") g.push({ icon: "bonus", big: "", text: "Décor de son âge" });
  if (seats && m.classe !== "deco") g.push({ icon: "seat", big: `+${seats}`, text: plural(seats, "places de repos") });
  return g;
}
const BEFOREIT: Record<string, number> = { carry: 4 };
const effectGains = (e: any): Gain[] => {
  const g: Gain[] = [], from = (k: string, n: number) => { const x = BEFOREIT[k]; BEFOREIT[k] = n; return x ? `${x} → ${n}` : `${n}`; };
  if (e.carry) g.push({ icon: "worker", big: from("carry", e.carry), text: "objets par porteur" });
  if (e.bag) g.push({ icon: "bag", big: from("bag", e.bag), text: "cases dans ton sac" });
  if (e.walk) g.push({ icon: "worker", big: pct(e.walk), text: "de vitesse de marche" });
  if (e.posts) g.push({ icon: "harvest", big: pct(e.posts), text: "sur toutes les récoltes" });
  if (e.fed) g.push({ icon: "worker", big: pct(e.fed.bonus), text: "de travail, village nourri :", items: [e.fed.item] });
  if (e.houses) g.push({ icon: "bed", big: `+${e.houses}`, text: "lit dans chaque maison" });
  if (e.builders) g.push({ icon: "worker", big: `×${e.builders}`, text: "vitesse des chantiers" });
  if (e.bridge) g.push({ icon: "map", big: "", text: "Traverser la rivière" });
  if (e.bridgeMax) g.push({ icon: "map", big: `${e.bridgeMax}`, text: "cases d’eau d’un coup" });
  if (e.brush) g.push({ icon: "size", big: from("brush", e.brush), text: "cases de large pour les outils du sol" });
  if (e.towns) g.push({ icon: "town", big: "", text: "Fonder une seconde ville" });
  return g;
};
const uniq = (l: Gain[]) => [...new Map(l.map((g) => [JSON.stringify(g), g])).values()];
const gains = new Map<string, Gain[]>(), partsOf = new Map<string, { img: string; name: string; g?: Gain }[]>();
for (const c of [...cards].sort((a, b) => a.age - b.age || a.rank - b.rank)) {
  if (c.size) {
    const g = grow.find((x) => c.id === `taille_${x.q.id}_${x.level}`)!, a = place(g.from).utiles, b = place(g.to).utiles;
    gains.set(c.id, [{ icon: "size", big: `+${g.to - g.from}`, text: `blocs (${g.from} → ${g.to})` }, ...b > a ? [{ icon: "worker", big: `+${b - a}`, text: `blocs utiles (${a} → ${b})` }] : [], ...g.beds ? [{ icon: "bed", big: `+${g.beds}`, text: `${plural(g.beds, "lits")} par maison` }] : []]);
    const lim = limOf(g.q);
    if (lim) for (const [key, word] of [["branches", "branche"], ["types", g.q.type === "store" ? "sorte de réserve" : "métier"]] as const) { const n = lim[key][g.level - 1] - lim[key][g.level - 2]; if (n > 0) gains.get(c.id)!.push({ icon: "map", big: `+${n}`, text: `${word === "métier" ? "métiers différents" : word === "branche" ? "branche de métiers" : word}` }); }
    continue;
  }
  const u = unlockOf.get(c.id), e = u.effects ?? {}, founded = c.what === "Fonde un quartier" && quarterDefs.find((q) => q.def.name === c.where);
  if (founded) {
    const l = founded.def.grows.kinds.filter((k: any) => !k.way && !k.unlock && !(k.gives?.work && lockedBy(k.gives.work.build, c.id)) && R.kindAge[`${founded.id}/${k.id}`] <= c.age);
    gains.set(c.id, [{ icon: "size", big: `${sizesOf(founded)[0]}`, text: "blocs à poser" }]);
    partsOf.set(c.id, l.filter((k: any) => imgOf(founded.id, k.target)).map((k: any) => ({ k, r: refs.find((r) => r.type === founded.type && r.kind === k.id) })).sort((a: any, b: any) => Number(a.r?.role === "Décor") - Number(b.r?.role === "Décor") || (b.r?.age ?? 0) - (a.r?.age ?? 0)).map((x: any) => x.k).map((k: any) => ({ img: imgOf(founded.id, k.target)!, name: k.name, g: kindGains(founded, k)[0] })));
    continue;
  }
  const open = kinds.filter((x) => x.k.unlock === c.id || (x.k.gives?.work && (e.builds ?? []).includes(x.k.gives.work.build))), here = open.filter((x) => x.q.def.name === c.where);
  const g = [...(here.length ? here : open).flatMap((x) => kindGains(x.q, x.k)), ...(e.builds ?? []).flatMap((b: string) => buildGains(build(b), here.length > 0)), ...effectGains(e)];
  gains.set(c.id, uniq(g).length ? uniq(g) : [{ icon: "bonus", big: "", text: u.text }]);
}
function lockedBy(b: string, but: string) { const where = cards.find((c) => c.id === but)?.where; return cards.some((c) => c.id !== but && c.what === "Ajoute un bloc" && c.where === where && unlockOf.get(c.id)?.effects?.builds?.includes(b)); }
/** The fewest arrows that say the same: one from A to C goes when A already leads to C through others. */
function fewest(edges: [string, string][]): [string, string][] {
  let left = [...edges];
  for (const e of edges) {
    const rest = left.filter((x) => x !== e), seen = new Set([e[0]]), todo = [e[0]];
    while (todo.length) { const a = todo.pop(); for (const [x, y] of rest) if (x === a && !seen.has(y)) seen.add(y), todo.push(y); }
    if (seen.has(e[1])) left = rest;
  }
  return left;
}
const ALLNEEDS = cards.flatMap((c) => c.needs.map((n): [string, string] => [n, c.id])), NEEDS = fewest(ALLNEEDS);
/** Does every thing have a store in each quarter from its age on, the one for anything set aside? */
function checkStock() {
  const known = new Set(rules.items.map((i: any) => i.id));
  for (const [b, l] of Object.entries(STOCK)) {
    if (b !== "store2/reserve" && !kinds.some((x) => `${x.q.type}/${x.k.id}` === b)) console.log("stockage : bloc inconnu", b);
    for (const i of l) if (i !== "*" && !known.has(i)) console.log("stockage : objet inconnu", b, i);
  }
  for (const q of quarterDefs.filter((x) => x.type === "store" || x.type === "research")) for (const age of AGES.filter((a) => a >= q.age && (a === q.age || q.id.endsWith("5")))) {
    const here = kinds.filter((x) => (q.type === "store" ? x.q.type === "store" : x.q.id === q.id) && x.a <= age && x.k.gives?.capacity), out = rules.items.filter((i: any) => {
      const a = itemAge(rules, i.id);
      if (a > age || (q.type === "store" ? !!VIAL_AGE[i.id] : !q.def.archive.includes(i.id))) return false;
      return !here.some((x) => { const l = stockOf(q.type, x.k.id, x.k.gives.storeAge); return l ? l.includes(i.id) : x.k.gives.storeAge === a; });
    });
    if (out.length) console.log(`stockage : ${q.id} à l'âge ${age}, sans place :`, out.map((i: any) => i.id).join(" "));
  }
}
/** The quests in their order: is what each one asks for within reach with the researches the ones before asked for? */
function checkQuests() {
  const lock = (b: string) => rules.unlocks.find((u: any) => u.effects?.builds?.includes(b))?.id, K = new Set<string>(rules.unlocks.filter((u: any) => u.start || u.auto).map((u: any) => u.id)), made = new Set<string>();
  for (const age of AGES) {
    for (const o of storyOf(age).minute) {
      const w = o.when, ask: any[] = [], open = (id?: string) => { if (id && !K.has(id)) { const u = unlockOf.get(id); for (const n of u.needs ?? []) open(n); K.add(id), ask.push(...u.cost ?? []); } };
      const q = quarterDefs.find((x) => x.id === w.build), k = q?.def.grows.kinds.find((x: any) => x.id === w.kind);
      if (w.build) open(lock(w.build));
      if (k) open(k.unlock), k.gives?.work && open(lock(k.gives.work.build)), ask.push(...k.cost); else if (w.type === "stage") ask.push(...build(w.build).stages.slice(0, w.n).flatMap((x: any) => x.cost)); else if (w.build) ask.push(...build(w.build)?.cost ?? []);
      if (w.unlock) open(w.unlock);
      // "make one": the quest says itself which research and which block it takes
      if (w.type === "produced") for (const x of kinds.filter((x) => x.a <= age && build(x.k.gives?.work?.build)?.workshop?.out.some((i: any) => i.id === w.item))) open(x.k.unlock), open(lock(x.k.gives.work.build));
      if (w.type === "produced") for (const b of rules.builds) if (R.buildAge[b.id] <= age && b.workshop?.out.some((i: any) => i.id === w.item)) open(lock(b.id));
      const have = ORDER.makeable(K, age).have, out = [...new Set([...ask.map((s) => s.id), ...w.type === "produced" ? [w.item] : []])].filter((i) => !have.has(i) && !made.has(i));
      if (out.length) console.log(`quête ${o.id} (âge ${age}) : demande avant l'heure ${out.map(nm).join(", ")}`);
    }
    for (const u of rules.unlocks) if (R.unlockAge[u.id] <= age) K.add(u.id);
  }
}

// ------------------------------------------------ flows, prices, ground
const runs = AGES.map((age) => ({ age, V: M.view(G, age), r: M.solve(G, P, age) }));
const jobsOf = (k: number) => { const m = new Map<string, number>(); for (const t of runs[k].r.towns) for (const [i, w] of Object.entries(t.jobs) as [string, number][]) m.set(i, (m.get(i) ?? 0) + w); return m; };
const VIALBUILDS = new Set(["ochre_hut", "engraver", "scriptorium", "cartographer", "drawingoffice", "telegraph", "tapeworks", "chiplab"]);
const FARM = new Set(["kitchen", "smokehouse", "bakery", "dairy", "orchard", "pen_goat", "pen_sheep", "henhouse", "stoneware", "cannery", "rationplant", "field", "reaper", "fisher"]);
const laneOf = (b: string, post: boolean) => post && b !== "reaper" ? (M.MINERAL.has(b) ? "Récolte minérale" : "Récolte végétale") : FARM.has(b) ? "Ferme et cuisine" : VIALBUILDS.has(b) ? "Centre du savoir" : ["hand", "slab", "hearth"].includes(b) ? "À la main et petit atelier" : "Ateliers";
const LANES = ["Récolte végétale", "Récolte minérale", "À la main et petit atelier", "Ateliers", "Ferme et cuisine", "Centre du savoir"];
const imgBuild = (b: string) => IMG[`b/${b}`] ?? refs.find((r) => r.work === b)?.img ?? (b === "kitchen" ? refs.find((r) => r.kind === "kitchen")?.img : undefined);
const firstAge = new Map<string, number>();
const graphs = runs.map(({ age, V }, k) => {
  const jobs = jobsOf(k), nodes = new Map<string, any>();
  for (const [i, w] of jobs) {
    const it = V.items[i], n = nodes.get(it.b) ?? { id: it.b, name: V.builds[it.b]?.name ?? it.b, lane: laneOf(it.b, it.k === "post"), age: V.builds[it.b]?.age ?? 1, items: [], recipes: [], w: 0, inputs: new Set<string>() };
    n.items.push(nm(i)), n.w += w, n.recipes.push({ i, it, q: runs[k].r.made[i], w }), Object.keys(it.in).forEach((j) => n.inputs.add(j)), nodes.set(it.b, n);
    if (!firstAge.has(it.b)) firstAge.set(it.b, age);
  }
  const maker = new Map([...jobs.keys()].map((i) => [i, V.items[i].b])), edges: [string, string][] = [], depth = new Map<string, number>();
  for (const n of nodes.values()) for (const j of n.inputs) { const a = maker.get(j) as string; if (a && a !== n.id && !edges.some(([x, y]) => x === a && y === n.id)) edges.push([a, n.id]); }
  const kept = fewest(edges);
  const deep = (id: string, seen: Set<string>): number => {
    if (depth.has(id)) return depth.get(id)!;
    if (seen.has(id)) return 0;
    seen.add(id);
    const d = Math.min(6, Math.max(0, ...edges.filter(([, b]) => b === id).map(([a]) => deep(a, seen) + 1)));
    depth.set(id, d);
    return d;
  };
  return { nodes: [...nodes.values()].map((n) => ({ ...n, d: deep(n.id, new Set()), count: Math.ceil(n.w / P.places), fresh: firstAge.get(n.id) === age, img: imgBuild(n.id) })), edges: kept, all: edges.length };
});
const chainSvg = (k: number, only = false) => {
  const mine = new Set(graphs[k].nodes.filter((n) => !only || n.fresh || n.age === k + 1).map((n) => n.id)), g = { nodes: graphs[k].nodes.filter((n) => mine.has(n.id)), edges: graphs[k].edges.filter(([a, b]) => mine.has(a) && mine.has(b)) };
  if (!g.nodes.length) return `<p class="mut fresh">Aucun atelier nouveau à cet âge.</p>`;
  const W = 190, H = 58, GX = 56, maxd = Math.max(...g.nodes.map((n) => n.d)), pos = new Map<string, any>();
  let y = 10, s = "";
  for (const l of LANES) {
    const n = g.nodes.filter((x) => x.lane === l);
    if (!n.length) continue;
    const cols: Record<number, any[]> = {};
    for (const x of n) (cols[x.d] ||= []).push(x);
    const h = Math.max(...Object.values(cols).map((c) => c.length)) * (H + 8) + 26;
    s += `<rect x="0" y="${y}" width="${(maxd + 1) * (W + GX) + 10}" height="${h}" rx="10" fill="#ffffff08" stroke="#333b48"/><text x="10" y="${y + 17}" class="lane">${l}</text>`;
    for (const [d, c] of Object.entries(cols)) c.forEach((x, i) => pos.set(x.id, [10 + Number(d) * (W + GX), y + 24 + i * (H + 8), x]));
    y += h + 10;
  }
  g.edges.forEach(([a, b]) => {
    const [x1, y1] = pos.get(a), [x2, y2] = pos.get(b), p = x1 + W, q = y1 + H / 2, v = y2 + H / 2, m = Math.max(30, Math.abs(x2 - p) / 2);
    s += `<path class="e" data-a="${a}" data-b="${b}" d="M${p},${q}C${p + m},${q} ${x2 - m},${v} ${x2},${v}"/>`;
  });
  const cut = (t: string, n: number) => t.length > n ? t.slice(0, n - 1) + "…" : t;
  for (const [id, [x, yy, o]] of pos) s += `<g class="n" data-id="${id}"><title>${esc(o.name)} : ${esc(o.items.join(", "))}</title><rect x="${x}" y="${yy}" width="${W}" height="${H}" rx="8" fill="${col(o.age)}30" stroke="${o.fresh ? "#facc15" : col(o.age)}" stroke-width="${o.fresh ? 2.5 : 1}"/>${o.img ? `<image href="../../../agent-tools/${o.img}" x="${x + 4}" y="${yy + 5}" width="48" height="48"/>` : ""}<text x="${x + 56}" y="${yy + 17}" class="t">${esc(cut(o.name, 21))}</text>${o.recipes.slice(0, 5).map((r: any, i: number) => `<image href="${icon(r.i)}" x="${x + 55 + i * 25}" y="${yy + 22}" width="23" height="23"><title>${esc(nm(r.i))}</title></image>`).join("")}${o.recipes.length > 5 ? `<text x="${x + 182}" y="${yy + 38}">+</text>` : ""}<text x="${x + 56}" y="${yy + 54}" class="m">× ${o.count}</text></g>`;
  return `<div class="scroll card${k ? only ? " fresh" : " all" : ""}"><svg class="chain" width="${(maxd + 1) * (W + GX) + 12}" height="${y}">${s}</svg></div>`;
};
// today's price against the harvest of the age, and the factor proposed
const rawOf = (V: any, cost: any[], times: number) => {
  let t = 0;
  const walk = (i: string, q: number, d: number) => { const it = V.items[i]; if (!it || VIAL_AGE[i]) return; if (it.k === "post" || it.b === "hand" && !Object.keys(it.in).length) return void (t += q); if (d < 20) for (const [j, n] of Object.entries(it.in) as [string, number][]) walk(j, q * n / it.out, d + 1); };
  for (const s of cost) walk(s.id, s.n * times, 0);
  return t;
};
const ROCKET = ACC.fusee.map((id) => kinds.find((x) => x.k.id === id)!.k);
/** What opens the next age, with its stages; at age 7 the pieces of the rocket follow those of its pad. */
const MONU = rules.builds.filter((b: any) => (b.role === "totem" || b.role === "launchpad") && ACC.blocs[b.id]).map((b: any) => b.role === "totem" ? b : { ...b, cost: [...b.cost, ...ROCKET.flatMap((k: any) => k.cost)], stages: [...b.stages, ...ROCKET.map((k: any) => ({ name: k.name, cost: k.cost }))] });
const monuments = (age: number) => MONU.filter((b: any) => R.buildAge[b.id] === age);
let last = { shops: 0, pop: 0 };
const bills = runs.map(({ age, V, r }, k) => {
  const shops = graphs[k].nodes.filter((n) => !["hand"].includes(n.id)).reduce((a, n) => a + n.count, 0), more = Math.max(0, shops - last.shops), folk = r.pop - last.pop;
  last = { shops, pop: r.pop };
  const mean = (role: RegExp) => { const l = refs.filter((x) => x.age === Math.min(age, 6) && role.test(x.role) && x.cost.length), m = new Map<string, number>(); for (const x of l) for (const s of x.cost) m.set(s.id, (m.get(s.id) ?? 0) + s.n / l.length); return [...m].map(([id, n]) => ({ id, n })).filter((s) => s.n >= 0.5); };
  const bed = refs.filter((x) => x.age === Math.min(age, 6) && x.role === "Logement").map((x) => kinds.find((y) => y.q.type === "home" && y.k.id === x.kind)?.k.gives?.beds ?? 0).filter(Boolean), beds = bed.reduce((a, b) => a + b, 0) / (bed.length || 1) || 20;
  const lines = [["Métiers et ateliers", more, mean(/Atelier|Récolte|Fabrique|Machine/)], ["Maisons", Math.ceil(folk / beds), mean(/^Logement/)], ["Places de repos", Math.ceil(folk / 8), mean(/repos/)], ["Stockage", 3, mean(/Stockage/)]] as [string, number, any[]][];
  const harvest = Object.entries(r.made).filter(([i]) => V.items[i].k === "post" || i === "stone").reduce((a, [, q]: any) => a + q, 0) * P.minutes[k];
  const plain = lines.reduce((a, l) => a + rawOf(V, l[2], l[1]), 0), mono = monuments(age).reduce((a: number, b: any) => a + rawOf(V, b.cost, 1), 0);
  const f = Math.min(5, Math.max(1, 0.25 * harvest / (plain || 1))), fm = Math.min(10, Math.max(1, 0.05 * harvest / (mono || 1)));
  return { lines, now: (plain + mono) / harvest, f, fm, then: (plain * f + mono * fm) / harvest };
});
// each plant: how many one worker needs, from the rules of the harvest
const CROPS: [string, string, string][] = [["wood", "gatherer", "nursery_tree"], ["fiber", "fibrepicker", "fiber_field"], ["flax", "flaxpicker", "flax_field"], ["root", "rootpicker", "root_field"], ["grain", "reaper", "field"], ["resin", "resintap", "pine_nursery"]];
const cropRows = (k: number) => CROPS.flatMap(([item, post, sower]): [number, ...unknown[]][] => {
  const age = k + 1, q = runs[k].r.made[item] ?? 0, a = Math.max(R.buildAge[post], 1);
  if (a > age || !q) return [];
  const ex = build(post).extractor, pl = build(sower).planter, h = harvestRuleFor(rules, pl.sheet, pl.label) as any, n = item === "resin" ? h.also.n : h.gives.n, back = Math.round((item === "resin" ? h.also.regrow : h.regrow) / (/wood|resin/.test(item) ? REPOUSSE[k] : 1));
  const each = ex.perMin * back / 60 / n, plants = Math.ceil(q * back / 60 / n), per = M.workRate(runs[k].V, item, age, P), workers = q / per, shown = refs.find((r) => r.work === post), field = refs.find((r) => r.work === sower);
  const wait = age >= 2 ? `${pic(field?.img, field?.name)}${esc(field?.name ?? "")}` : `<span class="mut">à l’âge 2 (plantes sauvages d’ici là)</span>`;
  return [[a, `${ic(item)}<b>${esc(nm(item))}</b>`, `${pic(shown?.img, shown?.name)}${esc(shown?.name ?? build(post).name)}`, wait, `${n} tous les ${back} s`, r1(each), r1(q), String(Math.ceil(workers)), r1(plants), age >= 2 ? `${Math.max(1, Math.ceil(plants / (pl.perMin * 15)))} <small>(remplit en 15 min)</small>` : "—"]];
});
const BEFORE = patches(), DEP = JSON.parse(Deno.readTextFileSync(`${DIR}regles/gisements_bois-vallee.json`)), AFTER = patches(DEP);
const ORES: [string, string, string][] = [["stone", "stone", "quarry"], ["coal", "coal", "coalmine"], ["clay", "clay", "claypit"], ["iron_ore", "iron", "ironmine"], ["copper_ore", "copper", "coppermine"], ["crude_oil", "oil", "oilwell"]];
const totals = ORES.map(([i]) => { let t = 0; return runs.map(({ r }, k) => t += (r.made[i] ?? 0) * P.minutes[k]); });
const oreRows = (k: number) => ORES.flatMap(([i, o, b], n): [number, ...unknown[]][] => {
  const q = runs[k].r.made[i] ?? 0;
  if (!q) return [];
  const all = totals[n][k], left = (p: { start: number; near: number }) => all <= p.start ? "le premier suffit" : `${1 + Math.ceil((all - p.start) / p.near)} gisements`, a = i === "stone" ? 2 : R.buildAge[b];
  return [[a, `${ic(i)}<b>${esc(nm(i))}</b>`, `${pic(imgBuild(b), build(b).name)}${esc(build(b).name)}`, r1(q), String(Math.ceil(q / M.workRate(runs[k].V, i, k + 1, P))), r1(q * P.minutes[k]), r1(all), `${r1(BEFORE[o].start)} puis ${r1(BEFORE[o].near)} → ${left(BEFORE[o])}`, BEFORE[o].start === AFTER[o].start ? "inchangé" : `${r1(AFTER[o].start)} puis ${r1(AFTER[o].near)} → <b>${left(AFTER[o])}</b>`]];
});

// ------------------------------------------------ the parts of an age page
/** The picture of a quarter, at the bottom left of the cards that go into it. */
/** Plain one-colour drawings, 24 by 24: a building of each kind of quarter, then what a research gives. */
const DRAW: Record<string, string> = {
  research: "M2 4.5C5.5 3.5 9 4 11.2 6v14C9 18.200 5.500 17.700 2 18.500zM22 4.500C18.500 3.500 15 4 12.800 6v14c2.200-1.800 5.700-2.300 9.200-1.500z",
  craft: "M5 3h10l4 3.500V9h-4.500V8H13v13H9V8H5z",
  harvest: "M12 1.500 18 9h-3l5 7h-6.500v6h-3v-6H4l5-7H6z",
  mineral: "M3 9C7 3.500 17 3.500 21 9c-2.500-1.700-5-2.500-7.500-2.700V22h-3V6.300C8 6.500 5.500 7.300 3 9z",
  farm: "M12 2 21 7v14h-5v-8H8v8H3V7zM9.500 14.500h5V21h-5zM10 6.500h4v3h-4z",
  store: "M3 3h18v5H3zM4 9.500h16V21H4zM9 12v2.500h6V12z",
  home: "M12 2.500 23 12h-3v9h-5.500v-6h-5v6H4v-9H1z",
  town: "M12 2 22 7.500V9H2V7.500zM4 10.500h3V18H4zM10.500 10.500h3V18h-3zM17 10.500h3V18h-3zM2 19.500h20V22H2z",
  bonus: "M12 2l3 6.700 7.200.8-5.400 4.900 1.500 7.200L12 18l-6.300 3.600 1.500-7.200L1.800 9.500 9 8.700z",
  map: "M12 2a7 7 0 0 1 7 7c0 5-7 13-7 13S5 14 5 9a7 7 0 0 1 7-7zM12 6.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z",
  bed: "M2 5h2.500v7H10V8h8a4 4 0 0 1 4 4v7h-2.500v-3h-15v3H2zM5.500 8h3v3h-3z",
  seat: "M3 9h18v3H3zM5 13.500h2.500V20H5zM16.500 13.500H19V20h-2.500zM3 4.500h18v3H3z",
  bag: "M8 6a4 4 0 0 1 8 0h2.500L21 21H3L5.500 6zM10 6h4a2 2 0 0 0-4 0z",
  size: "M3 3h8v8H3zM13 3h8v8h-8zM3 13h8v8H3zM16 13h2.500v3H21v2.500h-2.500v3H16v-3h-3V16h3z",
  worker: "M12 2a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM4 22v-4c0-4 3.500-6 8-6s8 2 8 6v4z",
};
const draw = (n: string) => `<svg class="dr" viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${DRAW[n]}"/></svg>`;
/**
 * The researches of an age as the story asks for them: the quests in their order, each with what it needs; the others
 * in the first chapter where they can be paid. The monument ends the age.
 */
const told = new Map<number, ReturnType<typeof chaptersOf>>();
const chapters = (age: number) => told.get(age) ?? told.set(age, chaptersOf(age)).get(age)!;
function chaptersOf(age: number) {
  const mine = new Map(cards.filter((c) => c.age === age && !c.size).map((c) => [c.id, c])), text = T.histoire[age - 1] as { quete: string; titre: string; texte: string }[];
  const K = new Set<string>(rules.unlocks.filter((u: any) => !mine.has(u.id) && (R.unlockAge[u.id] <= age || u.start || u.auto)).map((u: any) => u.id)), quests = storyOf(age).minute;
  const locks = (b: string) => rules.unlocks.filter((u: any) => u.effects?.builds?.includes(b)).map((u: any) => u.id), out = text.map((x) => ({ ...x, cards: [] as Card[], got: [] as string[] }));
  const isLast = (c: Card) => c.what === "Monument";
  // a block waits for the quarter it goes into, when that quarter is founded at this age
  const home = new Map([...mine.values()].filter((c) => c.what === "Fonde un quartier").map((c) => [c.where, c.id])), before = (c: Card) => [...c.needs, ...c.what !== "Fonde un quartier" && home.has(c.where) ? [home.get(c.where)!] : []];
  let at = -1, held: Card[] = [];
  const add = (id: string, key: boolean) => { const c = mine.get(id)!; K.add(id), c.key = key, out[at].cards.push(c); };
  const open = (id?: string) => {
    if (!id || K.has(id) || !mine.has(id)) return;
    for (const n of before(mine.get(id)!)) open(n);
    const m = ORDER.makeable(K, age), miss = mine.get(id)!.cost.filter((s) => !m.have.has(s.id));
    // what pays it is made by a workshop still locked: that one first
    for (const s of miss) openMaker(s.id);
    if (K.has(id)) return;
    const still = mine.get(id)!.cost.filter((s) => !ORDER.makeable(K, age).have.has(s.id));
    if (still.length) console.log(`ordre, âge ${age} : ${id} se paie trop tôt`, still.map((s) => s.id).join(" "));
    add(id, true);
  };
  const openMaker = (item: string) => {
    for (const x of kinds.filter((x) => x.a <= age && x.q.age <= age && rules.builds.find((b: any) => b.id === x.k.gives?.work?.build)?.workshop?.out.some((o: any) => o.id === item)).sort((a, b) => b.q.age - a.q.age).slice(0, 1)) for (const u of [locks(x.q.id)[0], x.k.unlock, locks(x.k.gives.work.build)[0]]) open(u);
    if (!ORDER.makeable(K, age).have.has(item)) for (const b of rules.builds) if (!b.grows && b.workshop?.out.some((o: any) => o.id === item)) open(locks(b.id).find((u: string) => mine.has(u)));
  };
  let room = 0;
  const fill = () => {
    for (let more = true; more;) {
      more = false;
      const m = ORDER.makeable(K, age), stands = (b: string) => m.stands.has(b) || b === "slab" || b === "hearth";
      // those of the quarters this chapter speaks of come first
      const about = new Set(out[at].cards.filter((c) => c.key).map((c) => c.where));
      for (const c of [...mine.values()].sort((a, b) => Number(about.has(b.where)) - Number(about.has(a.where)) || a.rank - b.rank)) {
        if (room <= 0) break;
        const nb = unlockOf.get(c.id)?.needsBuilds ?? [];
        if (K.has(c.id) || wanted.has(c.id) || isLast(c) || !before(c).every((n) => K.has(n)) || !c.cost.every((s) => m.have.has(s.id)) || nb.length && !(unlockOf.get(c.id).needsAny ? nb.some(stands) : nb.every(stands))) continue;
        add(c.id, false), room--, more = true;
      }
    }
  };
  // what a later quest asks for waits for it
  const wanted = new Set<string>(), want = (id?: string) => { if (id && mine.has(id) && !wanted.has(id)) wanted.add(id), before(mine.get(id)!).forEach(want); };
  const asks = (o: any) => {
    const w = o.when, k = quarterDefs.find((x) => x.id === w.build)?.def.grows.kinds.find((x: any) => x.id === w.kind);
    return [w.build && locks(w.build)[0], k?.unlock, k?.gives?.work && locks(k.gives.work.build)[0], w.unlock].filter(Boolean) as string[];
  };
  for (const o of quests) asks(o).forEach(want);
  const vialsNow = () => { const m = ORDER.makeable(K, age); return VIALS[age].filter((v) => m.have.has(v)); };
  let had: string[] = [];
  const share = () => {
    // the free ones are spread over the chapters left, and end a row when they can
    const free = [...mine.values()].filter((c) => !K.has(c.id) && !wanted.has(c.id) && !isLast(c)).length, cells = out[at].cards.reduce((n, c) => n + (wide(c) ? 2 : 1), 0), even = Math.round(free / (text.length - at));
    room = at === text.length - 1 ? 99 : Math.max(0, Math.ceil((cells + even) / 5 - .3) * 5 - cells);
  };
  const close = () => {
    share(), fill();
    // the monument opens in the middle of the age, as soon as its vials can be made
    if (at + 1 >= text.length * MONUMENT) for (const c of [...mine.values()].filter((c) => isLast(c) && !K.has(c.id) && before(c).every((n) => K.has(n)) && c.cost.every((s) => ORDER.makeable(K, age).have.has(s.id)))) add(c.id, true);
    for (const v of vialsNow()) if (!had.includes(v)) had.push(v), out[at].got.push(v); };
  for (const o of quests) {
    const n = text.findIndex((x) => x.quete === o.id);
    if (n > at) { if (at >= 0) close(); at = n; }
    if (at < 0) continue;
    // the stages of a monument: what each asks for is opened before its quest
    for (const b of monuments(age).filter((b: any) => o.when.type !== "stage" && (b.id === o.when.build || ACC.blocs[b.id].quartier === o.when.build && ACC.blocs[b.id].bloc === o.when.kind))) for (const c of b.cost) if (!ORDER.makeable(K, age).have.has(c.id)) openMaker(c.id);
    for (const u of asks(o)) { if (mine.has(u) && isLast(mine.get(u)!)) { mine.get(u)!.needs.forEach(open); share(), fill(); } open(u); }
    if (o.when.type === "produced" && !ORDER.makeable(K, age).have.has(o.when.item)) openMaker(o.when.item);
  }
  close();
  held = [...mine.values()].filter((c) => !K.has(c.id));
  out[at].cards.push(...held);
  if (held.some((c) => !isLast(c))) console.log(`ordre, âge ${age} : sans place`, held.map((c) => c.id).join(" "));
  if (out.some((x) => !quests.some((o: any) => o.id === x.quete))) console.log(`ordre, âge ${age} : quête inconnue`, out.filter((x) => !quests.some((o: any) => o.id === x.quete)).map((x) => x.quete));
  // a wide card does not fit in the last column: a card that does not wait for it goes first
  for (const ch of out) {
    const l = ch.cards, done: Card[] = [];
    for (let col = 0; l.length;) {
      let i = 0;
      if (wide(l[0]) && col === 4) {
        const after = new Set([l[0].id]);
        i = l.findIndex((c, n) => { if (!n) return false; if (before(c).some((x) => after.has(x)) || wide(c)) return after.add(c.id), false; return !before(c).some((x) => l.slice(0, n).some((y) => y.id === x)); });
        if (i < 0) i = 0, col = 0;
      }
      const [c] = l.splice(i, 1);
      done.push(c), col = (col + (wide(c) ? 2 : 1)) % 5;
    }
    ch.cards = done;
  }
  const seen = new Set<string>();
  for (const c of out.flatMap((x) => x.cards)) { if (before(c).some((n) => mine.has(n) && !seen.has(n))) console.log(`ordre, âge ${age} : ${c.id} avant ce qu'elle demande`); seen.add(c.id); }
  return out;
}
const wide = (c: Card) => c.what === "Fonde un quartier" || c.what === "Monument";
const WAITS = { get: (id: string) => waits.get(id) };
const ordreHtml = (age: number) => {
  const chs = chapters(age), num = new Map(chs.flatMap((x) => x.cards).map((c, i) => [c.id, i + 1])), levels = cards.filter((c) => c.age === age && c.size).sort((a, b) => ROWS.indexOf(a.row) - ROWS.indexOf(b.row) || a.rank - b.rank);
  const needs = (c: Card) => NEEDS.filter(([, b]) => b === c.id).map(([a]) => a).join(" ");
  const price = (c: Card) => `<span class="pr">${c.cost.map((s) => `<span${VIAL_AGE[s.id] ? ` style="border-color:${col(VIAL_AGE[s.id])}"` : ""} title="${s.n} ${esc(nm(s.id))}${VIAL_AGE[s.id] ? `, savoir ${VIAL_AGE[s.id]}` : ""}">${ic(s.id)}${s.n}</span>`).join("") || "offert"}</span>`;
  const foot = (c: Card) => {
    const inside = c.size || wide(c) || c.what === "Ajoute un bloc", name = c.size ? quarterDefs.find((q) => c.id.startsWith(`taille_${q.id}_`))!.def.name : c.where, type = inside ? quarterDefs.find((q) => q.def.name === name)?.type ?? c.row : c.what === "Bonus" ? "bonus" : c.what === "Monument" ? "research" : "map";
    return `<div class="ft"><i>${draw(type)}</i><span>${c.what === "Monument" ? `À bâtir dans : ${esc(c.where)}` : inside ? esc(wide(c) ? QN[c.row][0] : name) : c.what === "Bonus" ? "Bonus pour tous" : "Hors quartier"}</span></div>`;
  };
  const gain = (g: Gain) => `<div class="gn">${draw(g.icon)}<span>${g.big ? `<b>${g.big}</b> ` : ""}${esc(g.text)}${g.items ? ` ${g.items.length === 1 ? `${ic(g.items[0])}<b>${esc(nm(g.items[0]))}</b>` : g.items.slice(0, 4).map(ic).join("") + (g.items.length > 4 ? `<small title="${esc(g.items.map(nm).join(", "))}">+${g.items.length - 4}</small>` : "")}` : ""}</span></div>`;
  const row = (label: string, l: string[], most: number) => l.length ? `<div class="op"><small>${label}</small>${l.slice(0, most).join("")}${l.length > most ? `<small>+${l.length - most}</small>` : ""}</div>` : "";
  const thumb = (img: string | undefined, name: string, a: number, under = "") => `<span class="tb" style="border-color:${col(a)}" title="${esc(name)}">${img ? `<img loading="lazy" src="../../../agent-tools/${img}" alt="${esc(name)}">` : `<em>${esc(name)}</em>`}${under}</span>`;
  // what a thing made here goes into, else what the vial pays
  const uses = (c: Card) => {
    const makes = [...new Set(gains.get(c.id)!.map((g) => g.makes).filter(Boolean))] as string[], vial = makes.find((i) => VIAL_AGE[i]);
    if (vial) return `<div class="op"><small>Paie</small><b>${cards.filter((x) => x.cost.some((s) => s.id === vial)).length} recherches</b></div>`;
    const l = [...new Set(makes.flatMap((i) => [...ITEMUSE.get(i) ?? []]))].filter((i) => icon(i)).sort((a, b) => itemAge(rules, a) - itemAge(rules, b));
    return row("Sert à", l.map(ic), 5);
  };
  const opens = (c: Card) => {
    const ids = new Set(NEEDS.filter(([a]) => a === c.id).map(([, b]) => b));
    return row("Ouvre", cards.filter((x) => ids.has(x.id)).sort((a, b) => a.age - b.age || a.rank - b.rank).map((x) => thumb(x.img[0], `${x.name}${x.age > age ? ` (âge ${x.age})` : ""}`, x.age)), wide(c) ? 7 : 4);
  };
  const small = (c: Card, most: number) => { const l = partsOf.get(c.id) ?? []; return l.length ? `<div class="parts">${l.slice(0, most).map((p) => `<span title="${esc(p.name)}"><img loading="lazy" src="../../../agent-tools/${p.img}" alt="${esc(p.name)}"><em>${p.g ? p.g.big && !p.g.items ? `${draw(p.g.icon)}${p.g.big}` : p.g.items ? ic(p.g.items[0]) : draw(p.g.icon) : ""}</em></span>`).join("")}${l.length > most ? `<small title="${esc(l.slice(most).map((p) => p.name).join(", "))}">+${l.length - most}</small>` : ""}</div>` : ""; };
  const card = (c: Card) => {
    const g = gains.get(c.id)!, two = uses(c), next = c.size ? "" : opens(c), most = two && next ? 2 : 3;
    return `<div class="c${wide(c) ? " wide" : ""}${c.what === "Monument" ? " next" : ""}${c.size ? " soon" : ""}${c.key ? " key" : ""}" data-id="${c.id}" data-needs="${needs(c)}" style="--c:${col(c.whereAge)}" title="${esc(c.tip ?? unlockOf.get(c.id)?.text ?? "")}">${price(c)}<b class="ti">${num.has(c.id) ? num.get(c.id) + ". " : ""}${esc(c.name)}${c.fresh ? ` <i class="f">${c.fresh}</i>` : ""}${WAITS.get(c.id) ? ` <i class="f" title="S’ouvre quand cette étape du monument est finie">après l’étape ${WAITS.get(c.id)}</i>` : ""}</b><div class="ci">${c.img.slice(0, 1).map((i) => `<img loading="lazy" src="../../../agent-tools/${i}" alt="">`).join("") || draw(g[0].icon)}</div><div class="ct">${c.what === "Monument" ? `<div class="nq">${age < 7 ? `Passe à l’âge ${age + 1}` : "La fusée décolle d’ici"}</div><small>${monuments(age)[0].stages.length} étapes : ${esc(monuments(age)[0].stages.map((x: any) => x.name).join(", "))}</small>` : wide(c) ? `<div class="nq">Nouveau quartier : ${gains.get(c.id)![0].big} blocs à poser</div>${small(c, 6)}` : g.slice(0, most).map(gain).join("") + (g.length > most ? `<small>+${g.length - most} autre${g.length > most + 1 ? "s" : ""}</small>` : "")}</div><div class="nx">${two + next}</div>${foot(c)}</div>`;
  };
  const band = (title: string, text: string, l: Card[], got: string[] = []) => l.length || got.length ? `<div class="band"><div class="bh"><b>${title}</b> <small>${esc(text)}</small></div><div class="grid">${l.map(card).join("")}</div>${got.map((v) => `<div class="got" style="border-color:${col(age)}">${ic(v)}<b>${esc(nm(v))}</b> : première fiole du savoir ${age} possible</div>`).join(" ")}</div>` : "";
  const shown = chs.filter((x) => x.cards.length || x.got.length);
  return `<div class="scroll"><div id="order"><svg id="links"></svg>${shown.map((x, n) => band(`${n + 1}. ${esc(x.titre)}`, x.texte, x.cards, x.got)).join("")}${band("À tout moment : agrandir les quartiers", "Pas une recherche : on améliore le bâtiment central avec des matériaux.", levels)}</div></div>`;
};
const questRow = (o: any, i: number) => {
  const old = OLD.rules.objectives.find((x: any) => x.id === o.id), oldAge = OLD.questAge[o.id];
  const q = o.when?.build && quarterDefs.find((x) => x.id === o.when.build), state = !old ? "nouvelle" : old.text !== o.text || JSON.stringify(old.when) !== JSON.stringify(o.when) ? "réécrite" : oldAge === undefined ? "" : "";
  const img = q ? imgOf(q.id, o.when.kind ? q.def.grows.kinds.find((k: any) => k.id === o.when.kind)?.target : heartOf(q).target) : o.when?.build ? imgBuild(o.when.build) : undefined;
  return `<li>${img ? `<img loading="lazy" src="../../../agent-tools/${img}" alt="">` : ""}<span>${i + 1}. ${esc(o.text)}${state ? ` <i class="f">${state}</i>` : ""}</span></li>`;
};
const storyOf = (age: number) => {
  const all = rules.objectives.filter((o: any) => R.questAge[o.id] === age), minute = all.filter((o: any) => o.line === "minute"), by = new Map<string, any>(minute.map((o: any) => [o.id, o]));
  const out: any[] = [], nexts = new Set(minute.map((o: any) => o.next));
  for (let o = minute.find((x: any) => !nexts.has(x.id)); o && !out.includes(o); o = by.get(o.next)) out.push(o);
  if (out.length !== minute.length) console.log("quêtes hors de la chaîne, âge", age, minute.filter((o: any) => !out.includes(o)).map((o: any) => o.id));
  return { minute: out, long: all.filter((o: any) => o.line === "long"), phase: all.filter((o: any) => o.line === "phase"), grow: all.filter((o: any) => o.line === "grow") };
};
const by = (r: any) => r.unlock ? `${esc(unlockName.get(r.unlock) ?? r.unlock)}<br>${vials(unlockOf.get(r.unlock)?.cost)}` : r.q ? `<span class="mut">ouvert avec le quartier</span>` : `<span class="mut">ouvert dès l’âge ${r.age}</span>`;
const CLASSE: Record<string, [string, string]> = { cour: ["🌳", "Cour"], bonus: ["⏫", "Bonus"], cle: ["🗝️", "Clé"], deco: ["🌼", "Décor"], repos: ["🪑", "Repos"] };
const mecaRole = (r: any) => { const m = mecaOf(r), b = branchOf(r); return m?.classe ? `<span class="fx"><i>${CLASSE[m.classe][0]}</i><b>${CLASSE[m.classe][1]}</b></span>` : roleHtml(r) + (b ? `<br><small>branche ${esc(b.nom)}</small>` : groupOf(r.type, r.kind, storeAgeOf(r)) ? `<br><small>groupe ${esc(groupOf(r.type, r.kind, storeAgeOf(r)))}</small>` : ""); };
const storeAgeOf = (r: any) => kinds.find((x) => x.q.id === r.q && x.k.id === r.kind)?.k.gives?.storeAge;
const gainHtml = (g: Gain) => `<span class="fx">${draw(g.icon)}<b>${g.big}</b> ${esc(g.text)}</span>`;
const mecaFx = (r: any) => { const m = mecaOf(r); return !m ? fxHtml(r) : m.classe ? mecaGains(r.type, m, r.seat?.n).map(gainHtml).join("<br>") : fxHtml(r) + "<br>" + mecaGains(r.type, m).map(gainHtml).join("<br>"); };
const reachHtml = (r: any) => { const m = mecaOf(r); return m?.bonus.length ? `<b>${esc([...new Set(m.bonus.map((b) => scopeText(r.type, b)))].join(", "))}</b>` : m?.classe === "deco" || m?.classe === "repos" ? r.type === "home" ? "ses habitants" : "ceux qui y travaillent" : r.type === "town" || r.type === "mineral" ? "—" : "le quartier"; };
const wantsHtml = (r: any) => {
  const l = wantsOf(r.type, r.kind, r.work), b = branchOf(r), out: string[] = [];
  if (l.length) out.push(l.map((w) => { const x = refFor(r.type, w); return x ? `<span class="th">${x.img ? `<img class="ic" loading="lazy" src="../../../agent-tools/${x.img}" alt="">` : ""}${esc(plain(x))}</span>` : esc(w); }).join(" ou "));
  if (b && b.id && r.type === "craft" && !l.length) out.push(`<span class="mut">rien : ouvre sa branche</span>`);
  return out.join("<br>") || `<span class="mut">—</span>`;
};
const quarterHtml = (age: number) => ROWS.map((type) => {
  const fresh = refs.filter((r) => r.type === type && r.age === age), q = quarterDefs.filter((x) => x.type === type && x.age <= age).sort((a, b) => b.age - a.age)[0], here = quarterDefs.find((x) => x.type === type && x.age === age), up = grow.filter((g) => g.age === age && g.q.type === type);
  if (!fresh.length && !up.length && !here) return "";
  const add = cards.filter((c) => c.age === age && c.row === type && c.whereAge < age && !c.size && c.what === "Ajoute un bloc");
  const old = here ? refs.filter((r) => r.type === type && r.age < age && r.used.includes(age)) : [];
  const status = [here ? `<b>Fondé à cet âge</b> : ${esc(here.def.name)}, ${here.def.grows.sizes?.[0]} blocs au départ, ${stacks(here.def.cost)}` : q ? `Toujours ${esc(q.def.name)} ${badge(q.age)}` : type === "town" ? "Les deux seules choses qui se posent sans quartier : ton établi et ta première réserve." : "", ...up.map((u) => `<b>Niveau ${u.level}</b> : améliorer « ${esc(plain(u.at))} » fait passer ${esc(u.q.def.name)} ${badge(u.q.age)} de ${u.from} à ${u.to} blocs, pour ${stacks(u.cost)}`), add.length ? `<b>S’enrichit</b> : ${add.map((c) => `${esc(c.name)} dans ${esc(c.where)} ${badge(c.whereAge)}`).join(", ")}` : ""].filter(Boolean);
  return `<section class="qt"><h3 id="q-${type}">${QN[type][0]}</h3><ul>${status.map((s) => `<li>${s}</li>`).join("")}</ul>${here ? roomHtml(here) : ""}${fresh.length ? table(["Réf.", "Image", "Nom", "Forme", "Rôle", "Donne", "Pour qui", "Demande dans le quartier", "Débloqué par", "Prix"], fresh.map((r) => [r.age, `<code>${r.ref}</code>`, pic(r.img, r.name), `<b>${esc(r.name)}</b>`, r.shape, mecaRole(r), `${mecaFx(r)}${r.state === "existe" ? "" : ` <i class="f">${r.state}</i>`}`, reachHtml(r), wantsHtml(r), by(r), stacks(r.cost)])) : ""}${old.length ? `<details class="all"><summary>Repris des âges d’avant : ${old.length} bloc${old.length > 1 ? "s" : ""}</summary><div class="chips">${old.map((r) => `<span style="--c:${col(r.age)}">${r.img ? `<img loading="lazy" src="../../../agent-tools/${r.img}" alt="">` : ""}<code>${r.ref}</code> ${esc(r.name)}</span>`).join("")}</div></details>` : ""}</section>`;
}).join("");
const restHtml = (age: number) => {
  const rows = ["home", "craft", "research", "store", "harvest", "mineral", "farm"].flatMap((type): [number, ...unknown[]][] => {
    const q = quarterDefs.filter((x) => x.type === type && x.age <= age).sort((a, b) => b.age - a.age)[0];
    if (!q) return [];
    const list = q.def.grows.kinds.filter((k: any) => !k.way && k.seats && R.kindAge[`${q.id}/${k.id}`] <= age && (R.kindAge[`${q.id}/${k.id}`] >= q.age)).map((k: any) => ({ k, r: refs.find((r) => r.type === type && r.kind === k.id && r.target === k.target) })).filter((x: any) => !x.r || x.r.age >= q.age - 1);
    const now = OLD.rules.builds.find((b: any) => b.id === q.id)?.grows.kinds ?? [], max = (k: any) => Math.min(...(q.def.grows.tiers ?? []).slice(-1).map((t: any) => t.most[k.id] ?? 1));
    return [[q.age, `${esc(q.def.name)}<br><small>${QN[type][0]}</small>`, `<div class="chips">${list.map(({ k, r }: any) => `<span data-a="${r?.age ?? q.age}" style="--c:${col(r?.age ?? q.age)}">${r?.img ? `<img loading="lazy" src="../../../agent-tools/${r.img}" alt="">` : ""}${esc(k.name)} : ${k.seats.n}${now.find((x: any) => x.id === k.id)?.seats ? "" : ` <i class="f">nouveau</i>`}</span>`).join("")}</div>`, r1(list.reduce((a: number, { k }: any) => a + k.seats.n * max(k), 0))]];
  });
  return table(["Quartier", "Où l’on se repose (places par bloc)", "Places, quartier plein"], rows);
};
const recipeHtml = (k: number) => {
  const rows = graphs[k].nodes.filter((n) => !["Récolte végétale", "Récolte minérale"].includes(n.lane)).sort((a, b) => LANES.indexOf(a.lane) - LANES.indexOf(b.lane) || a.d - b.d).flatMap((n) => n.recipes.filter((x: any) => Object.keys(x.it.in).length).map((x: any): [number, ...unknown[]] => [n.age, `${pic(n.img, n.name)}`, `<b>${esc(n.name)}</b><br><small>${n.lane}</small>`, Object.entries(x.it.in).map(([j, q]) => `<span class="th">${ic(j)}${q} ${esc(nm(j))}</span>`).join(" + "), `<span class="th">${ic(x.i)}${x.it.out} ${esc(nm(x.i))}</span>`, `${r1(x.it.s)} s`, r1(x.q), r1(x.w)]));
  return table(["", "Bâtiment", "Entre", "Sort", "Durée", "Par minute, en tout", "Personnes"], rows);
};
const priceHtml = (k: number) => {
  const b = bills[k], age = k + 1;
  return `<p>Aujourd’hui, construire prend environ <b>${Math.round(b.now * 100)} %</b> de la récolte de l’âge. Proposé : bâtiments ×${r1(b.f)}, monument ×${r1(b.fm)}, soit <b>${Math.round(b.then * 100)} %</b>. Ces prix ne sont pas encore dans les fichiers de règles.</p>${table(["Poste", "À bâtir", "Prix moyen actuel", "Prix proposé"], [...b.lines.map(([w, n, c]): [number, ...unknown[]] => [age, w, n, stacks(c), stacks(c, b.f)]), ...monuments(age).map((m: any): [number, ...unknown[]] => [age, `<b>Monument : ${esc(m.name)}</b>`, 1, stacks(m.cost), stacks(m.cost, b.fm)])])}`;
};
/** What opens the next age: where it stands, what each stage asks for, what it gives. */
const doorOf = (age: number) => { const m = monuments(age)[0], a = ACC.blocs[m.id], q = quarterDefs.find((x) => x.id === a.quartier)!, u = unlockOf.get(lockOf(m.id)[0]); return { m, q, u, img: IMG[`b/${m.id}`] }; };
/** The choice a monument gives: two bonuses, one is kept for the whole game. */
const choixHtml = (age: number) => { const c = CHOIX.find((x) => x.age === age); return c ? `<h3>Le choix du monument</h3><p>À la dernière étape, un panneau propose deux bonus. <b>On en garde un pour toute la partie</b>, l’autre est perdu.</p>${table(["Choix", "Bonus permanent"], c.options.map((o): [number, ...unknown[]] => [0, `<b>${esc(o.nom)}</b>`, esc(o.effet)]))}` : ""; };
const doorHtml = (age: number) => {
  const { m, q, u, img } = doorOf(age), n = m.stages.length, was = age > 1 ? runs[age - 2].r.pop : 0, folk = (i: number) => Math.round(was + (runs[age - 1].r.pop - was) * (FOULE[0] + (FOULE[1] - FOULE[0]) * i / Math.max(1, n - 1)));
  return `<h2 id="suivant">${age < 7 ? `Passer à l’âge ${age + 1}` : "Finir le jeu"}</h2><div class="door" style="--c:${col(Math.min(7, age + 1))}">${img ? `<img src="../../../agent-tools/${img}" alt="">` : ""}<div><b class="big">Bâtis : ${esc(m.name)}${age === 7 ? " et sa fusée" : ""}</b><p>Dans le quartier <b>${esc(q.def.name)}</b> (${QN[q.type][0].toLowerCase()}). Il s’ouvre avec la recherche <b>« ${esc(u?.name ?? m.name)} »</b>${u?.cost?.length ? ` : ${stacks(u.cost)}` : ", offerte"}${u?.needs?.length ? `, après ${u.needs.map((x: string) => `« ${esc(unlockName.get(x))} »`).join(" et ")}` : ""}.</p><p>${age < 7 ? `Il se bâtit en ${n} étapes, pendant que tu fais le reste de l’âge. <b>Quand la dernière étape est finie, l’âge ${age + 1} commence.</b> Rien d’autre ne bloque.` : `D’abord le pas de tir, puis les quatre morceaux de la fusée, posés comme des blocs. <b>Le dernier posé, elle peut partir.</b>`}</p></div></div>${table(["Étape", "Il faut apporter", "Habitants qu’il faut avoir", "Ce qu’elle donne"], m.stages.map((x: any, i: number): [number, ...unknown[]] => [0, `<b>${i + 1}. ${esc(x.name)}</b>`, stacks(x.cost), folk(i), i === n - 1 ? age < 7 ? `<b>L’âge ${age + 1}</b>` : "<b>Le décollage</b>" : [`${VAGUES[age - 1]} habitants arrivent`, ...((l) => l ? [`${l} recherche${l > 1 ? "s" : ""} de plus`] : [])([...waits].filter(([id, w]) => w === i + 1 && cards.find((c) => c.id === id)?.age === age).length)].join(", ")]))}`;
};
// ------------------------------------------------ what makes the base quarters give more, age after age
const GAIN: [string, string][] = [["vitesse", "Vitesse"], ["production", "Production"], ["porteurs", "Porteurs"]];
const boosters = (type: string, age: number) => refs.filter((r) => r.type === type && r.age <= age && mecaOf(r)?.bonus.some((b) => GAIN.some(([g]) => g === b.sur)));
const placesFor = (type: string, age: number) => { const q = quarterDefs.filter((x) => x.type === type && x.age <= age).sort((a, b) => b.age - a.age)[0]; return q ? place(sizesOf(q)[topLevel(q, age)], type).bonus : 0; };
/** The most one branch can have in one quarter: the best blocks that fit, each counted once. */
const bestGain = (type: string, age: number, branch: string) => {
  const l = boosters(type, age).map((r) => Object.fromEntries(mecaOf(r)!.bonus.filter((b) => !b.pour || b.pour.includes(branch)).map((b) => [b.sur, b.n]))).filter((x) => Object.keys(x).length).sort((a: any, b: any) => (b.vitesse ?? 0) + (b.production ?? 0) - (a.vitesse ?? 0) - (a.production ?? 0) || (b.porteurs ?? 0) - (a.porteurs ?? 0)).slice(0, placesFor(type, age));
  const sum = (g: string) => Math.min(PLAFOND_TERRE, l.reduce((a, x: any) => a + (x[g] ?? 0), 0));
  return { v: sum("vitesse"), p: sum("production"), c: sum("porteurs") };
};
const LIEUX: [string, string][] = [["harvest", "foret"], ["harvest", "plantes"], ["mineral", ""], ["farm", "cultures"], ["farm", "elevage"]];
const lieuName = (t: string, b: string) => `<b>${QTYPE[t]}</b>${b ? `<br><small>${esc(branchName(t, b))}</small>` : ""}`;
const timesOf = (g: { v: number; p: number }) => `×${r1((1 + g.v / 100) * (1 + g.p / 100))}`;
const boostHtml = (age: number) => table(["Quartier", "Nouveau à cet âge", "Déjà là", "Places de bonus par quartier", "Au mieux, vitesse", "Au mieux, production", "En tout"], LIEUX.filter(([t]) => placesFor(t, age)).map(([t, b]): [number, ...unknown[]] => {
  const l = boosters(t, age).filter((r) => mecaOf(r)!.bonus.some((x) => !x.pour || x.pour.includes(b))), g = bestGain(t, age, b), show = (r: any) => `<div class="bl">${r.img ? `<img loading="lazy" src="../../../agent-tools/${r.img}" alt="">` : ""}<span><b>${esc(plain(r))}</b><br>${mecaOf(r)!.bonus.map((x) => bonusText(t, x)).join(", ")}</span></div>`;
  return [0, lieuName(t, b), l.filter((r) => r.age === age).map(show).join("") || `<span class="mut">—</span>`, l.filter((r) => r.age < age).map((r) => esc(plain(r))).join(", ") || `<span class="mut">—</span>`, placesFor(t, age), `+${g.v} %`, `+${g.p} %`, `<b>${timesOf(g)}</b>`];
}));
// ------------------------------------------------ the rhythm of an age
const ordered = AGES.map((age) => chapters(age).flatMap((x) => x.cards));
/** Recherches qu'on peut garder pour une étape du monument : ni l'histoire, ni la fiole, ni le monument n'en ont besoin. */
const spare = new Set(ordered.flatMap((l) => l.filter((c) => !c.key && c.what !== "Monument" && !ORDER.steps.find((s) => s.id === c.id)!.key).map((c) => c.id)));
for (let more = true; more;) { more = false; for (const c of ordered.flat()) if (!spare.has(c.id)) for (const n of c.needs) if (spare.delete(n)) more = true; }
/** After which stage of the monument a spare research opens (0: at once). */
const waits = new Map(AGES.flatMap((age) => { const l = ordered[age - 1].filter((c) => spare.has(c.id)), n = monuments(age).reduce((a: number, b: any) => a + (b.stages?.length ?? 1), 0); return l.map((c, i): [string, number] => [c.id, Math.ceil(n * Math.floor(3 * i / l.length) / 3)]); }));
const NAV = (cur: number | string) => `<nav><a href="index.html"${cur === 0 ? ` class="on"` : ""}>Vue d’ensemble</a>${AGES.map((a) => `<a href="age${a}.html" style="border-bottom-color:${col(a)}${cur === a ? `;background:${col(a)};color:#111` : ""}">Âge ${a}</a>`).join("")}<a href="quartiers.html"${cur === "q" ? ` class="on"` : ""}>Quartiers et bonus</a><a href="boucle.html"${cur === "b" ? ` class="on"` : ""}>Boucle de jeu</a><a href="references.html"${cur === "r" ? ` class="on"` : ""}>Références</a></nav>`;
/** The sections of an age, one tab each; what comes before the first title always shows. Without script, all of them show. */
const tabbed = (body: string, subs: [string, string][], age: number) => {
  const [top, ...parts] = body.split(/(?=<h2 id=")/), ids = parts.map((x) => x.match(/^<h2 id="([^"]+)"/)![1]);
  if (ids.join() !== subs.map(([i]) => i).join()) console.log(`onglets, âge ${age} :`, ids.join(), "au lieu de", subs.map(([i]) => i).join());
  return `${top}<nav class="tabs">${subs.map(([i, t]) => `<a href="#${i}" data-tab="${i}">${t}</a>`).join("")}${age > 1 ? `<label class="only"><input type="checkbox" id="only"> Seulement l’âge ${age}</label>` : ""}</nav>${parts.map((x, i) => `<section class="tab" data-tab="${ids[i]}">${x}</section>`).join("")}`;
};
const page = (file: string, title: string, cur: number | string, body: string, subs: [string, string][] = []) => Deno.writeTextFileSync(`${DIR}${file}`, `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><link rel="stylesheet" href="style.css"></head><body data-age="${typeof cur === "number" ? cur : 0}"><header>${NAV(cur)}${subs.length && typeof cur !== "number" ? `<nav class="sub">${subs.map(([i, t]) => `<a href="#${i}">${t}</a>`).join("")}</nav>` : ""}</header><main>${typeof cur === "number" && cur ? tabbed(body, subs, cur) : body}</main><script src="page.js"></script></body></html>
`);

for (const age of AGES) {
  const k = age - 1, c = T.chapitres[k], story = storyOf(age), run = runs[k].r, part = (rules.parts ?? []).filter((p: any) => p.age === age), mine = [...CHANGES.filter((x) => x.age === age), ...refs.filter((r) => r.age === age && mecaOf(r)?.avant).map((r) => ({ sujet: `Bloc « ${plain(r)} » (${QTYPE[r.type].toLowerCase()})`, avant: mecaOf(r)!.avant, apres: mecaGains(r.type, mecaOf(r)!, r.seat?.n).map((g) => `${g.big} ${g.text}`.trim()).join(", "), pourquoi: r.came ? "le bonus sert mieux dans ce quartier" : "chaque quartier a ses cours, ses bonus, son décor et son repos" }))], def = rules.ages.find((a: any) => a.id === age);
  const fix = (p: any) => rules.recipes.find((r: any) => r.out.id === p.fixed);
  page(`age${age}.html`, `Âge ${age} : ${c.titre}`, age, `
<h1 style="color:${col(age)}">Âge ${age} : ${esc(c.titre)}</h1><p class="lead">${esc(c.texte)}</p>
<div class="facts"><div><b>${run.pop}</b> habitants, ${run.towns.length} ville${run.towns.length > 1 ? "s" : ""}</div><div><b>${P.minutes[k]} min</b> supposées pour calculer les débits, <a href="boucle.html">durée simulée ici</a></div><div><b>${VIALS[age].map((v) => esc(nm(v))).join(", ")}</b><br>savoir ${age}, ${r1(run.flux)} par minute</div><div><b>${monuments(age).map((m: any) => esc(m.name)).join(", ")}</b><br>${age < 7 ? `ouvre l’âge ${age + 1}, <a href="#suivant">voir comment</a>` : "la fusée part d’ici"}</div></div>
${doorHtml(age)}${choixHtml(age)}
<h2 id="ordre">Ordre des recherches</h2><p>Les recherches suivent l’histoire, chapitre par chapitre. Une carte double fonde un quartier, avec ses premiers blocs et ce que chacun donne. La carte blanche et large est celle qui fait passer à l’âge suivant. Contour jaune : l’histoire la demande ; les autres sont libres. En haut à droite, le prix.</p><p><b>En vert, ce que la recherche débloque.</b> « Sert à » : ce qu’on fabrique avec le nouvel objet. « Ouvre » : les recherches suivantes (le bord est la couleur de leur âge).</p><p class="lgd">${ROWS.map((r) => `<span><i>${draw(r)}</i>${QN[r][0]}</span>`).join("")}<span><i>${draw("map")}</i>Sur la carte</span><span><i>${draw("bonus")}</i>Bonus pour tous</span></p><p>Les flèches n’apparaissent qu’au clic sur une carte : <span class="lg in">bleu : ce qu’il faut avant</span> <span class="lg out">orange : ce que ça ouvre</span>. Seul le parent direct est relié.</p>${ordreHtml(age)}
<h2 id="histoire">Déroulé de l’histoire</h2><p>${esc(def?.text ?? "")}</p>${part.map((p: any) => `<p class="part"><b>Pièce de la capsule : ${esc(p.name)}.</b> ${esc(p.text)} Pour la réparer : ${stacks(fix(p)?.in)}.</p>`).join("")}<ol class="quests">${story.minute.map(questRow).join("")}</ol>
<div class="two"><div><h3>Au long cours</h3><ul>${story.long.map((o: any) => `<li>${esc(o.text)}</li>`).join("") || "<li>Rien</li>"}</ul></div><div><h3>Pour finir l’âge</h3><ul>${story.phase.map((o: any) => `<li>${esc(o.text)}</li>`).join("") || "<li>Rien</li>"}</ul><p class="wall"><b>Ce qui pousse à la suite :</b> ${esc(c.mur)}</p></div></div>
<h2 id="quartiers">Quartiers et bâtiments</h2><p>Les règles communes (places, branches, bonus, malus) sont dans <a href="quartiers.html">Quartiers et bonus</a>.</p>${quarterHtml(age)}
<h2 id="repos">Places de repos</h2><p>Les habitants s’y assoient, mangent et discutent pendant leur journée. Il en faut dans les maisons et dans les ateliers.</p>${restHtml(age)}
<h2 id="recoltes">Récoltes</h2><h3>Ce qui fait produire plus</h3><p>Les camps, les mines et la ferme ne changent pas de quartier : on leur ajoute des blocs. Un bloc compte une fois par quartier. Quand les places de bonus sont pleines, on remplace un vieux bloc par un meilleur.</p>${boostHtml(age)}<h3>Végétale : combien de plantes pour un cueilleur</h3>${table(["Ressource", "Métier", "Culture", "Une plante donne", "Plantes pour 1 cueilleur (sans bonus)", "Besoin par minute", "Cueilleurs", "Plantes en tout", "Semeurs"], cropRows(k))}${age > 1 ? `<p class="mut">Règle du jeu : un arbre sauvage coupé ne revient jamais, un arbre planté revient.</p>` : ""}
<h3>Minérale : les gisements suffisent-ils ?</h3>${table(["Minerai", "Bâtiment", "Besoin par minute", "Mineurs", "Sur l’âge", "Depuis le début", "Gisements aujourd’hui (premier, puis un moyen)", "Proposé"], oreRows(k))}
<h2 id="recettes">Ateliers et recettes</h2><p>Contour jaune : nouveau à cet âge. Les flèches n’apparaissent qu’au clic sur un bâtiment : <span class="lg in">bleu : ce qui entre</span> <span class="lg out">orange : ce qui sort</span>. Un objet déjà apporté par un parent n’a pas de deuxième flèche ; la liste complète est dans le détail.</p>${chainSvg(k)}${k ? chainSvg(k, true) : ""}<details><summary>Le détail des recettes</summary>${recipeHtml(k)}</details>
<h2 id="prix">Prix</h2>${priceHtml(k)}
<h2 id="changements">Ce qui change dans les règles</h2>${table(["Quoi", "Aujourd’hui", "Proposé", "Pourquoi"], mine.map((x) => [age, esc(x.sujet), esc(x.avant), esc(x.apres), esc(x.pourquoi)]))}
<h2 id="manque">Ce qui manque</h2>${table(["Quoi", "Détail", "Type"], T.manques.filter((m: any) => m.age === age).map((m: any) => [age, esc(m.quoi), esc(m.detail), esc(m.type)]))}`,
    [["suivant", age < 7 ? `Passer à l’âge ${age + 1}` : "Finir le jeu"], ["ordre", "Recherches"], ["histoire", "Histoire"], ["quartiers", "Quartiers"], ["repos", "Repos"], ["recoltes", "Récoltes"], ["recettes", "Recettes"], ["prix", "Prix"], ["changements", "Changements"], ["manque", "Manques"]]);
}
// ------------------------------------------------ how a town works: the page of the quarters
/** The plan of the whole game: quarters stay from age to age and grow; new ones are founded when the old ones cannot take a trade. */
interface Placed { q: any; level: number; br: Set<string>; put: Map<string, number> }
function topLevel(q: any, age: number) { return sizesOf(q).filter((_, i) => levelAge(q, i) <= age).length - 1; }
const nearBy = (type: string, a: string, b: string) => type === "store" || VOISINES[type].some(([x, y]) => x === a && y === b || x === b && y === a);
const plans: Record<string, Placed[][]> = {};
function planOf(type: string, needAt: (age: number) => { t: string; b: string; n: number }[]) {
  let own: Placed[] = [];
  plans[type] = AGES.map((age) => {
    const need = needAt(age), roots = [...new Set(need.map((x) => x.b))], defs = quarterDefs.filter((q) => q.type === type && q.age <= age && q.id !== "grow_craft1").sort((a, b) => b.age - a.age);
    const offers = (q: any, t: string) => q.def.grows.kinds.some((k: any) => R.kindAge[`${q.id}/${k.id}`] <= age && (type === "store" ? k.id === t : k.gives?.work?.build === t));
    const more = (q: any) => type === "store" && q.id === "grow_store5" ? 1 : 0;
    let best: Placed[] | null = null, seed = 7;
    const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, score = (l: Placed[]) => l.length * 100 + l.filter((x) => !x.put.size).length;
    for (let go = 0; go < 1500; go++) {
      const l: Placed[] = own.map((x) => ({ ...x, br: new Set(), put: new Map() })), order = roots.map((b) => [b, rnd()] as const).sort((a, b) => a[1] - b[1]).map((x) => x[0]);
      for (const b of order) for (const x of need.filter((y) => y.b === b)) {
        let left = x.n;
        const put = (s: Placed) => {
          const i = topLevel(s.q, age), lim = limOf(s.q), used = [...s.put.values()].reduce((a, v) => a + v, 0);
          if (!left || !offers(s.q, x.t) || !s.br.has(b) && (s.br.size >= lim.branches[i] + more(s.q) || [...s.br].some((y) => !nearBy(type, y, b))) || !s.put.has(x.t) && s.put.size >= lim.types[i]) return;
          const n = Math.min(left, place(sizesOf(s.q)[i]).utiles - used);
          if (n > 0) s.br.add(b), s.put.set(x.t, (s.put.get(x.t) ?? 0) + n), left -= n;
        };
        l.forEach(put);
        for (const q = defs.find((d) => offers(d, x.t)); q && left > 0;) { const fresh = { q, level: 0, br: new Set<string>(), put: new Map() }; l.push(fresh), put(fresh); }
      }
      if (!best || score(l) < score(best)) best = l;
    }
    // no need to raise a quarter further than what it holds
    for (const x of best!) { const used = [...x.put.values()].reduce((a, v) => a + v, 0), lim = limOf(x.q); while (x.level < topLevel(x.q, age) && (place(sizesOf(x.q)[x.level]).utiles < used || lim.types[x.level] < x.put.size)) x.level++; }
    return own = best!;
  });
}
const tradesOf = (type: string) => (age: number) => graphs[age - 1].nodes.flatMap((n) => { const id = n.id === "kitchen" ? "hearth" : n.id, b = FAMILLE.get(`${type}/${id}`); return b ? [{ t: id, b: b.id, n: n.count }] : []; });
planOf("craft", tradesOf("craft")), planOf("farm", tradesOf("farm"));
planOf("store", (age) => [...new Map(kinds.filter((x) => x.q.type === "store" && x.a <= age && x.k.gives?.capacity && !meca("store", x.k.id)?.classe).map((x) => [x.k.id, { t: x.k.id, b: groupOf("store", x.k.id, x.k.gives.storeAge)!, n: 1 }])).values()]);
const bedsOf = (q: any, level: number) => { const l = kinds.filter((x) => x.q === q && x.k.gives?.beds && !meca("home", x.k.id)?.classe && refs.find((r) => r.type === "home" && r.kind === x.k.id)?.age === q.age).map((x) => x.k.gives.beds); return Math.round(l.reduce((a: number, b: number) => a + b, 0) / l.length * place(sizesOf(q)[level]).utiles); };
{
  let own: Placed[] = [];
  plans.home = AGES.map((age) => {
    own = own.map((x) => ({ ...x, level: topLevel(x.q, age) }));
    const q = quarterDefs.filter((x) => x.type === "home" && x.age <= age).sort((a, b) => b.age - a.age)[0], want = runs[age - 1].r.pop * (1 + LITS_LIBRES), beds = () => own.reduce((a, x) => a + bedsOf(x.q, x.level), 0);
    while (beds() < want || q.age === age && !own.some((x) => x.q === q)) own.push({ q, level: topLevel(q, age), br: new Set(), put: new Map() });
    return own;
  });
}
const plantsOf = (age: number, items: string[]) => CROPS.filter(([i]) => items.includes(i)).reduce((a, [item, , sower]) => { const pl = build(sower).planter, h = harvestRuleFor(rules, pl.sheet, pl.label) as any; return a + (runs[age - 1].r.made[item] ?? 0) * h.regrow / (/wood|resin/.test(item) ? REPOUSSE[age - 1] : 1) / 60 / h.gives.n; }, 0);
const CAMPS: [string, string[]][] = [["Forêt", ["wood", "resin"]], ["Plantes", ["fiber", "flax", "root"]]];
const campPlan = CAMPS.map(([, items]) => { let most = 0; return AGES.map((age) => most = Math.max(most, Math.ceil(plantsOf(age, items) / TERRAIN[Math.min(age, 3) - 1]))); });
const sitesAt = (age: number) => ORES.map(([item]) => { const j = jobsOf(age - 1).get(item) ?? 0; return [item, !j ? 0 : Math.max(1, Math.ceil(j / MINEURS_PAR_SITE))] as [string, number]; });
const planRows = (() => {
  const rows: [number, ...unknown[]][] = [], total = AGES.map(() => 0), campDef = quarterDefs.find((q) => q.id === "grow_harvest1");
  const cellsOf = (list: (age: number) => { size: number }[]) => AGES.map((age) => { const l = list(age), m = new Map<number, number>(); total[age - 1] += l.length; for (const x of l) m.set(x.size, (m.get(x.size) ?? 0) + 1); return [...m].sort((a, b) => b[0] - a[0]).map(([n, c]) => `<b>${c}</b> × ${n}`).join("<br>") || `<span class="mut">—</span>`; });
  const planned = (q: any) => cellsOf((age) => q.id === "grow_craft1" ? [{ size: sizesOf(q)[0] }] : q.type === "research" ? age >= q.age ? [{ size: sizesOf(q)[topLevel(q, age)] }] : [] : [...plans[q.type][age - 1].filter((x) => x.q === q).map((x) => ({ size: sizesOf(q)[x.level] })), ...q.type === "farm" && age >= 2 && !plans.farm[age - 1].length ? [{ size: sizesOf(q)[0] }] : []]);
  for (const type of ["home", "craft", "farm", "store", "research"]) for (const q of quarterDefs.filter((x) => x.type === type)) rows.push([q.age, `<b>${QTYPE[type]}</b>`, `${esc(q.def.name)} ${badge(q.age)}`, ...planned(q)]);
  CAMPS.forEach(([name], i) => rows.push([1, `<b>${QTYPE.harvest}</b>`, `Camp : ${name.toLowerCase()} ${badge(1)}`, ...cellsOf((age) => Array.from({ length: campPlan[i][age - 1] }, () => ({ size: sizesOf(campDef)[topLevel(campDef, age)] })))]));
  const mineDef = quarterDefs.find((q) => q.id === "grow_mine2")!;
  rows.push([2, `<b>${QTYPE.mineral}</b>`, `${esc(mineDef.def.name)} ${badge(2)}<br><small>un par gisement</small>`, ...AGES.map((age) => { const l = age < 2 ? [] : sitesAt(age).filter(([, n]) => n), c = l.reduce((a, [, n]) => a + n, 0); total[age - 1] += c; return c ? `<b>${c}</b> × ${sizesOf(mineDef)[topLevel(mineDef, age)]}<br>${l.map(([i, n]) => `${ic(i)}${n}`).join(" ")}` : `<span class="mut">—</span>`; })]);
  rows.push([0, "<b>Total</b>", "quartiers", ...total.map((n) => `<b>${n}</b>`)]);
  rows.push([0, "<b>Habitants</b>", "toutes les villes", ...runs.map((r) => r.r.pop)]);
  return rows;
})();
const planBeds = AGES.map((age) => plans.home[age - 1].reduce((a, x) => a + bedsOf(x.q, x.level), 0));
/** Is what each block asks for there when it opens? Has every quarter its court, its decoration, its rest and its bonus? */
function checkMeca() {
  const first = new Map<string, number>(), K = new Set<string>(rules.unlocks.filter((u: any) => u.auto).map((u: any) => u.id));
  ORDER.steps.forEach((s, i) => { K.add(s.id); for (const x of ORDER.makeable(K, s.age).stands) if (!first.has(x)) first.set(x, i); });
  for (const { q, k } of kinds) {
    const w = wantsOf(q.type, k.id, k.gives?.work?.build);
    if (!w.length) continue;
    const opts = q.def.grows.kinds.filter((x: any) => w.some((y) => answers({ k: x }, y))), free = refs.some((r) => r.type === q.type && w.includes(r.kind) && r.state === "dessin à remettre");
    if (!opts.length) { if (!free && !kinds.some((x) => x.q.type === q.type && w.some((y) => answers(x, y)))) console.log(`mécanique : ${q.id}/${k.id} demande un bloc inconnu`, w); continue; }
    const at = first.get(`${q.id}/${k.id}`) ?? Infinity, by = Math.min(...opts.map((x: any) => first.get(`${q.id}/${x.id}`) ?? Infinity));
    if (by > at) console.log(`mécanique : dans ${q.id}, « ${k.name} » (rang ${at}) demande ${w} (rang ${by})`);
  }
  for (const q of quarterDefs) {
    const here = [...q.def.grows.kinds.filter((k: any) => !k.way).map((k: any) => meca(q.type, k.id, k.gives?.work?.build)), ...refs.filter((r) => r.type === q.type && r.state === "dessin à remettre" && (r.used.includes(q.age) || r.q === q.id)).map(mecaOf)].filter(Boolean) as Bloc[];
    const lack = ["cour", "deco"].filter((c) => !here.some((b) => b.classe === c));
    if (!here.some((b) => b.bonus.length)) lack.push("bonus");
    const seats = q.def.grows.kinds.some((k: any) => k.seats || build(k.gives?.work?.build)?.seats);
    if (!seats) lack.push("repos");
    if (lack.length) console.log(`mécanique : ${q.id} n'a pas de`, lack.join(", "));
  }
  for (const { q, k } of kinds) if (["craft", "harvest", "farm"].includes(q.type) && k.gives?.work && !meca(q.type, k.id, k.gives.work.build) && !FAMILLE.has(`${q.type}/${k.gives.work.build}`) && !["slab", "hearth", "steamengine", "beltarm"].includes(k.gives.work.build)) console.log("mécanique : métier sans branche", q.id, k.id);
  for (const id of Object.keys(BLOCS)) { const [t, k] = id.split("/"); if (id !== "store/flower" && !refs.some((r) => r.type === t && r.kind === k)) console.log("mécanique : bloc inconnu", id); }
}
const dayOf = (mods: { work: number; walk: number; rest: number }) => { const walk = 4 / (1 + mods.walk / 100), work = 16 - 1 - mods.rest - walk; return { walk, work, out: work * (1 + mods.work / 100) }; };
const day = [["Bien logé : maison et décor de son âge, repos, un bonus de travail et un de marche", { work: 10, walk: 15, rest: 1 }, 0], ["Sans bonus ni malus", { work: 0, walk: 0, rest: 1 }, 0], ["Mal logé : un âge de retard, ni décor ni repos chez lui", { work: -20, walk: -15, rest: 1.5 }, 15]] as [string, any, number][];
const base = dayOf(day[1][1]).out, h1 = (x: number) => `${r1(x)} h`;
const chips = (l: any[]) => `<div class="chips">${l.map((r) => `<span style="--c:${col(r.age)}" title="${esc(mecaGains(r.type, mecaOf(r) ?? { bonus: [], demande: [] }, r.seat?.n).map((g) => `${g.big} ${g.text}`).join(", "))}">${r.img ? `<img loading="lazy" src="../../../agent-tools/${r.img}" alt="">` : ""}${esc(plain(r))}</span>`).join("")}</div>`;
const treeOf = (type: string) => {
  const rows = refs.filter((r) => r.type === type && wantsOf(type, r.kind, r.work).length && !mecaOf(r)?.classe);
  const cellOf = (r: any) => r ? `<span class="th">${r.img ? `<img class="ic" loading="lazy" src="../../../agent-tools/${r.img}" alt="">` : ""}${esc(plain(r))} ${badge(r.age)}</span>` : "";
  return rows.map((r): [number, ...unknown[]] => [r.age, wantsOf(type, r.kind, r.work).map((w) => refFor(type, w)).filter(Boolean).map(cellOf).join(" ou "), "→", `<b>${cellOf(r)}</b>`, branchOf(r)?.nom ?? groupOf(type, r.kind) ?? "—"]);
};
const nearTable = (type: string) => { const ids = Object.keys(BRANCHES[type]), near = (a: string, b: string) => a === b || VOISINES[type].some(([x, y]) => x === a && y === b || x === b && y === a); return table(["", ...ids.map((i) => esc(BRANCHES[type][i][0]))], ids.map((a): [number, ...unknown[]] => [0, `<b>${esc(BRANCHES[type][a][0])}</b>`, ...ids.map((b) => a === b ? "" : near(a, b) ? `<b class="yes">oui</b>` : `<span class="mut">non</span>`)])); };
const changed = refs.filter((r) => mecaOf(r)?.avant);
const byClass = (type: string) => table(["Âge", "Cours (font la place)", "Bonus", "Clés (ouvrent d’autres blocs)", "Décor", "Repos"], AGES.filter((a) => refs.some((r) => r.type === type && r.age === a && mecaOf(r))).map((a): [number, ...unknown[]] => [a, badge(a), ...["cour", "bonus", "cle", "deco", "repos"].map((c) => { const l = refs.filter((r) => r.type === type && r.age === a && (mecaOf(r)?.classe === c || c === "bonus" && !!mecaOf(r)?.bonus.length && mecaOf(r)?.classe !== c)); return l.length ? c === "bonus" || c === "cle" ? l.map((r) => `<div class="bl">${r.img ? `<img loading="lazy" src="../../../agent-tools/${r.img}" alt="">` : ""}<span><b>${esc(plain(r))}</b><br>${c === "cle" ? `ouvre ${esc(opensText(mecaOf(r)!.ouvre!))}` : mecaOf(r)!.bonus.map((b) => `${bonusText(type, b)} : ${esc(scopeText(type, b))}`).join("<br>")}</span></div>`).join("") : chips(l) : `<span class="mut">—</span>`; })]));
const storeRows = refs.filter((r) => r.type === "store" && r.role === "Stockage" && !mecaOf(r)?.classe).map((r): [number, ...unknown[]] => { const a = storeAgeOf(r), l = holdsOf(r); return [r.age, `<b>${esc(plain(r))}</b>`, pic(r.img, r.name), badge(a ?? r.age), `<b>${esc(groupOf("store", r.kind, a) ?? "")}</b>`, l ? things(l) : "tous les objets de l’âge 1", kinds.find((x) => x.q.id === r.q && x.k.id === r.kind)?.k.gives?.capacity ?? "—"]; });
page("quartiers.html", "Comment marche une ville", "q", `<h1>Comment marche une ville</h1><p class="lead">Un quartier a peu de place. On ne peut pas tout y mettre : on le spécialise, puis on en bâtit un autre.</p>
<div class="cards"><div class="card"><b>Ateliers, récolte, ferme</b><p>Leurs bonus valent pour <b>le quartier</b>, et souvent pour une seule branche de métiers.</p></div><div class="card"><b>Maisons</b><p>Leurs bonus suivent <b>les habitants</b>, où qu’ils travaillent : marche, travail, repas.</p></div><div class="card"><b>Centre du savoir</b><p>Ses bonus valent pour <b>toute la ville</b>. Lui seul range les fioles.</p></div><div class="card"><b>Stockage</b><p>Une réserve range les objets de <b>son âge</b> et d’<b>un seul groupe</b>.</p></div></div>
<h2 id="regles">Les règles d’un quartier</h2><p>Elles n’arrivent pas toutes d’un coup : <b>une règle nouvelle par âge</b>. ${MECANIQUES.map((x) => `${badge(x.age)} ${esc(x.nom)}`).join(" ")} <a href="boucle.html">Le détail</a>.</p><ol class="big"><li><b>La taille</b> limite les blocs : tout compte pour un.</li><li><b>Les cours font la place.</b> Chacune permet 2 blocs utiles de plus (métier, logement ou réserve), une grande place 4. Une seule grande place par quartier.</li><li><b>Les branches spécialisent.</b> Au plus 2 branches voisines par quartier d’ateliers. À partir de l’âge 5, il faut un porche pour ouvrir la 2e. Un camp de récolte n’a qu’une culture : la forêt, ou les autres plantes ; la chasse peut s’y ajouter.</li><li><b>Les métiers différents sont comptés</b> : 3, puis 5, puis 7. Le même métier peut être posé plusieurs fois.</li><li><b>Des blocs en ouvrent d’autres</b>, dans le même quartier : le bûcheron ouvre la pépinière, le porche ouvre l’immeuble d’angle.</li><li><b>Les bonus ne se répètent pas</b> : deux blocs identiques comptent pour un. Des blocs différents s’ajoutent, jusqu’à +${PLAFOND.bonus} % (−${-PLAFOND.repas} % pour les repas). <b>À la récolte, aux mines et à la ferme</b>, la limite est de +${PLAFOND_TERRE} %, avec un bloc bonus tous les ${PAR_BONUS_TERRE} blocs au lieu de ${PAR_BONUS} : ce sont les vieux quartiers qu’on améliore à chaque âge (<a href="#produire">voir</a>).</li><li><b>Le décor et le repos se partagent la place restante</b> : 1 décor de l’âge du quartier pour ${PAR_DECO} blocs utiles, 1 place de repos pour ${PAR_REPOS} personnes. La Cour et la Décoration des âges 1 à 3 ont l’âge du quartier où on les pose.</li></ol><p><b>Branche principale</b> : celle qui a le plus d’ateliers dans le quartier. Spécialiser un quartier la rend donc plus forte.</p>
<h2 id="habitants">Les habitants</h2><p>Chacun dort, mange, marche, travaille et se repose. Là où il habite, il gagne les bonus de son quartier ; ce qui manque le ralentit, sans jamais dépasser −${-PLAFOND.malus} %.</p>${table(["Ce qui manque", "Travail", "Marche", "Nourriture mangée", "Comment on compte"], MALUS.map(([q, a, b, c, n]): [number, ...unknown[]] => [0, `<b>${q}</b>`, ...[a, b, c].map((x) => x ? `${x > 0 ? "+" : "−"}${Math.abs(x)} %` : "—"), n]))}
<h3>Sa journée</h3>${table(["Habitant", "Marche", "Repos", "Travail", "Produit", "Mange"], day.map(([n, m, f]): [number, ...unknown[]] => { const d = dayOf(m); return [0, n, h1(d.walk), h1(m.rest), h1(d.work), `<b>${Math.round(d.out / base * 100)} %</b>`, `${100 + f} %`]; }))}<p class="mut">Calcul sur 24 h : 8 h de sommeil, 1 h de repas, 4 h de marche sans bonus. Une estimation, à régler en jouant.</p>
<h2 id="ville">Combien de quartiers, âge par âge</h2><p>Toutes les villes ensemble. Chaque case : <b>nombre</b> × taille en blocs. Un quartier reste, et ne grandit que si on en a besoin (maisons, camps et centres du savoir : la plus grande taille de l’âge).</p>${table(["", "Quartier", ...AGES.map((a) => badge(a))], planRows)}<ul><li><b>Récolte :</b> un camp ne porte que ${TERRAIN.join(", puis ")} plantes selon son niveau. C’est le terrain qui décide du nombre de camps. La forêt et les autres plantes ne se mélangent pas ; la chasse se pose avec l’une ou l’autre.</li><li><b>Mines :</b> un camp de mineurs par gisement, ${MINEURS_PAR_SITE} mineurs au plus. À l’âge 1, c’est un simple ramassage de pierres.</li><li><b>Maisons :</b> ${planBeds.join(", ")} lits, d’âge en âge.</li><li><b>Stockage :</b> compté par sorte d’objet, pas par quantité.</li><li><b>Hors quartier :</b> seulement la pierre plate et la première réserve, au tout début.</li></ul><p class="mut">C’est une estimation : personne n’a encore joué ces règles.</p>
<h2 id="branches">Quelles branches vont ensemble</h2><h3>Ateliers</h3>${nearTable("craft")}<h3>Récolte</h3>${nearTable("harvest")}<p>À la ferme, cultures, élevage et cuisine vont tous ensemble, deux par deux.</p>
<h2 id="arbre">Ce que chaque bloc demande dans son quartier</h2>${["craft", "store", "harvest", "mineral", "farm", "home", "research"].map((t) => `<h3>${QTYPE[t]}</h3>${table(["Il faut d’abord", "", "Pour poser", "Branche"], treeOf(t))}`).join("")}
<h2 id="blocs">Les blocs qui améliorent un quartier</h2>${["craft", "harvest", "mineral", "farm", "store", "home", "research"].map((t) => `<h3>${QTYPE[t]}</h3>${byClass(t)}`).join("")}
<h2 id="produire">Récolte, mines et ferme : produire plus à chaque âge</h2><p>Le meilleur résultat pour un quartier, avec les places de bonus qu’il a à cet âge.</p>${table(["", ...AGES.map((a) => badge(a))], LIEUX.map(([t, b]): [number, ...unknown[]] => [0, lieuName(t, b), ...AGES.map((a) => { const g = bestGain(t, a, b), l = boosters(t, a).filter((r) => r.age === a && mecaOf(r)!.bonus.some((x) => !x.pour || x.pour.includes(b))); return placesFor(t, a) ? `<b>${timesOf(g)}</b><br><small>${l.map((r) => "+ " + esc(plain(r))).join("<br>")}</small>` : `<span class="mut">—</span>`; })]))}
<h2 id="reserves">Qui range quoi</h2><p>Aucune réserve ne prend tout. Jusqu’à l’âge 3, un quartier de stockage range 2 groupes d’objets. À partir de l’âge 4, il n’en range qu’un : on bâtit donc un entrepôt pour les vivres, un pour les métaux… La Halle de tri ouvre un 2e groupe. </p>${table(["Réserve", "Image", "Objets de", "Groupe", "Range", "Places"], storeRows)}
<h2 id="change">Les blocs qui changent de rôle : ${changed.length}</h2>${table(["Réf.", "Image", "Bloc", "Avant", "Maintenant", "Quartier"], changed.map((r): [number, ...unknown[]] => [r.age, `<code>${r.ref}</code>`, pic(r.img, r.name), `<b>${esc(plain(r))}</b>`, esc(mecaOf(r)!.avant!), mecaFx(r), r.came ? `${QTYPE[r.came]} → <b>${QTYPE[r.type]}</b>` : QTYPE[r.type]]))}
<h2 id="coder">À coder dans le jeu</h2><ul><li>Le compte des blocs utiles par les cours, à la place des paliers actuels.</li><li>Les branches, les métiers différents et ce qu’un bloc demande dans son quartier.</li><li>Les bonus de production, de places et de porteurs, et les bonus des maisons et de la ville. Le moteur ne connaît que la vitesse des ateliers voisins.</li><li>Les malus de logement, de décor et de repos. Aujourd’hui un manque ne punit pas : il coupe un bonus.</li><li>La liste d’objets par réserve.</li><li>Le bâtiment qui ouvre l’âge suivant, bâti par étapes à l’intérieur d’un quartier. Aujourd’hui le moteur ne change d’âge que pour un bâtiment posé seul.</li><li>Les morceaux de la fusée, posés comme des blocs, à la place du chargement du pas de tir.</li><li>Un camp de mineurs qui se fonde seulement sur un gisement, et les blocs qui demandent le bord de l’eau.</li><li>Les dessins qui changent de quartier, à ajouter à la forme du nouveau quartier.</li></ul>`,
  [["regles", "Règles"], ["habitants", "Habitants"], ["ville", "Ta ville"], ["branches", "Branches"], ["arbre", "Déblocages"], ["blocs", "Bonus"], ["produire", "Produire plus"], ["reserves", "Réserves"], ["change", "Changements"], ["coder", "À coder"]]);
Deno.writeTextFileSync(`${DIR}regles/quartiers.json`, JSON.stringify({ description: "Mécanique proposée des quartiers. Écrit par agent-tools/archive/seven-ages/generer.ts depuis agent-tools/archive/seven-ages/mecaniques.ts ; le moteur du jeu ne le lit pas encore.", decor: { un_pour_blocs: PAR_DECO }, repos: { une_place_pour: PAR_REPOS }, plafond: { ...PLAFOND, recolte_mines_ferme: PLAFOND_TERRE }, malus: MALUS.map(([quoi, travail, marche, repas, compte]) => ({ quoi, travail, marche, repas, compte })), niveaux: Object.fromEntries(quarterDefs.map((q) => [q.id, sizesOf(q).map((n, i) => ({ ...place(n, q.type), ...(q.id === "grow_craft1" ? {} : limOf(q) ? { branches: limOf(q).branches[i], types: limOf(q).types[i] } : {}) }))])), branches: Object.fromEntries(Object.entries(BRANCHES).map(([t, l]) => [t, Object.fromEntries(Object.entries(l).map(([i, [nom, metiers]]) => [i, { nom, metiers }]))])), voisines: VOISINES, demande: { metiers: DEMANDE, blocs: DEMANDE_BLOC }, reserves: Object.fromEntries(Object.entries(RESERVES).map(([k, [groupe, l]]) => [k, { groupe, objets: l.split(" ") }])), blocs: BLOCS }, null, 1) + "\n");
Deno.writeTextFileSync(`${DIR}regles/stockage.json`, JSON.stringify(STOCK, null, 1) + "\n");

// ------------------------------------------------ a whole game, played minute by minute (simuler.ts)
function agePlans(): AgeInput[] {
  const did = new Map<string, number>(), upto = (key: string, n: number) => { const was = did.get(key) ?? 0; did.set(key, Math.max(was, n)); return Math.max(0, n - was); };
  return AGES.map((age, k) => {
    const tasks: Task[] = [], known = new Set(rules.unlocks.filter((u: any) => u.start || u.auto).map((u: any) => u.id));
    const need = (l: (string | undefined)[]) => l.filter((u): u is string => !!u && !known.has(u) && unlockOf.has(u));
    const put = (n: number, t: Omit<Task, "id">) => { for (let i = 0; i < n; i++) tasks.push({ ...t, id: `${age}/${t.group}/${i}` }); };
    const newest = (type: string, test: (k: any) => boolean) => kinds.filter((x) => x.q.type === type && x.a <= age && test(x.k)).sort((a, b) => b.a - a.a || b.q.age - a.q.age)[0];
    const found = (type: string, list: { q: any; level: number }[]) => {
      for (const q of new Set(list.map((x) => x.q))) {
        const mine = list.filter((x) => x.q === q);
        put(upto(`q/${q.id}`, mine.length), { name: q.def.name, group: `q/${q.id}`, type: "found", cost: q.def.cost ?? [], seconds: 8, after: need(lockOf(q.id).slice(0, 1)), opens: `is/${q.id}` });
        for (let i = 1; i < sizesOf(q).length; i++) { const g = grow.find((x) => x.q === q && x.level === i + 1); if (g) put(upto(`s/${q.id}/${i}`, mine.filter((x) => x.level >= i).length), { name: `${q.def.name}, niveau ${i + 1}`, group: `s/${q.id}/${i}`, type: "size", cost: g.cost ?? [], seconds: 8, after: [`is/${q.id}`] }); }
      }
    };
    const block = (type: string, x: any, n: number, more: Partial<Task> = {}) => { if (x) put(upto(`k/${type}/${x.k.id}`, n), { name: x.k.name, group: `k/${type}/${x.k.id}`, type: "block", cost: x.k.cost ?? [], seconds: 10, after: need([x.k.unlock, x.k.gives?.work && !lockOf(x.k.gives.work.build).some((u) => known.has(u)) ? lockOf(x.k.gives.work.build)[0] : undefined, ...x.q.age > 1 || x.q.type !== "home" ? lockOf(x.q.id).slice(0, 1) : []]), ...more }); };
    const around = (type: string, blocks: number, used: number) => {
      const courts = Math.ceil(Math.max(0, used - Math.ceil(blocks * 0.2)) / 2), of = (c: string) => kinds.filter((x) => x.q.type === type && x.a <= age && meca(type, x.k.id)?.classe === c).sort((a, b) => b.a - a.a);
      const c = of("cour").find((x) => !/core|hearth|well|plot|square|plaza|lagoon|loop|turntable|works|circle|garden$|garth|court|orrery|depot/.test(x.k.id)) ?? of("cour")[0];
      block(type, c, courts, { around: true }), block(type, of("deco")[0], age < 3 ? 1 : Math.ceil(used / PAR_DECO), { around: true }), block(type, of("repos")[0], age < 3 ? 1 : Math.ceil(used / PAR_REPOS), { around: true });
      for (const x of [...of("bonus"), ...of("cle")]) if (x.a === age) block(type, x, 1);
    };
    for (const type of ["craft", "farm", "store", "home"] as const) {
      const l = plans[type][k];
      found(type, l);
      let used = 0;
      if (type === "home") for (const x of l) {
        const n = place(sizesOf(x.q)[x.level]).utiles, own = kinds.filter((y) => y.q === x.q && y.k.gives?.beds && y.a === x.q.age && !meca("home", y.k.id)?.classe), had = did.get(`h/${x.q.id}`) ?? 0;
        used += n, x.put.set("n", n);
        if (x === l.filter((y) => y.q === x.q)[0]) { const all = l.filter((y) => y.q === x.q).length * n, more = Math.max(0, all - had); did.set(`h/${x.q.id}`, all); own.forEach((y, i) => { const m = Math.floor(more / own.length) + (i < more % own.length ? 1 : 0), had = did.get(`k/home/${y.k.id}`) ?? 0; block("home", y, had + m, { type: "home", beds: y.k.gives.beds }); }); }
      } else {
        const sum = new Map<string, number>();
        for (const x of l) for (const [t, n] of x.put) sum.set(t, (sum.get(t) ?? 0) + n), used += n;
        for (const [t, n] of sum) block(type, newest(type, (y) => type === "store" ? y.id === t : y.gives?.work?.build === t || t === "hearth" && y.id === "kitchen"), n, type === "store" ? {} : { build: t === "hearth" ? "kitchen" : t, slots: P.places });
      }
      around(type, l.reduce((a, x) => a + sizesOf(x.q)[x.level], 0), used);
    }
    // the camps, the mines, the knowledge, and the workshops that stand alone
    const campDef = quarterDefs.find((q) => q.id === "grow_harvest1");
    found("harvest", Array.from({ length: campPlan.reduce((a, l) => a + l[k], 0) }, () => ({ q: campDef, level: topLevel(campDef, age) })));
    if (age > 1) found("mineral", Array.from({ length: sitesAt(age).reduce((a, [, n]) => a + n, 0) }, () => ({ q: quarterDefs.find((q) => q.id === "grow_mine2")!, level: 0 })));
    let picks = 0;
    const done = new Set<string>();
    const sure = (id: string, count: number) => {
      const n = { id, count };
      const x = newest("harvest", (y) => y.gives?.work?.build === n.id);
      if (x) { block("harvest", x, n.count, { build: n.id, slots: P.places }), picks += n.count, done.add(n.id); return; }
      if (["hand", "slab", "hearth"].includes(n.id) || plans.craft[k].some((q) => q.put.has(n.id)) || plans.farm[k].some((q) => q.put.has(n.id)) || n.id === "kitchen") return;
      const inside = newest("research", (y) => y.gives?.work?.build === n.id) ?? newest("craft", (y) => y.gives?.work?.build === n.id) ?? newest("farm", (y) => y.gives?.work?.build === n.id) ?? newest("mineral", (y) => y.gives?.work?.build === n.id), b = build(n.id);
      if (inside) block(inside.q.type, inside, n.count, { build: n.id, slots: P.places });
      else if (b) put(upto(`b/${n.id}`, n.count), { name: b.name, group: `b/${n.id}`, type: "block", cost: b.cost ?? [], seconds: 10, after: need(lockOf(n.id).slice(0, 1)), build: n.id, slots: P.places });
    }
    for (const n of graphs[k].nodes) sure(n.id, n.count);
    // one workshop at least for all that a price of the age asks for
    const saw = new Set<string>(), want = (i: string): void => { const x = runs[k].V.items[i]; if (!x || saw.has(i)) return; saw.add(i); if (!tasks.some((t) => t.build === x.b) && !did.get(`w/${x.b}`)) sure(x.b, 1); did.set(`w/${x.b}`, 1), Object.keys(x.in).forEach(want); };
    for (const l of [...tasks.map((t) => t.cost), ...ordered[k].map((c) => c.cost), ...monuments(age).map((m: any) => m.cost)]) for (const c of l) want(c.id);
    if (age > 1) for (const x of kinds.filter((x) => x.q === campDef && (x.k.gives?.grove || x.k.id === "nursery") && x.a <= age)) block("harvest", x, Math.ceil(picks / 6));
    around("harvest", picks * 2, picks);
    const lab = quarterDefs.filter((q) => q.type === "research" && q.age <= age).sort((a, b) => a.age - b.age);
    found("research", lab.map((q) => ({ q, level: topLevel(q, age) })));
    for (const x of kinds.filter((x) => x.q.type === "research" && x.a === age && x.q === lab.at(-1) && !x.k.gives?.work?.build?.match(/totem|^hall$|belfry|observatory|lighthouse|antenna|launchpad|chiplab|ochre|engraver|scriptorium|cartographer|drawingoffice|telegraph|tapeworks/) && !ACC.fusee.includes(x.k.id))) block("research", x, x.k.gives?.work ? 2 : 1);
    return { age, V: runs[k].V, pop: runs[k].r.pop, tasks, researches: ordered[k].map((c) => ({ id: c.id, name: c.name, needs: c.needs, cost: c.cost, last: c.what === "Monument", free: spare.has(c.id) })),
      monuments: monuments(age).map((m: any) => ({ id: `mon/${m.id}`, name: m.name, group: `mon/${m.id}`, type: "found", cost: m.cost, stages: m.stages, seconds: 60, after: need(lockOf(m.id).slice(0, 1)) })) };
  });
}
const LENT = 0.3, SIM: Options = { gesture: { search: 8, found: 40, block: 12, home: 12, size: 10 }, attention: 0.8, random: 0, seed: 7, arrival: Array(7).fill(rules.settings.arrivalEvery), share: [1, .6, .6, .6, .6, .6, .6], batch: Array(7).fill(1), auto: 9, monument: 1, ration: false, crowd: [0, 0], wave: Array(7).fill(0), hands: [6, 1], eff: LENT };
const eats = (age: number) => { const o: Record<string, number> = {}; if (age >= 2) for (const [c, part] of Object.entries(M.classMix(age)) as [string, number][]) for (const [i, q] of Object.entries(M.NEEDS[c]) as [string, number][]) o[i] = (o[i] ?? 0) + q * part; return o; };
const play = (o: Partial<Options>) => simulate(agePlans(), P, M.workRate, eats, VIAL_AGE, { ...SIM, ...o });
const NEUF: Partial<Options> = { monument: MONUMENT, wave: VAGUES, batch: LOT, auto: PLANS, ration: true, crowd: FOULE };
const before = play({}), after = play(NEUF), players: [string, string, ReturnType<typeof play>][] = [["Normal", "suit l’ordre, joue 80 % du temps", after], ["Habitants efficaces", "marchent moitié moins", play({ ...NEUF, eff: LENT * 2 })], ["Tranquille", "joue la moitié du temps", play({ ...NEUF, attention: 0.5 })], ["Désordonné", "choisit au hasard", play({ ...NEUF, random: 1 })]];
for (const [n, , r] of [["avant", "", before] as [string, string, typeof before], ...players]) if (r.length < 7 || r.at(-1)!.stuck) console.log("partie bloquée :", n, "âge", r.at(-1)!.age, r.at(-1)!.stuck);
const pc = (x: number) => `${Math.round(x * 100)} %`, mn = (x: number) => `${Math.round(x)} min`, both = (a: string, b: string) => `${a} → <b>${b}</b>`;
const ROBOT = JSON.parse(Deno.readTextFileSync(`${HERE}robot.json`));
page("boucle.html", "La boucle de jeu", "b", `<h1>La boucle de jeu</h1><p class="lead">Une partie entière simulée, minute par minute. Est-ce que ça avance, est-ce que ça se répète, est-ce qu’on attend ?</p>
<div class="card"><b>Verdict</b><p>${esc(T.boucle.verdict)}</p></div>
<h2 id="age">Une règle nouvelle par âge</h2>${table(["Âge", "Ce qu’on apprend", "Ce qu’on fait", "La règle", "Pourquoi à ce moment"], MECANIQUES.map((x) => [x.age, badge(x.age), `<b>${esc(x.nom)}</b>${x.plus_tard ? `<br><i class="f">à dessiner ensemble</i>` : ""}`, esc(x.geste), esc(x.regle), esc(x.pourquoi)]))}
<h2 id="mesures">Avant et après</h2><p>« Avant » : le monument s’ouvre à la fin de l’âge et chaque bloc se pose un par un. « Après » : les règles de rythme ci-dessous.</p>${table(["Âge", "Durée", "Temps loin de toute nouveauté", "Plus long vide", "Gestes du joueur", "Gestes répétés", "Habitants (visés)"], before.map((a, i): [number, ...unknown[]] => { const b = after[i]; return [a.age, badge(a.age), both(mn(a.minutes), b ? mn(b.minutes) : "?"), both(pc(a.flat), b ? pc(b.flat) : "?"), both(mn(a.gap), b ? mn(b.gap) : "?"), both(String(a.gestures), b ? String(b.gestures) : "?"), both(pc(a.same / a.gestures), b ? pc(b.same / b.gestures) : "?"), `${both(String(a.pop), b ? String(b.pop) : "?")} (${runs[i].r.pop})`]; }))}<p class="mut">Loin de toute nouveauté : plus de 5 minutes après la dernière recherche, le dernier bloc jamais posé, le dernier objet jamais fabriqué ou la dernière étape du monument. Geste répété : un bloc déjà posé au moins 4 fois.</p>
<h2 id="regles">Les règles de rythme</h2><ol class="big"><li><b>Le monument s’ouvre tôt</b>, après ${pc(MONUMENT)} des recherches, et se bâtit étape par étape. Ses étapes existent déjà dans le jeu.</li><li><b>Chaque étape demande du monde</b> : de ${pc(FOULE[0])} à ${pc(FOULE[1])} des nouveaux habitants de l’âge. On ne peut pas finir l’âge sans bâtir la ville.</li><li><b>Chaque étape récompense</b> : des familles arrivent (${VAGUES.join(", ")} habitants selon l’âge) et une partie des recherches libres s’ouvre. Aujourd’hui un seul habitant arrive toutes les ${rules.settings.arrivalEvery} secondes : la ville de 500 est hors d’atteinte.</li><li><b>Une recherche gardée pour une étape ne sert jamais au monument</b>, sinon la partie se bloque.</li><li><b>On pose par lots</b> : ${LOT[1]} blocs d’un geste à l’âge 2, ${LOT[2]} ensuite. <b>À l’âge ${PLANS}, un plan de quartier se remplit seul</b>.</li><li><b>Un plan passe en dernier</b> : il ne prend ni ce que le joueur a commandé, ni ce que le monument attend.</li></ol>
<h2 id="joueurs">Quatre façons de jouer</h2>${table(["Joueur", "Comment", ...AGES.map((a) => badge(a)), "Total"], players.map(([n, how, r]) => [0, `<b>${n}</b>`, how, ...AGES.map((a) => { const x = r[a - 1]; return x ? `${mn(x.minutes)}<br><small>${pc(x.flat)} sans nouveauté</small>` : "—"; }), `<b>${r1(r.reduce((a, x) => a + x.minutes, 0) / 60)} h</b>`]))}
<h2 id="robot">Avec le vrai moteur</h2><p>${esc(ROBOT.texte)}</p>${table(["Âge", "Résultat", "Durée", "Habitants à la fin", "Travail / marche", "Ce qui freine le plus"], ROBOT.ages.map((x: any) => [x.age, badge(x.age), esc(x.resultat), esc(x.duree), x.habitants, esc(x.equipe), esc(x.frein)]))}
<h2 id="reste">Ce qui reste faible</h2><ul>${T.boucle.reste.map((x: string) => `<li>${esc(x)}</li>`).join("")}</ul>
<h2 id="limites">Ce que la simulation ne voit pas</h2><ul>${T.boucle.limites.map((x: string) => `<li>${esc(x)}</li>`).join("")}</ul>`,
  [["age", "Une règle par âge"], ["mesures", "Avant et après"], ["regles", "Rythme"], ["joueurs", "Joueurs"], ["robot", "Vrai moteur"], ["reste", "Ce qui reste"]]);
Deno.writeTextFileSync(`${DIR}regles/choix_monuments.json`, JSON.stringify({ description: "Un bonus à choisir parmi deux à la fin de chaque monument, gardé toute la partie. Écrit par agent-tools/archive/seven-ages/generer.ts depuis agent-tools/archive/seven-ages/mecaniques.ts ; le moteur du jeu ne le lit pas encore.", choix: CHOIX }, null, 1) + "\n");
Deno.writeTextFileSync(`${DIR}regles/rythme.json`, JSON.stringify({ description: "Rythme proposé. Écrit par agent-tools/archive/seven-ages/generer.ts depuis agent-tools/archive/seven-ages/mecaniques.ts ; le moteur du jeu ne le lit pas encore.", mecaniques: MECANIQUES, monument: { ouvert_apres: MONUMENT, habitants_demandes: FOULE, familles_par_etape: VAGUES }, lots: LOT, plans_age: PLANS, repousse_arbres: REPOUSSE, recherches_apres_etape: Object.fromEntries([...waits].filter(([, n]) => n)) }, null, 1) + "\n");
for (const [n, r] of [["avant", before], ["après", after]] as [string, typeof before][]) console.log("boucle", n, r.map((x) => `${x.age}: ${mn(x.minutes)}, vide ${pc(x.flat)}, répété ${pc(x.same / x.gestures)}, ${x.gestures} gestes, ${x.pop} hab.`).join(" | "));

// ------------------------------------------------ the view of all ages, and the references
const cell = (type: string, age: number) => {
  const here = quarterDefs.find((q) => q.type === type && q.age === age), n = type !== "town" && !quarterDefs.some((q) => q.type === type && q.age <= age) ? 0 : refs.filter((r) => r.type === type && r.age === age).length, up = grow.filter((g) => g.age === age && g.q.type === type), faster = TERRE.includes(type) ? boosters(type, age).filter((r) => r.age === age).length : 0;
  const l = [here ? `<b>${esc(here.def.name)}</b>` : "", n ? here ? `${n} bâtiments` : `<b>+${n}</b> bâtiment${n > 1 ? "s" : ""}` : "", faster ? `<small>⚡ ${faster} pour produire plus</small>` : "", ...up.map((g) => `<small>📐 ${esc(g.q.def.name)} : ${g.from} → ${g.to}</small>`)].filter(Boolean);
  return l.length ? `<div style="border-left:5px solid ${col(age)};padding-left:6px">${l.join("<br>")}</div>` : `<span class="mut">—</span>`;
};
page("index.html", "Refonte des sept âges", 0, `<h1>Refonte des sept âges</h1><p class="lead">D’une capsule écrasée à une fusée. Une page par âge, et les fichiers de règles déjà modifiés.</p>
<h2>L’ordre, le même à chaque âge</h2><ol class="big"><li><b>Le centre du savoir</b>, payé avec le savoir de l’âge d’avant.</li><li><b>Les ateliers et les récoltes</b> qui mènent à la nouvelle fiole, <b>et le stockage</b>.</li><li><b>La fiole de l’âge</b>, fabriquée au centre du savoir.</li><li><b>Les maisons, les améliorations</b>, payées avec cette fiole. Les quartiers des deux âges d’avant montent aussi de niveau, comme aujourd’hui : on améliore leur bâtiment central avec des matériaux.</li><li><b>Le grand bâtiment du savoir</b> : il se monte par étapes pendant l’âge et ouvre le suivant.</li></ol>
<h2 id="ages">Ce qui fait passer d’un âge à l’autre</h2><p>Un seul bâtiment par âge, toujours dans le quartier du savoir.</p>${table(["Âge", "", "À bâtir", "Dans le quartier", "Recherche", "Étapes", "Ouvre"], AGES.map((a): [number, ...unknown[]] => { const { m, q, u, img } = doorOf(a); return [a, badge(a), pic(img, m.name), `<b>${esc(m.name)}</b>${a === 7 ? " et la fusée" : ""}`, esc(q.def.name), `${esc(u?.name ?? "")}<br>${stacks(u?.cost)}`, m.stages.map((x: any) => esc(x.name)).join(", "), a < 7 ? badge(a + 1) : "le décollage"]; }))}
<h2 id="choix">Un choix par monument</h2><p>Quand un monument est fini, on choisit un bonus parmi deux. Il dure toute la partie : deux parties ne se ressemblent pas. Les valeurs sont à régler en jouant.</p>${table(["Âge", "Monument", "Premier choix", "Second choix"], CHOIX.map((c): [number, ...unknown[]] => [c.age, badge(c.age), `<b>${esc(build(c.build)?.name ?? c.build)}</b>`, ...c.options.map((o) => `<b>${esc(o.nom)}</b><br>${esc(o.effet)}`)]))}
<h2>Les savoirs</h2>${table(["Savoir", "Fiole", "Se fabrique avec", "Où", "Par minute"], AGES.flatMap((a) => VIALS[a].map((v): [number, ...unknown[]] => { const it = runs[a - 1].V.items[v], b = refs.find((r) => r.work === it.b); return [a, `savoir ${a}`, `${ic(v)}<b>${esc(nm(v))}</b>`, Object.entries(it.in).map(([j, q]) => `<span class="th">${ic(j)}${q} ${esc(nm(j))}</span>`).join(" + "), `${pic(b?.img ?? imgBuild(it.b), b?.name)}${esc(b?.name ?? build(it.b)?.name)}${b ? `<br><small>${QN[b.type][0]}</small>` : ""}`, r1(runs[a - 1].r.made[v])]; })))}
<h2>Les quartiers d’âge en âge</h2><p>En gras avec un nom : un quartier nouveau. « <b>+2</b> bâtiments » : deux bâtiments nouveaux à ajouter dans un quartier qu’on a déjà. ⚡ : ceux qui font produire plus ou plus vite. 📐 : le quartier peut grandir.</p>${table(["Quartier", ...AGES.map((a) => badge(a))], ROWS.map((r) => [0, `<b>${QN[r][0]}</b>`, ...AGES.map((a) => cell(r, a))]))}
<h2 id="stockage">Qui range quoi</h2><p>Au centre du savoir, chaque réserve ne prend que ses fioles. Dans les quartiers de stockage, chaque bloc range les objets de son âge et d’un seul groupe.</p>${table(["Bloc", "Quartier", "Places", "Accepte"], refs.filter((r) => r.q && r.role === "Stockage").sort((a, b) => ROWS.indexOf(a.type) - ROWS.indexOf(b.type) || a.age - b.age).map((r) => { const g = kinds.find((x) => x.q.type === r.type && x.k.id === r.kind)!.k.gives, l = holdsOf(r); return [r.age, `${pic(r.img, r.name)}<b>${esc(plain(r))}</b><br>${badge(r.age)}`, QN[r.type][0], g.capacity, !l && g.storeAge ? `tous les objets de l’${badge(g.storeAge)}` : l?.[0] === "*" || !l ? "tout objet" : l.map(thing).join(" ")]; }))}
<h2>Les chapitres</h2><div class="cards">${AGES.map((a) => `<a class="card" href="age${a}.html" style="border-top:5px solid ${col(a)}"><b>Âge ${a} : ${esc(T.chapitres[a - 1].titre)}</b><p>${esc(T.chapitres[a - 1].texte)}</p><small>${runs[a - 1].r.pop} habitants, ${runs[a - 1].r.towns.length} ville${runs[a - 1].r.towns.length > 1 ? "s" : ""}, ${monuments(a).map((m: any) => esc(m.name)).join(" et ")}</small></a>`).join("")}</div>
<h2>Les fichiers</h2>${table(["Fichier", "Contenu"], [[0, "<code>regles/age1_…</code> à <code>age8_….json</code>", "Copie des règles du jeu avec la refonte. Le contrôleur du jeu n’y trouve aucune erreur. Même nom, même format que <code>iso-config/game-rules</code>."], [0, "<code>regles/gisements_bois-vallee.json</code>", "Le bloc <code>deposits</code> de la carte de départ, avec plus de pierre et d’argile."], [0, "<code>regles/stockage.json</code>", "Ce que chaque réserve accepte. À retoucher à la main. Le moteur ne sait pas encore le lire."], [0, "<code>regles/references.json</code>", "Le nom court de chaque bâtiment, relié à son identifiant."], [0, "<code>regles/choix_monuments.json</code>", "Les deux bonus proposés par chaque monument. Le moteur ne sait pas encore le lire."], [0, "<code>regles/changements.json</code>", "Tout ce qui change, avant et après."], [0, "<code>agent-tools/archive/seven-ages/modifier.ts</code>, puis <code>agent-tools/archive/seven-ages/generer.ts</code>", "Refont les règles, puis les pages. Retouchez une règle à la main et relancez seulement le second."]])}
<h2>Ce qui reste à coder ou à dessiner</h2>${table(["Âge", "Quoi", "Détail", "Type"], T.manques.map((m: any) => [m.age, m.age, esc(m.quoi), esc(m.detail), esc(m.type)]))}`);
page("references.html", "Références des bâtiments", "r", `<h1>Références des bâtiments</h1><p>Quartier, âge, numéro : <code>ATE2-03</code> est le 3e bloc d’atelier de l’âge 2. ${ROWS.map((r) => `<code>${QN[r][1]}</code> ${QN[r][0].toLowerCase()}`).join(", ")}.</p><p><input id="find" placeholder="Chercher : nom, référence, rôle…" autocomplete="off"></p>${table(["Réf.", "Image", "Nom", "Quartier", "Forme", "Rôle", "Effet", "Sert aux âges", "Identifiant dans les règles"], refs.map((r) => [r.age, `<code>${r.ref}</code>`, pic(r.img, r.name), `<b>${esc(r.name)}</b>`, QN[r.type][0], r.shape, roleHtml(r), `${fxHtml(r)}${r.state === "existe" ? "" : ` <i class="f">${r.state}</i>`}`, r.used.join(", "), `<code>${r.q ? r.q + " / " : ""}${r.kind}</code>`]))}`);
Deno.writeTextFileSync(`${DIR}regles/references.json`, JSON.stringify(refs.map((r) => ({ ref: r.ref, nom: r.name, age: r.age, quartier: QN[r.type][0], role: r.role, effet: r.effect, etat: r.state, regle: r.q ? `${r.q}/${r.kind}` : r.kind, image: r.img ?? null })), null, 1) + "\n");
console.log("références", refs.length, "sans image", refs.filter((r) => !r.img).map((r) => r.ref + " " + r.name).join(", "));
console.log("recherches", cards.length, "flux", runs.map((r) => Math.round(r.r.flux)).join(" "), "prix", bills.map((b) => `${Math.round(b.now * 100)}%→${Math.round(b.then * 100)}%`).join(" "));
console.log("gisements avant", JSON.stringify(BEFORE), "après", JSON.stringify(AFTER));
console.log("flèches des recherches", ALLNEEDS.length, "→", NEEDS.length, "recettes", graphs.map((g) => `${g.all}→${g.edges.length}`).join(" "));
checkStock();
checkQuests();
checkMeca();
