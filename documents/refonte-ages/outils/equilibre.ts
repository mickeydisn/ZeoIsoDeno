/**
 * Les réglages d'équilibre du 29/12/2026, d'après les journaux des maires : écrits dans iso-config/game-rules.
 *   deno run -A --no-check --config deno.json documents/refonte-ages/outils/equilibre.ts
 * Un dossier en argument : les règles y sont écrites à la place, pour un essai (REGLES=<dossier> de longGame.ts).
 * Chaque valeur est la valeur finale : le relancer ne change plus rien. Rien n'est écrit si le contrôleur trouve une erreur.
 */
import { checkPhases, formatPhase } from "../../../libs/engine/game/phases.ts";

const DIR = new URL("../../../iso-config/game-rules/", import.meta.url).pathname;
const names = [...Deno.readDirSync(DIR)].map((e) => e.name).filter((n) => /^age\d.*\.json$/.test(n)).sort().map((n) => n.slice(0, -5));
// deno-lint-ignore no-explicit-any
type Any = any;
const files: Record<string, Any> = Object.fromEntries(names.map((n) => [n, JSON.parse(Deno.readTextFileSync(`${DIR}${n}.json`))]));
const builds = Object.values(files).flatMap((f) => f.builds ?? []), missed: string[] = [];
const kinds = builds.flatMap((b) => (b.grows?.kinds ?? []).map((k: Any) => ({ b, k })));

const build = (id: string, change: (b: Any) => void) => {
  const all = builds.filter((b) => b.id === id && b.name);
  if (!all.length) missed.push(id);
  all.forEach(change);
};
const kind = (id: string, change: (k: Any) => void, where = "") => {
  const all = kinds.filter((x) => x.k.id === id && x.k.name && x.b.id.startsWith(where));
  if (!all.length) missed.push(`${where}.${id}`);
  all.forEach((x) => change(x.k));
};
const bonus = (id: string, on: string, n: number, where = "") => kind(id, (k) => {
  const b = (k.bonus ??= []).find((x: Any) => x.on === on);
  if (b) b.n = n;
  else k.bonus.push({ on, n });
}, where);
const cost = (list: Any[], item: string, n: number) => list.filter((x) => x.id === item).forEach((x) => x.n = n);
const research = (id: string, item: string, n: number) => {
  const all = Object.values(files).flatMap((f) => f.unlocks ?? []).filter((u: Any) => u.id === id && u.cost);
  if (!all.length) missed.push(id);
  all.forEach((u: Any) => cost(u.cost, item, n));
};

// ---- l'acier des bâtiments de l'âge 6 : il manquait 95 minutes, avec un quart des gens sans travail
/** Ce qu'un bloc demande maintenant : 60 % d'avant. */
const STEEL: Record<string, number> = {
  hall6: 4, hangar6: 8, gate6: 2, wagon6: 6, loco6: 12, wire6: 6, magnet6: 6, dynamo6: 6, crystal6: 4, bulb6: 4, battery6: 6, power6: 3, canteen6: 2, loop: 8, powerplant: 18, foundry5: 6, rail5: 12, boiler5: 6, tool5: 6, gear5: 3, engine5: 6,
  ring6: 10, wave6: 8, prow6: 16, hive6: 9, twin6: 22, lift6: 5, winter6: 4, pods6: 12, spire6: 10, bubble6: 3, tram6: 6, play6: 1, lagoon: 6,
  lab6: 5, radio6: 6, tape6: 5, brain6: 12, volt6: 10, sky6: 8, gadget6: 1, rack6: 8, cold6: 6, vault6: 9, silo6: 12, freight6: 10, robot6: 8, station: 12, silos6: 8, signal6: 2, crusher6: 6, belt6: 6, glass6: 4, milk6: 5,
};
const six = files[names.find((n) => n.startsWith("age6"))!];
for (const b of six.builds) for (const k of b.grows?.kinds ?? []) if (STEEL[k.id] && k.cost) cost(k.cost, "steel", STEEL[k.id]);
for (const [id, n] of Object.entries({ grow_craft6: 8, grow_home6: 5 })) build(id, (b) => cost(b.cost ?? [], "steel", n));

// ---- le premier cuivre de l'alchimiste : un lingot suffit
kind("alchemy", (k) => cost(k.cost, "copper_ingot", 1));

// ---- les recherches qui faisaient attendre toute la ville
research("machines_outils", "blueprint", 4);
research("cristal", "dispatch", 8);
// (en dépêches : il ne faut plus faire de bandes pour avoir le droit de faire des batteries)
for (const u of six.unlocks.filter((x: Any) => x.id === "batteries")) u.cost = [{ id: "dispatch", n: 10 }];

// ---- la nourriture préparée rend plus que les racines
const out = (id: string, item: string, n: number) => build(id, (b) => cost(b.workshop.out, item, n));
out("bakery", "bread", 3);
out("steammill", "bread", 9);
out("dairy", "cheese", 4);
out("orchard", "fruit", 3);

// ---- le charbon : moins par machine et par coulée
build("steelworks", (b) => cost(b.workshop.in, "coal", 1));
build("steamfoundry", (b) => cost(b.workshop.in, "coal", 1));
build("steamengine", (b) => b.power.fuel.perMin = 4);
build("powerplant", (b) => b.power.fuel.perMin = 5);

// ---- les ateliers que tout le monde attend vont plus vite
for (const [id, s] of Object.entries({ steelworks: 12, steamfoundry: 14, toolroom: 11, crystalgrower: 14, batteryworks: 10, scriptorium: 10 })) build(id, (b) => b.workshop.seconds = s);

// ---- ceux qui portent : la cour des mines et des récoltes, les relais, les chevaux, l'équipement
build("carter3", (b) => Object.assign(b, { porters: 1, carry: { speed: 2.5, load: 2 } }));
kind("carter3", (k) => {
  // un seul : à deux, ils n'avaient rien à porter deux fois sur trois
  k.gives.work.porters = 1;
  // un bloc bonus : il ne prend ni place d'atelier ni métier du quartier
  k.role = "bonus", k.most = 1, delete k.dearer;
  k.text = k.text.replace(/^(?:Un charretier emporte|Deux charretiers emportent) (.*?) à la réserve la plus proche.*$/, "Un charretier emporte $1 à la réserve la plus proche : deux fois et demie plus vite qu’un porteur, avec le double de charge.");
});
bonus("carter3", "carry", 25);
for (const [id, n] of Object.entries({ relay: 30, relay5: 40, robot6: 60, cart4: 60, track5: 60 })) bonus(id, "carry", n);
build("stable", (b) => Object.assign(b.haul, { load: 0.75, speed: 0.5 }));

// ---- les trains de l'âge 4 : du bois pour les rails, peu de lingots, plus vite, et de la place à l'arrêt
const mono = Object.values(files).map((f) => f.settings?.mono).find(Boolean);
if (mono) {
  Object.assign(mono, {
    ground: [{ id: "wood", n: 1 }],
    raised: [{ id: "wood", n: 2 }],
    station: [{ id: "plank", n: 10 }, { id: "iron_ingot", n: 2 }],
    stop: [{ id: "plank", n: 10 }, { id: "iron_ingot", n: 1 }],
    depot: [{ id: "plank", n: 12 }, { id: "iron_ingot", n: 2 }],
    train: [{ id: "iron_ingot", n: 6 }, { id: "plank", n: 6 }],
    wagon: [{ id: "iron_ingot", n: 2 }, { id: "plank", n: 3 }],
    // quatre fois plus dans les trains ; un quai garde un train plein, donc quatre fois plus aussi (quayStock le multiplie encore)
    wagonCap: 120,
    loadRate: 32,
    speed: 5,
    stopStock: 160,
    quayStock: 1,
  });
} else missed.push("mono");

// ---- des bonus qui se voient
for (const [id, n] of Object.entries({ engraver: 35, engraver2: 35, waterwheel: 35, sharp3: 25, school1: 25, smith4: 25, belt6: 35, saw5: 30, sower: 30, thresher5: 35, pen_fence: 20, milk6: 30 })) {
  if (kinds.some((x) => x.k.id === id && x.k.bonus?.some((b: Any) => b.on === "speed"))) kind(id, (k) => k.bonus?.forEach((b: Any) => b.on === "speed" && (b.n = n)));
  else missed.push(`${id} speed`);
}
const first = files[names[0]].settings;
first.quarters.caps.bonus = 60;
first.carriers.forEach((g: Any) => g.load = 0.4);

if (missed.length) { console.log("introuvables :", missed.join(", ")); Deno.exit(1); }
const { problems } = checkPhases(files);
if (problems.length) { console.log(`${problems.length} erreurs, rien n'est écrit :\n${problems.slice(0, 40).join("\n")}`); Deno.exit(1); }
for (const [n, f] of Object.entries(files)) Deno.writeTextFileSync(`${Deno.args[0] ? `${Deno.args[0]}/` : DIR}${n}.json`, formatPhase(f));
console.log("écrit :", names.join(", "));
