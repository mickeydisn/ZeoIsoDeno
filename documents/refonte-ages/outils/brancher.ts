/**
 * Met la refonte dans les règles du jeu : ../regles (règles d'âge, quartiers, rythme, stockage, choix) -> iso-config/game-rules.
 *   deno run -A --no-check --config deno.json documents/refonte-ages/outils/brancher.ts
 * Rien n'est écrit si le contrôleur du jeu trouve une erreur. Les règles d'avant sont dans ../avant.
 */
import { checkPhases, formatPhase } from "../../../libs/engine/game/phases.ts";
import { BLOCS, BRANCHES, CHOIX, DEMANDE, DEMANDE_BLOC, FOULE, LIMITES, LOT, MALUS, PAR_DECO, PAR_REPOS, place, PLAFOND, PLAFOND_TERRE, PLANS, REPOUSSE, RESERVES, STOCK_SPECIAL, VAGUES, VOISINES } from "./mecaniques.ts";
import { TYPE } from "./regles.ts";

const ROOT = new URL("../../../", import.meta.url).pathname, SRC = new URL("../regles/", import.meta.url).pathname, OUT = `${ROOT}iso-config/game-rules/`;
const read = (f: string) => JSON.parse(Deno.readTextFileSync(f));
const load = (dir: string): Record<string, any> => Object.fromEntries([...Deno.readDirSync(dir)].map((e) => e.name).filter((n) => /^age\d.*\.json$/.test(n)).sort().map((n) => [n.slice(0, -5), read(dir + n)]));
const files = load(SRC), before = load(new URL("../avant/", import.meta.url).pathname), rythme = read(`${SRC}rythme.json`), stockage = read(`${SRC}stockage.json`);
const ageOf = (n: string) => Number(n[3]);

// les noms du jeu
const FAMILY: Record<string, string> = { home: "home", research: "research", craft: "craft", harvest: "harvest", mineral: "mine", farm: "farm", store: "store" };
const BRANCH: Record<string, string> = {
  principale: "main", bois: "wood", textile: "fibre", terre: "earth", metal: "metal", chimie: "chemistry", vivres: "food", machines: "machines", electricite: "electricity",
  foret: "forest", plantes: "plants", chasse: "hunt", pierre: "stone", cultures: "crops", elevage: "herds", cuisine: "kitchen",
  "Matériaux": "materials", Vivres: "food", "Métaux": "metals", "Toiles et outils": "tools", "Pièces": "pieces", Fragile: "fragile", Liquides: "liquids", "Petits objets": "smalls",
};
const ON: Record<string, string> = { vitesse: "speed", production: "yield", porteurs: "carry", capacite: "capacity", nourriture: "food", marche: "walk", travail: "work", recherche: "research", recolte: "harvest", atelier: "workshops" };
const ROLE: Record<string, string> = { cour: "court", bonus: "bonus", cle: "key", deco: "decor", repos: "rest" };
const CHOICE: Record<string, string> = { arrivees: "arrivals", production_terre: "land", repas: "food", vitesse_ateliers: "workshops", travail: "work", marche: "walk", recherche: "research", prix_batir: "price", familles: "families", porteurs: "carry", courant: "power", fioles: "vials" };
const LACKS = ["old_home", "home_decor", "work_decor", "home_rest", "work_rest"];
const HABITANTS = [30, 60, 100, 200, 330, 500, 580];
const NEAR: Record<string, string> = { quarry: "ore", ironmine: "ore", coalmine: "ore", claypit: "ore", coppermine: "ore", oilwell: "ore", fisher: "water", fishing_quay: "water", shipyard: "water", waterwheel: "water", port: "water" };

const quarters = Object.entries(files).flatMap(([file, f]) => (f.builds ?? []).filter((b: any) => b.grows).map((b: any) => ({ file, age: ageOf(file), b, type: TYPE(b.id) }))) as { file: string; age: number; b: any; type: string }[];
const first = (id: string) => quarters.find((q) => q.b.id === id)!; // là où le quartier est défini, avant les ajouts des âges suivants
const defs = quarters.filter((q) => first(q.b.id) === q);
const alone = new Map<string, any>(Object.values(files).flatMap((f: any) => f.builds ?? []).map((b: any) => [b.id, b]));
const oldKind = (id: string) => Object.values(before).flatMap((f: any) => f.builds ?? []).flatMap((b: any) => b.grows?.kinds ?? []).find((k: any) => k.id === id);

// ---- la récolte de pierre se cherche à l'âge 2 : son bloc s'écrit avec elle (une page d'âge ne parle pas d'une recherche plus tardive)
{
  const [un, deux] = [1, 2].map((a) => quarters.find((q) => q.b.id === "grow_harvest1" && q.age === a)!.b.grows), k = un.kinds.find((x: any) => x.id === "stone");
  un.kinds = un.kinds.filter((x: any) => x !== k), deux.kinds = [k, ...deux.kinds.filter((x: any) => x.id !== "stone")];
}
// ---- les blocs qui changent de quartier, et les anciens dessins remis avec un nouveau rôle
/** Où chaque dessin va : les quartiers qui en ont l'usage, pas tous ceux de la famille. */
const PLACE: Record<string, string[]> = {
  "harvest/racks": ["grow_harvest1"], "harvest/school1": ["grow_harvest1"], "farm/hives": ["grow_farm2"], "farm/sower": ["grow_farm2"], "farm/posy": ["grow_farm2"],
  "store/pit": ["grow_store2", "grow_stone", "grow_store4"], "store/shed2": ["grow_store2", "grow_stone", "grow_store4"], "store/crane4": ["grow_store4"],
  "store/crane5": ["grow_store5"], "store/silos6": ["grow_store5"], "store/cool6": ["grow_store5"], "store/signal6": ["grow_store5"],
  "craft/school1": ["grow_craft1"], "craft/engraver": ["grow_craft2"], "craft/alchemist": ["grow_craft3"], "craft/draw5": ["grow_craft5", "grow_craft6"], "craft/map5": ["grow_craft5", "grow_craft6"],
};
const put = (type: string, kind: any, age: number) => {
  for (const id of PLACE[`${type}/${kind.id}`]) {
    const d = first(id), at = Math.max(age, d.age), file = Object.keys(files).find((n) => ageOf(n) === at)!;
    let b = files[file].builds.find((x: any) => x.id === id);
    if (!b) files[file].builds.push(b = { id, grows: { kinds: [] } }), quarters.push({ file, age: at, b, type });
    b.grows.kinds = [...(b.grows.kinds ?? []).filter((k: any) => k.id !== kind.id), structuredClone(kind)];
  }
};
for (const [id, m] of Object.entries(BLOCS)) if (m.vers) {
  const [from, kind] = id.split("/"), at = quarters.filter((q) => q.type === from && q.b.grows.kinds.some((k: any) => k.id === kind));
  if (!at.length) { console.log("bloc à déplacer introuvable :", id); continue; }
  const k = at[0].b.grows.kinds.find((x: any) => x.id === kind);
  for (const q of at) q.b.grows.kinds = q.b.grows.kinds.filter((x: any) => x.id !== kind);
  // le bloc garde sa recherche : sinon il serait libre, et elle s'achèterait pour rien
  delete k.seats, put(m.vers, k, at[0].age);
  BLOCS[`${m.vers}/${kind}`] = { ...m, vers: undefined }, delete BLOCS[id];
}
const back = (type: string, id: string, target: string, age: number, text: string, was = id) => {
  const o = oldKind(was) ?? {};
  put(type, { id, name: BLOCS[`${type}/${id}`]?.nom ?? (id === "posy" ? "Massif de fleurs" : id), text, target, bias: "radial", targetFirst: true, steps: 1, cost: o.cost?.filter((c: any) => !["bark", "scroll", "chart", "blueprint"].includes(c.id)) ?? [{ id: "wood", n: 6 }, { id: "rope", n: 2 }], seconds: o.seconds ?? 12 }, age);
};
back("craft", "school1", "school1", 1, "Les outils bien rangés : les ateliers vont plus vite.", "school");
back("harvest", "school1", "school1", 1, "Les outils bien rangés : la forêt rend plus vite.", "school");
back("craft", "engraver", "engraver", 2, "Le compagnon montre les bons gestes : les ateliers vont plus vite.");
back("craft", "alchemist", "alchemist", 3, "On y essaie, on y corrige : chaque lot rend plus.");
back("craft", "draw5", "draw5", 5, "Les bonnes méthodes : chaque lot rend plus.");
back("craft", "map5", "map5", 5, "Les plans des machines : il ouvre l’Atelier des machines et la Chaudronnerie.");
back("farm", "sower", "sower", 2, "Les graines au sec : les cultures vont plus vite.");
back("farm", "posy", "posy", 2, "Des fleurs entre les champs.");

// ---- ce que chaque bloc est : son rôle, ses bonus, sa branche, ce qu'il demande
const branchOf = new Map(Object.entries(BRANCHES).flatMap(([type, l]) => Object.entries(l).flatMap(([id, [, works]]) => works.map((w) => [`${type}/${w}`, BRANCH[id]] as [string, string]))));
const bare = (id: string) => id.replace(/\d$/, "");
for (const q of quarters) {
  const all = defs.concat(quarters).filter((x) => x.b.id === q.b.id).flatMap((x) => x.b.grows.kinds) as any[];
  const named = (want: string) => all.filter((k) => k.id === want || k.gives?.work?.build === want).map((k) => k.id);
  for (const k of q.b.grows.kinds ?? []) {
    if (k.way) continue;
    const work = k.gives?.work?.build, W = work && alone.get(work), type = q.type;
    const id = [`${type}/${k.id}`, ...(type === "craft" && /^(engraver|alchemist)\d$/.test(k.id) ? [`${type}/${bare(k.id)}`] : [])].find((x) => BLOCS[x]), m = id ? BLOCS[id] : undefined;
    if (W?.role === "totem" || W?.role === "launchpad") k.role = "monument", k.most = 1;
    else if (m?.classe) k.role = ROLE[m.classe];
    if (m?.places) k.places = m.places;
    if (m?.places === 4 || ["bonus", "key"].includes(k.role)) k.most = 1;
    // une galerie couvre un côté de l'allée du milieu, jamais celui de l'entrée : le dessin n'en a que trois
    if (/^gallery\d$/.test(k.id)) k.most = 3;
    if (m?.bonus.length) k.bonus = m.bonus.map((b) => ({ on: ON[b.sur], n: b.n, ...(b.pour ? { for: b.pour.map((x) => BRANCH[x]) } : {}) }));
    if (m?.ouvre === "branche2" || m?.ouvre === "groupe2") k.opens = "branch";
    // un bloc devenu bonus, cour ou décor ne travaille plus : un ancien atelier sinon ferait deux choses
    if (type === "craft" && k.role && k.role !== "monument" && W?.workshop) delete k.gives.work;
    if (["court", "bonus", "decor"].includes(k.role) && k.gives?.capacity) delete k.gives.capacity, delete k.gives.storeAge;
    // des places d'atelier, des lits, des places pour chercher : perdus avec l'ancien rôle, sauf les lits des porches
    if (k.role && k.gives) delete k.gives.hands;
    if (["court", "bonus", "decor", "rest"].includes(k.role)) delete k.gives?.beds;
    if (type === "research" && k.role === "key" && W?.school) delete k.gives.work;
    if (k.gives && !Object.keys(k.gives).length) delete k.gives;
    const br = branchOf.get(`${type}/${work ?? k.id}`) ?? branchOf.get(`${type}/${k.id}`);
    if (br && !k.role) k.branch = br;
    if (k.gives?.capacity) {
      const key = type === "store" && k.id === "reserve" && k.gives.storeAge !== 1 ? "store2/reserve" : `${type}/${k.id}`, group = RESERVES[key]?.[0];
      if (group) k.branch = BRANCH[group];
      const takes = stockage[key];
      if (takes && !takes.includes("*")) k.accepts = takes;
    }
    const wants = [...DEMANDE_BLOC[`${type}/${k.id}`] ?? [], ...DEMANDE[work ?? k.id] ?? DEMANDE[k.id] ?? []], asks = [...new Set(wants.flatMap(named))].filter((x) => x !== k.id);
    if (asks.length) k.asks = asks;
    const near = NEAR[work ?? ""] ?? NEAR[k.id];
    if (near) k.near = near;
    // comme les bûcherons : chaque mine de plus coûte un peu plus et porte 3 tuiles plus loin
    if (near === "ore" && k.gives?.work) k.dearer = 0.15, k.gives.work.radius = 3;
  }
}
// ---- une réserve qui prend aussi des objets plus tardifs : la page de leur âge complète sa liste
const itemAge = new Map(Object.entries(files).flatMap(([n, f]) => (f.items ?? []).map((i: any) => [i.id, ageOf(n)] as [string, number])).reverse());
for (const q of [...quarters]) for (const k of q.b.grows.kinds ?? []) {
  const later = Math.max(0, ...(k.accepts ?? []).map((i: string) => itemAge.get(i) ?? 0));
  if (later <= q.age) continue;
  const all = k.accepts, f = files[Object.keys(files).find((n) => ageOf(n) === later)!];
  k.accepts = all.filter((i: string) => itemAge.get(i)! <= q.age);
  let b = f.builds.find((x: any) => x.id === q.b.id);
  if (!b) f.builds.push(b = { id: q.b.id, grows: {} });
  (b.grows.kinds ??= []).push({ id: k.id, accepts: all });
}
// ---- les tailles : la place vient des cours, plus des paliers
for (const q of quarters) delete q.b.grows.tiers;
first("grow_mine2").b.grows.config = "grow_mine2"; // son propre dessin, plus celui du camp de récolte
for (const { b, type, age } of defs) {
  const lim = LIMITES[type];
  b.grows.family = FAMILY[type];
  b.grows.levels = (b.grows.sizes ?? [b.grows.max]).map((n: number, i: number) => ({ start: place(n, type).depart, ...(lim ? { branches: type === "store" && age >= STOCK_SPECIAL ? 1 : lim.branches[i], trades: lim.types[i] } : {}) }));
}

// ---- le rythme : ce qu'une étape demande et donne, les recherches qui l'attendent, le choix à la fin
const monument = new Map<number, any>();
for (const f of Object.values(files)) for (const b of f.builds ?? []) if (b.stages && (b.role === "totem" || b.role === "launchpad")) monument.set(b.age, b);
for (const [age, b] of monument) {
  const was = HABITANTS[age - 2] ?? 0, n = b.stages.length;
  b.stages.forEach((s: any, i: number) => {
    s.people = Math.round(was + (HABITANTS[age - 1] - was) * (FOULE[0] + (FOULE[1] - FOULE[0]) * (n > 1 ? i / (n - 1) : 1)));
    s.families = VAGUES[age - 1];
  });
  const c = CHOIX.find((x) => x.build === b.id);
  if (c) b.choice = c.options.map((o) => ({ id: o.id, name: o.nom, text: o.effet, on: CHOICE[o.sur], n: o.n }));
}
for (const [name, f] of Object.entries(files)) for (const u of f.unlocks ?? []) {
  const n = rythme.recherches_apres_etape[u.id], b = monument.get(u.age ?? ageOf(name));
  if (n && b) u.stage = { build: b.id, n: Math.min(n, b.stages.length) };
}
files[Object.keys(files)[0]].settings.quarters = {
  from: { branches: 2, comfort: 3, keys: 5, plans: PLANS }, decorPer: PAR_DECO, restPer: PAR_REPOS,
  caps: { bonus: PLAFOND.bonus, lack: -PLAFOND.malus, food: -PLAFOND.repas, land: PLAFOND_TERRE },
  lacks: MALUS.map(([, work, walk, food], i) => ({ id: LACKS[i], work, walk, food })),
  branches: { ...Object.fromEntries(Object.entries(BRANCHES).map(([t, l]) => [FAMILY[t], Object.fromEntries(Object.entries(l).map(([id, [nom]]) => [BRANCH[id], nom]))])), store: Object.fromEntries([...new Set(Object.values(RESERVES).map(([g]) => g))].map((g) => [BRANCH[g], g])) },
  neighbours: Object.fromEntries(Object.entries(VOISINES).map(([t, l]) => [FAMILY[t], l.map(([a, b]) => [BRANCH[a], BRANCH[b]])])),
  lots: LOT, regrow: REPOUSSE,
};

// ---- une quête qui mène à celle d'un âge plus tardif : le lien s'écrit avec la suivante
for (const [name, f] of Object.entries(files)) for (const o of f.objectives ?? []) {
  const to = o.next && Object.keys(files).find((n) => files[n].objectives?.some((x: any) => x.id === o.next && x.text));
  if (!to || ageOf(to) <= ageOf(name)) continue;
  files[to].objectives.push({ id: o.id, next: o.next }), delete o.next;
}

const { problems } = checkPhases(files);
if (problems.length) { console.log(`${problems.length} erreurs, rien n'est écrit :\n${problems.slice(0, 40).join("\n")}`); Deno.exit(1); }
for (const [n, f] of Object.entries(files)) Deno.writeTextFileSync(`${OUT}${n}.json`, formatPhase(f));
console.log("écrit :", Object.keys(files).join(", "));
