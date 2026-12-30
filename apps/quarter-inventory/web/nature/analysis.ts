/** Trees, rocks, plants, lands, decor, effects and weather: where each is found and what it gives. Pure. */
import type { Rules } from "@iso-engine/game/types.ts";
import { type Species, SPECIES } from "@iso-engine/asset/isoLife/land/trees.ts";
import { thing, type Thing } from "../inventory/thing.ts";

type HarvestDef = Rules["harvest"][number];
const TREES: Record<Species, string> = { oak: "Chêne", birch: "Bouleau", pine: "Pin", palm: "Palmier", dead: "Arbre mort", fruit: "Arbre fruitier" };
const PLANTS: Record<string, string> = { "vox_tree_bush*": "Buisson", vox_tree_fern: "Fougère", vox_tree_reed: "Roseau", "vox_cactus*": "Cactus", "vox_plant_bush*": "Arbuste", "vox_crops_bamboo*": "Bambou", "vox_crops_wheat*": "Blé sauvage", "vox_mushroom*": "Champignons", "vox_flower_*": "Fleurs", "": "Herbes" };
/** A harvest rule without a label takes any plant of the sheet: the grass stands for it. */
const ANY = "vox_grass*";
const ORES: Record<string, string> = { stone: "pierre", coal: "charbon", iron: "fer", copper: "cuivre", clay: "argile", oil: "pétrole" };
const LANDS: [string, string][] = [["grass", "Herbe"], ["dirt", "Terre"], ["sand", "Sable"], ["stone", "Pierre"], ["snow", "Neige"], ["water", "Eau"]];
const FX: [id: string, name: string, when: string][] = [["smoke", "Fumée", "Sur les cheminées et les épaves."], ["fire", "Flammes", "Sur les feux."], ["dust", "Poussière", "Quand on casse de la pierre ou nivelle."], ["leaves", "Feuilles", "Quand on coupe une plante."], ["star", "Étoiles", "Fêtes et trouvailles."], ["steam", "Vapeur", ""], ["sparks", "Étincelles", ""], ["splash", "Éclaboussure", ""], ["rain", "Goutte de pluie", ""]];
const SKY: Record<string, string> = { rain: "Pluie", fog: "Brouillard", snow: "Neige qui tombe" };
const percent = (n: number) => `${Math.round(n * 100)} %`;

/** The labels the land of the game sows: how often, and in which colours. */
function sown(items: readonly { key: string }[]) {
  const out = new Map<string, Map<string, number>>();
  for (const { key } of items) {
    const [name, filter = ""] = key.split("#"), label = name.replace(/_(NE|NW|SE|SW)$/, ""), tints = out.get(label) ?? new Map<string, number>();
    out.set(label, tints.set(filter, (tints.get(filter) ?? 0) + 1));
  }
  const n = (label: string) => [...out.get(label)?.values() ?? []].reduce((a, b) => a + b, 0);
  return { n, tint: (label: string) => [...out.get(label) ?? []].sort((a, b) => b[1] - a[1])[0]?.[0] };
}

export function nature(rules: Rules, itemAge: ReadonlyMap<string, number>, labelsOf: (sheet: string) => string[], land: readonly { key: string }[] = []): Thing[] {
  const map = sown(land);
  const name = (id: string) => rules.items.find((i) => i.id === id)?.name ?? id;
  // of the pictures a rule takes, the one the land sows the most
  const match = (sheet: string, glob = ANY) => labelsOf(sheet).filter((l) => glob.endsWith("*") ? l.startsWith(glob.slice(0, -1)) : l === glob).sort((a, b) => map.n(b) - map.n(a))[0];
  const gives = (h: HarvestDef) => [h.gives, h.also, h.find, h.bonus].flatMap((s) => s ? [s.id] : []);
  const said = (h: HarvestDef) => [
    h.gives ? `Donne ${h.gives.n} ${name(h.gives.id)} en ${h.hits} coups.` : "Ne donne rien.",
    h.also ? `Puis ${h.also.n} ${name(h.also.id)}.` : "",
    h.find ? `Parfois ${h.find.n} ${name(h.find.id)}.` : "",
    h.tool ? `Plus vite avec : ${name(h.tool.item)}.` : "",
    h.regrow ? `Repousse en ${h.regrow} s.` : h.gives ? "Ne repousse pas." : "",
  ].filter(Boolean);
  const harvested = (id: string, label: string, group: string, h: HarvestDef, where: string, pics: Thing["pics"]) =>
    thing({ id: `nat:${id}`, name: label, group, age: h.gives ? itemAge.get(h.gives.id) ?? 1 : 1, text: [where, ...said(h)], items: gives(h), pics });

  const base = rules.harvest.find((h) => h.sheet === "VoxTree" && !h.label);
  const trees = SPECIES.flatMap((s) => {
    const h = rules.harvest.find((x) => x.label === `vox_tree_${s}*`) ?? base;
    return h ? [harvested(`arbre_${s}`, TREES[s], "Arbres", h, "Dans les forêts.", [0, 1, 2].map((i) => ({ sheet: `life_tree_${s}`, label: `tree_${s}_${i}` })))] : [];
  });
  const rocks = rules.harvest.filter((h) => h.sheet === "VoxRock" && !/_(mid|low)$/.test(h.label ?? "")).map((h) => {
    const ore = h.label?.match(/^vox_ore_(\w+)$/)?.[1];
    if (ore) return harvested(`filon_${ore}`, `Filon ${ore === "clay" ? "d’argile" : `de ${ORES[ore] ?? ore}`}`, "Rochers et filons", h, "Gisement sur la carte.", [{ sheet: "life_rocks", label: `rock_ore_${ore}` }]);
    const size = h.label ? "small" : "large";
    return harvested(`roc_${h.label ?? "grand"}`, h.label?.includes("stone_small") ? "Caillou" : h.label ? "Petit rocher" : "Rocher", "Rochers et filons", h, "Sur les terres.", [{ sheet: "life_rocks", label: `rock_${size}_0_grey` }]);
  });
  const plants = rules.harvest.filter((h) => (h.sheet === "VoxFlower" || (h.sheet === "VoxTree" && h.label && !h.label.startsWith("vox_tree_pine"))) && (h.label ?? "") in PLANTS).map((h) => {
    const label = match(h.sheet, h.label);
    return harvested(`plante_${h.label ?? "herbe"}`, PLANTS[h.label ?? ""], "Plantes", h, "Sur les terres.", label ? [{ sheet: h.sheet, label, filter: map.tint(label) }] : []);
  });
  const worlds = (rules.planets ?? []).map((p) => {
    const list = [...new Set((p.harvest ?? []).flatMap((h) => h.gives ? [h.gives.id] : []))];
    return thing({ id: `nat:monde_${p.id}`, name: p.name, group: "Terres et biomes", age: itemAge.get(list[0]) ?? 8, text: ["Autre monde, atteint par la fusée."], items: list });
  });
  const lands = [
    ...LANDS.map(([id, label]) => thing({ id: `nat:sol_${id}`, name: label, group: "Terres et biomes", age: 1, text: ["Sol de la carte."], pics: [{ sheet: "life_ground", label: `ground_${id}_0` }] })),
    ...(rules.biomes ?? []).map((b) => thing({ id: `nat:biome_${b.id}`, name: b.name, group: "Terres et biomes", age: b.home ? 1 : 2, text: [b.home ? "Autour du camp." : "Terre lointaine, à relier.", `Apporte : ${b.gives.map((s) => `${s.n} ${name(s.id)}`).join(", ")}.`], items: b.gives.map((s) => s.id) })),
    ...worlds,
  ];
  const decor = rules.builds.filter((b) => b.role === "decor" && !b.herd).map((b) =>
    thing({ id: `nat:decor_${b.id}`, name: b.name, group: "Décor posable", age: b.age ?? 1, text: [b.hidden ? "Posé par le jeu ou offert par une recherche." : "Se pose depuis le menu de construction."], items: b.cost.map((s) => s.id), builds: [b.id] })
  );
  const effects = FX.map(([id, label, when]) => thing({ id: `nat:fx_${id}`, name: label, group: "Effets", text: [when || "Dessiné, jamais lancé."], pics: [{ sheet: "life_fx", label: `fx_${id}` }], unused: !when }));
  const sky = Object.entries(rules.weather ?? {}).map(([id, w]) =>
    thing({ id: `nat:meteo_${id}`, name: SKY[id] ?? id, group: "Météo", text: [`Chance : ${percent(w.chance)}.`, `Champs : ${percent(w.field)} de la récolte.`, `Marche : ${percent(w.walk)} de la vitesse.`] })
  );
  return [...trees, ...rocks, ...plants, ...lands, ...decor, ...effects, ...sky];
}
