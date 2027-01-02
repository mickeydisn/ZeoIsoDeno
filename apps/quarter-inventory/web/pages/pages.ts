/** The pages: the whole game, one page an age with its tabs, the rules of the quarters, every block. */
import { h } from "../../../../libs/web/dom.ts";
import { familyOf } from "@iso-engine/generator/building/grow/quarters/quarters.ts";
import type { QuarterFamily } from "@iso-engine/game/quarters/types.ts";
import type { ObjectiveDef } from "@iso-engine/game/types.ts";
import { inventoriesPage } from "../inventory/page.ts";
import { chainView } from "./chain.ts";
import { blocksAt, type Guide, type GuideBlock, type Recipe, TYPES } from "./guide.ts";
import { icon, sortIcon } from "./icons.ts";
import { type Entry, type Quarter, type Sort, SORTS } from "../blocks/inventory.ts";
import { blockPic, buildPic, entryPic, stagePic } from "../blocks/pictures.ts";
import { researchView } from "./research.ts";
import { DUNGEONS } from "@iso-engine/generator/building/grow/dungeons/dungeonGraph.ts";
import { dungeonsAt, finale } from "./dungeons.ts";
import { villagesAt, villagesOf } from "./villages.ts";
import { ageColor, asksOf, badge, chip, chips, gainLines, itemPic, opener, type Part, price, quiet, type Row, small, table, thing, things, vialsOf } from "./ui.ts";
import { blockGains, bonusLine, branchName, branchOf, isFaster, number, reachOf, roleOf, TYPE_WORDS } from "./words.ts";

/** A part of a page: a tab. */
export interface Tab {
  id: string;
  name: string;
  body: () => Node;
}
export interface Page {
  id: string;
  name: string;
  age?: number;
  head: () => Node[];
  tabs: Tab[];
}

const page = (...parts: Part[]) => h("div", {}, ...parts), p = (...parts: Part[]) => h("p", {}, ...parts), title = (text: string) => h("h2", {}, text);
const plural = (n: number, one: string, many = `${one}s`) => `${number(n)} ${n > 1 ? many : one}`;

/* ---------------------------------------------------------------- blocks */

export const sortCell = (sort: Sort): HTMLElement => h("span", { class: "sort", title: SORTS[sort].about }, sortIcon(sort), SORTS[sort].name);
const roleCell = (g: Guide, b: GuideBlock): Part[] => {
  const [sign, word] = roleOf(g, b), branch = branchOf(g, b);
  return [h("span", { class: "fx" }, icon(sign), word), branch ? small(branch) : null];
};
const HEAD = ["", "Nom", "Type de bloc", "Rôle", "Donne", "Pour qui", "Demande dans le quartier", "Débloqué par", "Prix"];
const blockRow = (g: Guide, b: GuideBlock): Row => ({
  age: b.age,
  block: b.id,
  cells: [
    [blockPic(g, b)],
    [h("b", {}, b.name), b.entry?.twin ? small(b.entry.twin) : null],
    [b.entry ? sortCell(b.entry.sort) : quiet("—")],
    roleCell(g, b),
    [gainLines(g, blockGains(g, b), 6)],
    [reachOf(g, b)],
    [asksOf(g, b)],
    [opener(g, b)],
    [price(g, b.kind?.cost ?? b.work?.cost ?? [])],
  ],
});
const blockTable = (g: Guide, list: GuideBlock[]) => table(HEAD, list.map((b) => blockRow(g, b)), "blocks");

/**
 * The levels of a quarter, one row each, the first being its founding: how many blocks, how many of them useful, how
 * varied, and the price. `at`: the age looked at, whose rows stand out.
 */
function sizesTable(g: Guide, q: Quarter, at?: number): HTMLElement {
  const { sizes = [q.def.grows!.max], levels = [], family } = q.def.grows!, ups = (q.def.levels ?? []).filter((l) => l.gain === "size"), varied = levels.some((l) => l.trades), branches = levels.some((l) => l.branches);
  return table(
    ["Niveau", "Dès", "Blocs en tout", "Blocs utiles sans cour", ...branches ? [family === "store" ? "Groupes d’objets" : "Branches"] : [], ...varied ? [family === "store" ? "Réserves différentes" : "Métiers différents"] : [], "Prix"],
    sizes.slice(0, ups.length + 1).map((n, i): Row => {
      const age = i ? ups[i - 1].age : q.age;
      return {
        cls: age === at ? "now" : "",
        cells: [[h("b", {}, `Niveau ${i + 1}`), age === at ? small(i ? "nouveau à cet âge" : "fondé à cet âge") : null], [badge(age)], [h("b", {}, String(n))], [String(levels[i]?.start ?? "—")], ...branches ? [[String(levels[i]?.branches ?? "—")]] : [], ...varied ? [[String(levels[i]?.trades ?? "—")]] : [], [price(g, i ? ups[i - 1].cost : q.def.cost)]],
      };
    }),
    "levels",
  );
}

function quartersTab(g: Guide, age: number): Node {
  return page(...TYPES.flatMap((type) => {
    const { fresh, kept, here, now } = blocksAt(g, type, age), ups = g.growths.filter((x) => x.age === age && x.quarter.type === type);
    if (!fresh.length && !here && !ups.length) return [];
    // the quarter founded or standing at this age, and those that gain a level
    const shown = [...new Set([here ?? now, ...ups.map((x) => x.quarter)])].filter((q): q is Quarter => !!q);
    return [h(
      "section",
      { class: "quarter", id: `q-${type}` },
      h("h3", {}, icon(type), TYPE_WORDS[type]),
      type === "lone" ? p("Posés seuls sur la carte.") : null,
      ...shown.flatMap((q) => [h("h4", {}, `${q.name} `, badge(q.age)), sizesTable(g, q, age)]),
      fresh.length ? blockTable(g, fresh) : null,
      kept.length ? h("details", {}, h("summary", {}, `Repris des âges d’avant : ${plural(kept.length, "bloc")}`), chips(...kept.map((b) => chip(g, b)))) : null,
    )];
  }));
}

/** What stands outside the town: the exchange buildings and the dungeon of an age; the last age ends on them all. */
const othersTab = (g: Guide, age: number): Node => page(title("Autres quartiers"), ...villagesAt(g, age), ...dungeonsAt(age), ...age === g.ages.at(-1) ? finale() : []);

/* ---------------------------------------------------------------- an age */

function doorTab(g: Guide, age: number): Node {
  const m = g.monument(age);
  if (!m) return quiet("Aucun monument à cet âge.");
  const { def, block, research } = m, stages = def.stages ?? [], waits = [...g.researches.values()].filter((r) => r.u.stage?.build === def.id);
  // what stands on it afterwards, one piece on the other: the rocket
  const tower = def.ageUp ? [] : g.blocks.filter((b) => {
    const cfg = b.type === "research" && b.age === age && b.entry && g.configs.get(b.entry.quarter.config);
    return cfg && familyOf(cfg)?.family.kinds[b.entry!.target]?.onto;
  });
  const drawn = !!stagePic(def, 1), all = new Map<string, number>(), come = stages.reduce((n, s) => n + (s.families ?? 0), 0);
  for (const c of stages.flatMap((s) => s.cost)) all.set(c.id, (all.get(c.id) ?? 0) + c.n);
  return page(
    title(def.ageUp ? `Passer à l’âge ${def.ageUp}` : "Finir le jeu"),
    h(
      "div",
      { class: "door", style: { "--c": ageColor(def.ageUp ?? age) }, dataset: block ? { block: block.id } : undefined },
      buildPic(g, def),
      h(
        "div",
        {},
        h("b", { class: "loud" }, `Bâtis : ${def.name}`),
        block ? p("Dans le quartier ", h("b", {}, block.quarter.name), ".") : null,
        research ? p("Il s’ouvre avec la recherche ", h("b", {}, research.name), " ", vialsOf(g, research), research.needs?.length ? ` après ${research.needs.map((n) => g.researches.get(n)?.u.name ?? n).join(" et ")}.` : "") : null,
        p(def.ageUp ? `Il se bâtit en ${plural(stages.length, "étape")}, pendant que tu fais le reste de l’âge. Quand la dernière est finie, l’âge ${def.ageUp} commence.` : "D’abord le pas de tir, étape par étape, puis les morceaux de la fusée posés dessus. Le dernier posé, elle peut partir."),
      ),
    ),
    table([...drawn ? [""] : [], "Étape", "Il faut apporter", "Habitants qu’il faut avoir", "Ce qu’elle donne"], stages.map((s, i): Row => {
      const opened = waits.filter((r) => r.u.stage!.n === i + 1), last = i === stages.length - 1;
      return { cells: [...drawn ? [[stagePic(def, i + 1)]] : [], [h("b", {}, `${i + 1}. ${s.name}`)], [price(g, s.cost)], [s.people ? number(s.people) : "—"], [h("span", { class: "stack" }, last && def.ageUp ? h("b", {}, `L’âge ${def.ageUp}`) : null, s.families ? h("span", {}, `Jusqu’à ${plural(s.families, "habitant")}, dans les lits libres`) : null, opened.length ? h("span", { title: opened.map((r) => r.u.name).join(", ") }, `${plural(opened.length, "recherche")} de plus : ${opened.slice(0, 4).map((r) => r.u.name).join(", ")}${opened.length > 4 ? "…" : ""}`) : null)]] };
    })),
    stages.length ? p(h("b", {}, "En tout : "), price(g, [...all].map(([id, n]) => ({ id, n }))), `, ${number(def.seconds)} s de travail à un bâtisseur${come ? `, jusqu’à ${plural(come, "habitant")} qui arrivent dans les lits libres` : ""}.`) : null,
    tower.length ? page(h("h3", {}, "Puis la fusée"), blockTable(g, tower)) : null,
    def.choice?.length ? page(h("h3", {}, "Le choix du monument"), p("À la dernière étape, un panneau propose ces bonus. ", h("b", {}, "On en garde un pour toute la partie.")), table(["Choix", "Bonus permanent"], def.choice.map((c): Row => ({ cells: [[h("b", {}, c.name)], [c.text]] })), "narrow")) : null,
  );
}

const ordersTab = (g: Guide, age: number): Node =>
  page(
    title("Ordre des recherches"),
    h("p", { class: "legend" }, h("span", {}, h("i", { class: "k-key" }), "demandée par l’histoire"), h("span", {}, h("i", { class: "k-next" }), "fait passer à l’âge suivant"), h("span", {}, h("i", { class: "k-in" }), "ce qu’il faut avant"), h("span", {}, h("i", { class: "k-out" }), "ce que ça ouvre"), quiet("Clique sur une carte pour voir ses liens. En haut à droite, son prix.")),
    researchView(g, age),
  );

/** The picture of what a quest asks for. */
function questPic(g: Guide, o: ObjectiveDef): HTMLElement {
  const w = o.when as { build?: string; kind?: string; unlock?: string; item?: string }, def = g.build(w.build), kind = def?.grows?.kinds.find((k) => k.id === w.kind);
  if (kind) return blockPic(g, g.blocks.find((b) => b.used.some((q) => q.def === def) && b.name === kind.name), "small");
  if (def) return buildPic(g, def, "small");
  const r = g.researches.get(w.unlock ?? "");
  if (r?.blocks[0]) return blockPic(g, r.blocks[0], "small");
  if (r?.founds || r?.builds[0]) return buildPic(g, r.founds?.def ?? r.builds[0], "small");
  return h("span", { class: "pic small" }, w.item ? itemPic(g, w.item) : icon("map"));
}

function storyTab(g: Guide, age: number): Node {
  const def = g.rules.ages.find((a) => a.id === age), line = (name: "long" | "phase" | "grow") => g.rules.objectives.filter((o) => o.line === name && g.questAge.get(o.id) === age);
  const list = (name: string, all: ObjectiveDef[]) => all.length ? h("div", {}, h("h3", {}, name), h("ul", {}, ...all.map((o) => h("li", {}, o.text)))) : null;
  return page(
    title("Déroulé de l’histoire"),
    p(def?.text ?? ""),
    h("ol", { class: "quests" }, ...g.quests(age).map((o, i) => h("li", {}, questPic(g, o), h("span", {}, `${i + 1}. ${o.text}`)))),
    h("div", { class: "two" }, list("Au long cours", line("long")), list("Pour finir l’âge", line("phase")), list("Pour agrandir", line("grow"))),
  );
}

const seatsOf = (b: GuideBlock) => b.kind?.seats?.n ?? (b.kind ? b.work?.seats?.n : undefined) ?? 0;
const restTab = (g: Guide, age: number): Node =>
  page(
    title("Places de repos"),
    p("Les habitants s’y assoient, mangent et discutent pendant leur journée. Le nombre dit combien de places donne chaque bloc."),
    table(["Quartier", "Où l’on se repose"], TYPES.flatMap((type): Row[] => {
      const { now } = blocksAt(g, type, age), list = now ? g.blocks.filter((b) => b.type === type && b.age <= age && b.used.includes(now) && seatsOf(b)) : [];
      return list.length ? [{ age: now!.age, cells: [[h("b", {}, now!.name), small(TYPE_WORDS[type])], [chips(...list.map((b) => chip(g, b, plural(seatsOf(b), "place"))))]] }] : [];
    })),
  );

function landTab(g: Guide, age: number): Node {
  const LAND = ["harvest", "mine", "farm"], posts = g.blocks.filter((b) => b.work?.extractor && b.type !== "lone" && b.age <= age), sowers = g.blocks.filter((b) => b.work?.planter && b.age <= age);
  const plant = (b: GuideBlock) => sowers.find((s) => g.rules.harvest.some((x) => x.sheet === s.work!.planter!.sheet && (x.gives?.id === b.work!.extractor!.item || x.also?.id === b.work!.extractor!.item)));
  const faster = LAND.flatMap((type): Row[] => {
    const all = g.blocks.filter((b) => b.type === type && b.age <= age && isFaster(b)), list = (l: GuideBlock[]) => l.length ? [chips(...l.map((b) => chip(g, b, b.kind!.bonus!.map((x) => `${bonusLine(x)}${x.for ? ` (${x.for.map((y) => branchName(g, type, y)).join(", ")})` : ""}`).join(", "))))] : [quiet("—")];
    return all.length ? [{ cells: [[h("b", {}, TYPE_WORDS[type])], list(all.filter((b) => b.age === age)), list(all.filter((b) => b.age < age))] }] : [];
  });
  return page(
    title("Récoltes"),
    h("h3", {}, "Ce qui fait produire plus"),
    p("Les camps, les mines et la ferme ne changent pas de quartier : on leur ajoute des blocs. Un bloc compte une fois par quartier."),
    faster.length ? table(["Quartier", "Nouveau à cet âge", "Déjà là"], faster) : quiet("Rien à cet âge."),
    h("h3", {}, "Ce qu’on récolte"),
    table(["Ressource", "Bloc", "Par minute et par personne", "Portée", "Se replante avec"], posts.sort((a, b) => b.age - a.age).map((b): Row => {
      const x = b.work!.extractor!, sower = plant(b);
      return { age: b.age, block: b.id, cells: [[thing(g, x.item)], [h("span", { class: "asked" }, blockPic(g, b, "mini"), b.name)], [number(x.perMin)], [`${x.radius} cases`], [sower ? h("span", { class: "asked" }, blockPic(g, sower, "mini"), sower.name) : quiet(b.kind?.near === "ore" ? "un gisement" : "—")]] };
    })),
  );
}

const recipeRow = (g: Guide, r: Recipe): Row => ({
  age: r.age,
  block: r.block?.id,
  cells: [
    [r.block ? blockPic(g, r.block) : buildPic(g, r.maker)],
    [h("b", {}, r.block?.name ?? r.maker.name), small(TYPE_WORDS[r.block?.type ?? "lone"])],
    [price(g, r.in)],
    [price(g, r.out)],
    [`${number(r.seconds)} s`],
    [r.out.map((o) => number(o.n * 60 / r.seconds)).join(" + ")],
  ],
});
function recipesTab(g: Guide, age: number): Node {
  const mine = g.recipes.filter((r) => r.age === age), hands = g.rules.recipes.filter((r) => g.itemAge.get(r.out.id) === age && !mine.some((x) => x.out.some((o) => o.id === r.out.id)));
  return page(
    title("Ateliers et recettes"),
    p("Contour jaune : nouveau à cet âge. Clique sur un atelier : ", h("span", { class: "in" }, "bleu, ce qui entre"), " ; ", h("span", { class: "out" }, "orange, ce qui sort"), "."),
    chainView(g, age),
    table(["", "Atelier", "Entre", "Sort", "Durée", "Par minute et par personne"], mine.map((r) => recipeRow(g, r))),
    hands.length ? page(h("h3", {}, "À la main ou à l’établi"), table(["Où", "Entre", "Sort", "Durée"], hands.map((r): Row => ({ cells: [[r.at === "hand" ? "À la main" : g.build(r.at)?.name ?? r.at], [price(g, r.in)], [price(g, [r.out])], [`${number(r.seconds)} s`]] })), "narrow")) : null,
  );
}

function agePage(g: Guide, age: number): Page {
  const def = g.rules.ages.find((a) => a.id === age)!, name = def.name.replace(/^Âge \d+ ?: ?/, ""), m = g.monument(age);
  const fact = (big: Part[], ...text: Part[]) => h("div", {}, h("b", {}, ...big), h("span", {}, ...text)), fresh = g.blocks.filter((b) => b.age === age), found = g.quarters.filter((q) => q.age === age), researches = g.bands(age).flatMap((b) => b.list);
  return {
    id: `age${age}`,
    name: `Âge ${age}`,
    age,
    head: () => [
      h("h1", { style: { color: ageColor(age) } }, `Âge ${age} : ${name}`),
      h("p", { class: "lead" }, def.text),
      h(
        "div",
        { class: "facts" },
        fact([plural(fresh.length, "bloc nouveau", "blocs nouveaux")], found.length ? `${plural(found.length, "quartier")} à fonder` : "aucun quartier à fonder"),
        fact([plural(researches.length, "recherche")], `${researches.filter((r) => r.key).length} demandées par l’histoire`),
        fact([things(g, [...g.vials].filter(([, a]) => a === age).map(([i]) => i))], `savoir de l’âge ${age}`),
        m ? fact([m.def.name], m.def.ageUp ? `ouvre l’âge ${m.def.ageUp}` : "la fusée part d’ici") : null,
      ),
    ],
    tabs: [
      { id: "suivant", name: m?.def.ageUp ? `Passer à l’âge ${m.def.ageUp}` : "Finir le jeu", body: () => doorTab(g, age) },
      { id: "recherches", name: "Recherches", body: () => ordersTab(g, age) },
      { id: "histoire", name: "Histoire", body: () => storyTab(g, age) },
      { id: "quartiers", name: "Quartiers", body: () => page(title("Quartiers et bâtiments"), p("Clique sur un bloc pour voir comment la ville le pose, ses formes et ses tuiles."), quartersTab(g, age)) },
      { id: "autres", name: "Autres quartiers", body: () => othersTab(g, age) },
      { id: "repos", name: "Repos", body: () => restTab(g, age) },
      { id: "recoltes", name: "Récoltes", body: () => landTab(g, age) },
      { id: "recettes", name: "Recettes", body: () => recipesTab(g, age) },
    ],
  };
}

/* ---------------------------------------------------------------- the whole game */

function overview(g: Guide): Page {
  const cell = (type: string, age: number): Part[] => {
    const { fresh, here } = blocksAt(g, type, age), faster = ["harvest", "mine", "farm"].includes(type) ? fresh.filter(isFaster).length : 0;
    const lines = [here ? h("b", {}, here.name) : null, fresh.length ? h("span", {}, here ? plural(fresh.length, "bloc") : h("b", {}, `+${plural(fresh.length, "bloc")}`)) : null, faster ? small(`${faster} pour produire plus`) : null, ...g.growths.filter((x) => x.age === age && x.quarter.type === type).map((x) => small(`${x.quarter.name} : ${x.from} → ${x.to}`))].filter((x) => x);
    return [lines.length ? h("a", { class: "cell", href: `?page=age${age}&onglet=quartiers`, style: { "--c": ageColor(age) } }, ...lines) : quiet("—")];
  };
  const place = (age: number, names: string[]): Part[] => [names.length ? h("a", { class: "cell", href: `?page=age${age}&onglet=autres`, style: { "--c": ageColor(age) } }, ...names.map((n) => h("b", {}, n))) : quiet("—")];
  const makes = (item: string) => g.recipes.find((r) => r.out.some((o) => o.id === item));
  return {
    id: "jeu",
    name: "Vue d’ensemble",
    head: () => [h("h1", {}, "Le jeu, âge par âge"), h("p", { class: "lead" }, "D’une capsule écrasée à une fusée. Tout est lu dans les règles et les dessins du jeu, tels qu’ils sont maintenant.")],
    tabs: [
      {
        id: "ages",
        name: "Les âges",
        body: () => page(
          h("div", { class: "ages" }, ...g.ages.map((a) => {
            const def = g.rules.ages.find((x) => x.id === a)!, m = g.monument(a);
            return h("a", { href: `?page=age${a}`, style: { "--c": ageColor(a) } }, m ? buildPic(g, m.def) : null, h("span", {}, h("b", {}, def.name), h("span", {}, def.text), m ? small(`${m.def.name}${m.def.ageUp ? ` : ouvre l’âge ${m.def.ageUp}` : " : le décollage"}`) : null));
          })),
          title("Les quartiers d’âge en âge"),
          p("Un nom en gras : un quartier nouveau. « +2 blocs » : des blocs à ajouter dans un quartier qu’on a déjà."),
          table(["Quartier", ...g.ages.map((a) => `Âge ${a}`)], TYPES.map((t): Row => ({ cells: [[h("b", { class: "fx" }, icon(t), TYPE_WORDS[t])], ...g.ages.map((a) => cell(t, a))] }))),
          title("Les autres quartiers d’âge en âge"),
          table(["Lieu", ...g.ages.map((a) => `Âge ${a}`)], [
            { cells: [[h("b", {}, "Bâtiments d’échange")], ...g.ages.map((a) => place(a, villagesOf(g).filter((v) => v.age === a).map((v) => v.name)))] },
            { cells: [[h("b", {}, "Donjons")], ...g.ages.map((a) => place(a, Object.values(DUNGEONS).filter((d) => d.age === a).map((d) => d.name)))] },
          ]),
        ),
      },
      {
        id: "monuments",
        name: "Monuments",
        body: () => page(
          title("Ce qui fait passer d’un âge à l’autre"),
          table(["", "À bâtir", "Dans le quartier", "Recherche", "Étapes", "Un bonus à choisir, pour toute la partie"], g.ages.flatMap((a): Row[] => {
            const m = g.monument(a);
            return m ? [{ age: a, block: m.block?.id, cells: [[buildPic(g, m.def)], [h("b", {}, m.def.name), badge(a)], [m.block?.quarter.name ?? "—"], [m.research ? h("span", { class: "opener" }, m.research.name, vialsOf(g, m.research)) : "—"], [(m.def.stages ?? []).map((s) => s.name).join(", ")], [h("span", { class: "stack" }, ...(m.def.choice ?? []).map((c) => h("span", {}, h("b", {}, c.name), ` : ${c.text}`)))]] }] : [];
          })),
        ),
      },
      {
        id: "savoirs",
        name: "Savoirs",
        body: () => page(
          title("Les fioles, d’âge en âge"),
          table(["Fiole", "Se fabrique avec", "Où", "Par minute et par personne", "Paie"], [...g.vials].sort((a, b) => a[1] - b[1]).map(([i, a]): Row => {
            const r = makes(i), paid = [...g.researches.values()].filter((x) => x.u.cost.some((s) => s.id === i)).length;
            return { age: a, block: r?.block?.id, cells: [[thing(g, i), badge(a)], [r ? price(g, r.in) : "—"], [r?.block ? h("span", { class: "asked" }, blockPic(g, r.block, "mini"), r.block.name) : r?.maker.name ?? "—"], [r ? number(r.out.find((o) => o.id === i)!.n * 60 / r.seconds) : "—"], [plural(paid, "recherche")]] };
          })),
        ),
      },
      {
        id: "stockage",
        name: "Qui range quoi",
        body: () => page(
          title("Qui range quoi"),
          table(["", "Bloc", "Quartier", "Groupe", "Places", "Accepte"], g.blocks.filter((b) => b.kind?.gives?.capacity || b.type === "lone" && b.work?.capacity).map((b): Row => ({
            age: b.age,
            block: b.id,
            cells: [[blockPic(g, b)], [h("b", {}, b.name), badge(b.age)], [TYPE_WORDS[b.type]], [branchOf(g, b) ?? "—"], [number(b.kind?.gives?.capacity ?? b.work!.capacity!)], [b.kind?.accepts ? h("span", { class: "list" }, ...b.kind.accepts.map((i) => thing(g, i))) : b.kind?.gives?.storeAge ? `les objets de l’âge ${b.kind.gives.storeAge}` : "tout objet"]],
          }))),
        ),
      },
    ],
  };
}

/* ---------------------------------------------------------------- the rules of the quarters */

const LACKS: Record<string, string> = { old_home: "Logement en retard d’un âge sur le travail", home_decor: "Pas de décor là où il habite", work_decor: "Pas de décor là où il travaille", home_rest: "Pas de repos là où il habite", work_rest: "Pas de repos là où il travaille" };

function rulesPage(g: Guide): Page {
  const s = g.rules.settings.quarters, signed = (n: number) => n ? `${n > 0 ? "+" : "−"}${number(Math.abs(n))} %` : "—", families = TYPES.filter((t) => t !== "lone");
  const byRole = (type: string): Row[] => g.ages.flatMap((a): Row[] => {
    const mine = g.blocks.filter((b) => b.type === type && b.age === a), of = (role: string) => mine.filter((b) => role === "bonus" ? b.kind?.bonus?.length : b.kind?.role === role);
    const line = (b: GuideBlock) => chip(g, b, b.kind!.role === "court" ? `+${b.kind!.places ?? 0}` : b.kind!.bonus?.map((x) => `${bonusLine(x)}${x.for ? ` (${x.for.map((y) => branchName(g, type, y)).join(", ")})` : ""}`).join(", ") ?? null);
    const cells = ["court", "bonus", "key", "decor", "rest"].map((r) => of(r));
    return cells.some((l) => l.length) ? [{ age: a, cells: [[badge(a)], ...cells.map((l) => [l.length ? chips(...l.map(line)) : quiet("—")])] }] : [];
  });
  const near = (type: QuarterFamily) => {
    const names = Object.entries(s?.branches[type] ?? {}), pairs = s?.neighbours[type];
    const ok = (a: string, b: string) => !pairs || pairs.some(([x, y]) => x === a && y === b || x === b && y === a);
    return table(["", ...names.map(([, n]) => n)], names.map(([a, n]): Row => ({ cells: [[h("b", {}, n)], ...names.map(([b]) => [a === b ? "" : ok(a, b) ? h("b", { class: "yes" }, "oui") : quiet("non")])] })), "narrow");
  };
  return {
    id: "regles",
    name: "Quartiers et bonus",
    head: () => [h("h1", {}, "Comment marche un quartier"), h("p", { class: "lead" }, "Un quartier a peu de place : on le spécialise, puis on en bâtit un autre.")],
    tabs: !s ? [] : [
      {
        id: "regles",
        name: "Règles",
        body: () => page(
          title("Les règles"),
          h(
            "ol",
            { class: "big" },
            h("li", {}, h("b", {}, "La taille"), " limite les blocs : tout compte pour un."),
            h("li", {}, h("b", {}, "Les cours font la place."), " Chacune permet des blocs utiles de plus : métiers, logements ou réserves."),
            h("li", {}, h("b", {}, "Les branches spécialisent"), " à partir de l’âge ", String(s.from.branches), ". À partir de l’âge ", String(s.from.keys), ", il faut un bloc clé pour ouvrir la 2e dans un quartier d’ateliers."),
            h("li", {}, h("b", {}, "Des blocs en demandent d’autres"), ", dans le même quartier."),
            h("li", {}, h("b", {}, "Les bonus ne se répètent pas"), ` : deux blocs identiques comptent pour un. Ensemble, ils donnent au plus +${s.caps.bonus} %, +${s.caps.land} % à la récolte, aux mines et à la ferme, et −${s.caps.food} % sur les repas.`),
            h("li", {}, h("b", {}, "Décor et repos"), ` : un décor pour ${s.decorPer} blocs utiles, une place de repos pour ${s.restPer} personnes, dès l’âge ${s.from.comfort}.`),
            h("li", {}, h("b", {}, "On pose par lots"), ` : ${s.lots.map((n, i) => `${n} à l’âge ${i + 1}`).join(", ")}. Dès l’âge ${s.from.plans}, un plan remplit le quartier.`),
          ),
          title("Ce qui manque ralentit"),
          p(`Jamais plus de −${s.caps.lack} % en tout.`),
          table(["Ce qui manque", "Travail", "Marche", "Nourriture mangée"], s.lacks.map((l): Row => ({ cells: [[h("b", {}, LACKS[l.id] ?? l.id)], [signed(l.work)], [signed(l.walk)], [signed(l.food)]] })), "narrow"),
        ),
      },
      { id: "tailles", name: "Tailles", body: () => page(title("La taille des quartiers"), ...g.quarters.map((q) => h("section", {}, h("h3", {}, icon(q.type), q.name, " ", badge(q.age)), sizesTable(g, q)))) },
      { id: "branches", name: "Branches", body: () => page(title("Quelles branches vont ensemble"), ...families.filter((t) => Object.keys(s.branches[t as QuarterFamily] ?? {}).length > 1).flatMap((t) => [h("h3", {}, TYPE_WORDS[t]), near(t as QuarterFamily)])) },
      { id: "bonus", name: "Bonus", body: () => page(title("Les blocs qui améliorent un quartier"), ...families.flatMap((t) => [h("h3", {}, icon(t), TYPE_WORDS[t]), table(["Âge", "Cours (blocs utiles en plus)", "Bonus", "Clés", "Décor", "Repos"], byRole(t))])) },
      {
        id: "demandes",
        name: "Déblocages",
        body: () => page(title("Ce que chaque bloc demande dans son quartier"), ...families.flatMap((t) => {
          const list = g.blocks.filter((b) => b.type === t && b.kind?.asks?.length);
          return list.length ? [h("h3", {}, icon(t), TYPE_WORDS[t]), table(["Il faut d’abord", "Pour poser", "Branche"], list.map((b): Row => ({ age: b.age, block: b.id, cells: [[asksOf(g, b)], [h("span", { class: "asked" }, blockPic(g, b, "mini"), h("b", {}, b.name), badge(b.age))], [branchOf(g, b) ?? "—"]] })))] : [];
        })),
      },
    ],
  };
}

/* ---------------------------------------------------------------- every block */

const plain = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** Every block in one table, to search; then the drawings no rule lays. */
function blocksPage(g: Guide): Page {
  const choice = { q: "", type: "", age: "", sort: "" };
  const list = (): Node => {
    const count = quiet(""), box = h("div", {}), none = g.entries.filter((e) => !g.blocks.some((b) => b.entry === e));
    const passes = (name: string, type: string, age: number, sort: string | undefined, more = "") => (!choice.type || choice.type === type) && (!choice.age || Number(choice.age) === age) && (!choice.sort || choice.sort === sort) && plain(`${name} ${more}`).includes(plain(choice.q.trim()));
    const show = () => {
      const mine = g.blocks.filter((b) => passes(b.name, b.type, b.age, b.entry?.sort, `${roleOf(g, b)[1]} ${b.kind?.id ?? ""} ${b.kind?.target ?? ""}`)).sort((a, b) => a.age - b.age || TYPES.indexOf(a.type as "home") - TYPES.indexOf(b.type as "home"));
      const free = none.filter((e) => passes(e.name, e.quarter.type, e.age, e.sort, e.target));
      count.textContent = plural(mine.length, "bloc");
      box.replaceChildren(
        mine.length ? blockTable(g, mine) : p("Aucun bloc avec ces choix."),
        ...free.length ? [title("Les autres dessins"), p("Le départ des quartiers, les seconds dessins d’un bloc, et ceux qu’aucune règle ne pose."), table(["", "Nom", "Type de bloc", "Quartier"], free.map((e: Entry): Row => ({ age: e.age, block: e.id, cells: [[entryPic(g, e)], [h("b", {}, e.name)], [sortCell(e.sort)], [TYPE_WORDS[e.quarter.type]]] })), "narrow")] : [],
      );
    };
    const pick = (key: "type" | "age" | "sort", all: string, options: [string, string][]) =>
      h("select", { attrs: { "aria-label": all }, onchange: (e: Event) => (choice[key] = (e.target as HTMLSelectElement).value, show()) }, h("option", { value: "" }, all), ...options.map(([value, text]) => h("option", { value, selected: choice[key] === value }, text)));
    const sorts = new Set(g.entries.map((e) => e.sort));
    const search = h("input", { type: "search", placeholder: "Chercher : nom, rôle…", value: choice.q, attrs: { "aria-label": "Chercher" }, oninput: (e: Event) => (choice.q = (e.target as HTMLInputElement).value, show()) });
    show();
    return page(
      h("div", { class: "picks" }, search, pick("type", "Tous les quartiers", TYPES.map((t) => [t, TYPE_WORDS[t]])), pick("age", "Tous les âges", g.ages.map((a) => [String(a), `Âge ${a}`])), pick("sort", "Tous les types de bloc", (Object.keys(SORTS) as Sort[]).filter((x) => sorts.has(x)).map((x) => [x, SORTS[x].name])), count),
      box,
    );
  };
  return { id: "blocs", name: "Tous les blocs", head: () => [h("h1", {}, "Tous les blocs")], tabs: [{ id: "blocs", name: "Tous les blocs", body: list }] };
}

export function pagesOf(g: Guide): Page[] {
  return [overview(g), ...g.ages.map((a) => agePage(g, a)), rulesPage(g), blocksPage(g), inventoriesPage(g)];
}
