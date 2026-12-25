/**
 * The read-only card of one node: everything the panel shows about it, as data (node id -> Card). Pure.
 * The relations come from the edges of the graph (links.ts, one title per side of each field), the key
 * facts from the entry itself. Nothing raw: a value the card has no words for is not shown.
 */
import { FAUNA } from "@iso-engine/asset/isoLife/nature.ts";
import { mergePhases, type PhaseFiles } from "@iso-engine/game/phases.ts";
import { type BiomeBlock, harvestBlock, type PlanetRule, planetLines, type Places, shortList, spreadView } from "./biomes.ts";
import { type Assets, buildLinks, harvestLabels, harvestLinks, itemLinks, type Link, sheetLink } from "./assets.ts";
import type { Graph, GraphEdge, GraphNode } from "./graph.ts";
import { LINK_FIELDS, TYPE_LABEL } from "./links.ts";

type Obj = Record<string, unknown>;

export type Picture =
  | { kind: "item"; id: string }
  | { kind: "build"; id: string; building: string; age: number }
  | { kind: "plant"; sheet: string; label: string }
  | { kind: "type"; type: string };

export interface Rel {
  /** The node a click goes to; absent for a plain line. */
  id?: string;
  name: string;
  picture?: Picture;
  amount?: string;
  note?: string;
}

/** `inputs -> outputs`, where it is made. */
export interface Flow {
  id?: string;
  name?: string;
  inputs: Rel[];
  outputs: Rel[];
  seconds?: number;
  at?: Rel;
  needs?: Rel;
}

export interface Section {
  title: string;
  /** What its numbers mean. */
  note?: string;
  rows?: Rel[];
  /** The recipes of a section, drawn. */
  flows?: Flow[];
}

export interface Card {
  id: string;
  type: GraphNode["type"];
  typeLabel: string;
  key: string;
  age: number;
  ageName: string;
  title: string;
  description?: string;
  picture: Picture;
  facts: { label: string; value: string }[];
  flow?: Flow;
  sections: Section[];
  /** Where what is harvested is found, biome by biome. */
  biomes?: BiomeBlock;
  /** Where it is edited or drawn: first the Game Rules, then the asset apps. */
  links: Link[];
  files: string[];
}

export interface CardSource {
  graph: Graph;
  files: PhaseFiles;
  assets: Assets;
  /** Absent (maps not read): no biome is said. */
  places?: Places;
  /** The tiles are still being counted. */
  counting?: boolean;
}

/** Per field of LINK_FIELDS: the title on the card of the entry that holds it, and on the card of the other one. */
const TITLES: Record<string, [string, string]> = {
  "recipe.in": ["Inputs", "Used in recipes"],
  "recipe.out": ["Output", "Made by recipes"],
  "recipe.at": ["Made at", "Recipes made here"],
  "recipe.needs": ["Unlocked by", "Unlocks recipes"],
  "build.cost": ["Building cost", "Needed to build"],
  "build.workshop.in": ["Consumes", "Consumed by buildings"],
  "build.workshop.out": ["Produces", "Produced by buildings"],
  "build.extractor.item": ["Gathers", "Gathered by buildings"],
  "build.power.fuel.item": ["Burns as fuel", "Fuel of"],
  "build.planter.item": ["Plants", "Planted by"],
  "build.herd.buy": ["Price of a pair of animals", "Pays for animals of"],
  "build.salvage": ["Salvaged from it", "Salvaged from"],
  "build.stages.*.cost": ["Cost of all the stages", "Needed for monument stages"],
  "build.grows.kinds.*.cost": ["Cost of its parts", "Needed to grow buildings"],
  "build.grows.kinds.*.gives.work.build": ["Its parts work as", "Grown as a part of"],
  "build.grows.kinds.*.unlock": ["Parts waiting for research", "Opens parts of"],
  "build.near.of": ["Must stand near", "Must be near it"],
  "build.planet": ["On the planet", "Buildings there"],
  "unlock.cost": ["Research cost", "Spent on research"],
  "unlock.needs": ["Prerequisites", "Leads to"],
  "unlock.effects.builds": ["Unlocks buildings", "Unlocked by"],
  "unlock.effects.ores": ["Unlocks ores", "Unlocked by"],
  "unlock.auto.item": ["Given by itself after producing", "Triggers research"],
  "objective.next": ["Next objective", "Previous objective"],
  "objective.when.build": ["About", "In objectives"],
  "objective.when.item": ["About", "In objectives"],
  "objective.when.items": ["About", "In objectives"],
  "objective.when.recipe": ["About", "In objectives"],
  "objective.when.unlock": ["About", "In objectives"],
  "objective.when.n": ["About", "Goal of objectives"],
  "objective.planet": ["On the planet", "Objectives there"],
  "harvest.gives": ["Gives", "Harvested from"],
  "harvest.bonus.id": ["Also gives, after research", "Harvested from"],
  "harvest.find.id": ["Now and then", "Harvested from"],
  "harvest.also.id": ["Also holds", "Harvested from"],
  "harvest.tool.item": ["Faster with", "Tool for"],
  "neighbour.wants": ["Wants", "Wanted by neighbours"],
  "neighbour.gives": ["Gives in exchange", "Traded by neighbours"],
  "neighbour.biome": ["Lives in", "Neighbours living there"],
  "relic.gives": ["Found there", "Found in relics"],
  "part.item": ["Found broken", "Capsule part"],
  "part.fixed": ["Once repaired", "Capsule part, repaired"],
  "biome.gives": ["A town there gets", "Town yield by biome"],
  "order.item": ["Asks for", "Asked by orders"],
  "order.plans": ["Suggested research", "Suggested by orders"],
  "planet.harvest.*.gives": ["Found on this planet", "Found on planets"],
  "link.cost": ["Cost per tile", "Needed by transport links"],
  "link.needs": ["Unlocked by", "Unlocks transport"],
};

/** The sections in the order they are read: where it comes from, what it takes, what it is used for. */
const ORDER = [
  "Unlocked by", "Prerequisites", "Made at", "On the planet", "Must stand near", "Lives in",
  "Previous objective", "About", "Next objective",
  "Building cost", "Research cost", "Cost per tile", "Made by recipes", "Harvested from", "Gathered by buildings", "Produced by buildings",
  "Recipes made here", "Gathers", "Consumes", "Produces", "Plants", "Burns as fuel",
];

export const ROLE_LABEL: Record<string, string> = {
  table: "Workbench", fire: "Fire", home: "Hut", house: "House", depot: "Depot", post: "Gathering post", workshop: "Workshop",
  relay: "Carriers' relay", school: "School", nursery: "Nursery", totem: "Totem", decor: "Decoration", launchpad: "Launch pad", other: "Other",
};

const obj = (v: unknown): Obj | undefined => (v && typeof v === "object" && !Array.isArray(v) ? v as Obj : undefined);
const num = (n: unknown): string => (typeof n === "number" ? String(Math.round(n * 100) / 100) : "?");
const seconds = (s: number): string => (s >= 120 && s % 60 === 0 ? `${s / 60} min` : `${num(s)} s`);
const percent = (share: unknown): string => `${Math.round(Number(share) * 100)} %`;
const plural = (n: unknown, word: string): string => `${num(n)} ${word}${n === 1 ? "" : "s"}`;

/** A picture for a node, whatever its type. */
export function pictureOf(src: CardSource, n: GraphNode): Picture {
  const e = n.entry;
  if (n.type === "item") return { kind: "item", id: n.key };
  if (n.type === "recipe" && obj(e.out)?.id) return { kind: "item", id: String(obj(e.out)!.id) };
  if (n.type === "order" && e.item) return { kind: "item", id: String(e.item) };
  if (n.type === "part" && e.item) return { kind: "item", id: String(e.item) };
  if (n.type === "build" && e.building) return { kind: "build", id: n.key, building: String(e.building), age: n.age };
  if (n.type === "harvest") {
    const [label] = harvestLabels(src.assets, String(e.sheet), e.label);
    if (label) return { kind: "plant", sheet: String(e.sheet), label };
    const beast = FAUNA[String(e.label)];
    if (beast && src.assets.has(`life_${beast}`)) return { kind: "plant", sheet: `life_${beast}`, label: `${beast}_stand` };
  }
  return { kind: "type", type: n.type };
}

/** The French name of a node, from the data. */
export function nameOf(n: GraphNode): string {
  if (typeof n.entry.name === "string" && n.entry.name) return n.entry.name;
  if ((n.type === "objective" || n.type === "order") && typeof n.entry.text === "string") return n.entry.text;
  return n.label;
}

function rel(src: CardSource, id: string, amount?: number, note?: string): Rel {
  const n = src.graph.byId.get(id);
  if (!n) return { name: id.replace(/^\w+:/, ""), note: "missing" };
  const out: Rel = { id, name: nameOf(n), picture: pictureOf(src, n) };
  if (amount !== undefined) out.amount = `×${amount}`;
  if (note) out.note = note;
  return out;
}

const stacks = (src: CardSource, list: unknown): Rel[] =>
  (Array.isArray(list) ? list as Obj[] : []).map((s) => rel(src, `item:${s.id}`, typeof s.n === "number" ? s.n : undefined));

/** What a recipe takes and makes, where, and the research it waits for. */
export function flowOf(src: CardSource, n: GraphNode): Flow {
  const e = n.entry;
  const shop = n.type === "build" ? obj(e.workshop) : undefined;
  if (shop) {
    const flow: Flow = { id: n.id, name: nameOf(n), inputs: stacks(src, shop.in), outputs: stacks(src, shop.out) };
    if (typeof shop.seconds === "number") flow.seconds = shop.seconds;
    return flow;
  }
  const flow: Flow = { id: n.id, name: nameOf(n), inputs: stacks(src, e.in), outputs: stacks(src, e.out ? [e.out] : []) };
  if (typeof e.seconds === "number") flow.seconds = e.seconds;
  if (e.at) flow.at = e.at === "hand" ? { name: "By hand" } : rel(src, `build:${e.at}`);
  if (e.needs) flow.needs = rel(src, `unlock:${e.needs}`);
  return flow;
}

/** The condition of an objective (or of a research given by itself), as a sentence. */
export function conditionText(c: unknown, name: (type: string, key: string) => string): string {
  const w = obj(c);
  if (!w) return "No condition";
  const item = () => name("item", String(w.item)), build = () => name("build", String(w.build));
  const items = () => (Array.isArray(w.items) ? w.items : []).map((i) => name("item", String(i))).join(", ");
  switch (w.type) {
    case "produced":
      return `Produce ${num(w.n)} ${item()}`;
    case "crafted":
      return `Craft the recipe ${name("recipe", String(w.recipe))} ${plural(w.n, "time")}`;
    case "built":
      return `Build ${num(w.n)} ${build()}`;
    case "population":
      return `Reach ${plural(w.n, "citizen")}`;
    case "employed":
      return `Have ${plural(w.n, "citizen")} at work`;
    case "unlocked":
      return `Finish the research ${name("unlock", String(w.unlock))}`;
    case "seen":
      return `Find ${item()} on the map`;
    case "age":
      return `Reach age ${num(w.n)}`;
    case "salvaged":
      return `Salvage ${build()}`;
    case "stage":
      return `Finish ${plural(w.n, "stage")} of ${build()}`;
    case "canal":
      return `Dig ${plural(w.n, "tile")} of canal`;
    case "highBridge":
      return `Build a high bridge over ${plural(w.n, "tile")} of water`;
    case "flags":
      return `Plant beacons on ${plural(w.n, "other world")}`;
    case "viaductTrain":
      return "Make a train cross the viaduct";
    case "rate":
      return `Produce ${num(w.perMin)} ${item()} a minute`;
    case "automated":
      return `Have ${items()} brought in automatically, ${num(w.perMin)} a minute`;
    default:
      return "A condition this page has no words for";
  }
}

function facts(src: CardSource, n: GraphNode, game: Obj): Card["facts"] {
  const e = n.entry, out: Card["facts"] = [];
  const add = (label: string, value: string | false | undefined) => value && out.push({ label, value });
  const has = (k: string) => typeof e[k] === "number";
  const name = (type: string, key: string) => {
    const t = src.graph.byId.get(`${type}:${key}`);
    return t ? nameOf(t) : key;
  };
  switch (n.type) {
    case "item": {
      add("Stack", has("stack") && `${num(e.stack)} per bag slot`);
      const use = obj(e.use);
      add("Tool", use ? `${use.family}, tier ${num(use.tier)}, ${num(use.speed)}× faster` : e.tool === true && "yes");
      add("Food", ((obj(game.settings)?.foods as unknown[]) ?? []).includes(n.key) && "citizens eat it");
      break;
    }
    case "recipe":
      add("Time", has("seconds") && seconds(e.seconds as number));
      add("Per minute", (e.seconds as number) > 0 && num(((obj(e.out)?.n as number) ?? 1) * 60 / (e.seconds as number)));
      add("Optional", e.optional === true && "not needed to finish the game");
      break;
    case "build": {
      add("Category", ROLE_LABEL[String(e.role)]);
      add("Building time", has("seconds") && seconds(e.seconds as number));
      add("Workers", has("places") && plural(e.places, "place"));
      add("Carriers", has("porters") && plural(e.porters, "carrier"));
      add("Houses", has("houses") && plural(e.houses, "citizen"));
      add("Stores", has("capacity") && plural(e.capacity, "piece"));
      add("Limit", has("max") && `at most ${num(e.max)}`);
      add("Appeal", has("appeal") && `+${num(e.appeal)} % (new citizens come sooner)`);
      const x = obj(e.extractor);
      if (x) {
        add("Gathers", `${num(x.perMin)} ${name("item", String(x.item))} a minute`);
        add("Needs nearby", `${plural(x.need, "plant")} of ${name("item", String(x.item))} within ${num(x.radius)} tiles`);
        add("Regrowth", typeof x.regrowPerMin === "number" && `${num(x.regrowPerMin)} a minute once all is taken`);
        add("Worked out", typeof x.restPerMin === "number" && `still ${num(x.restPerMin)} a minute`);
      }
      const w = obj(e.workshop);
      if (w) {
        add("Cycle", seconds(w.seconds as number));
        add("Holds", `${num(w.inCap)} of each input, ${num(w.outCap)} made`);
      }
      const grows = obj(e.grows);
      add("Grows", grows && `by parts ordered by the player, at most ${num(grows.max)}, up to ${num(grows.reach)} tiles away`);
      const names = new Map((Array.isArray(grows?.kinds) ? grows.kinds as Obj[] : []).map((k) => [String(k.id), String(k.name)]));
      for (const t of (Array.isArray(grows?.tiers) ? grows.tiers : []) as Obj[]) {
        add(`Up to ${num(t.upTo)} parts`, Object.entries(obj(t.most) ?? {}).map(([id, n]) => `${names.get(id) ?? id} ${n === 0 ? "later" : `at most ${num(n)}`}`).concat(t.working !== undefined ? [`working parts at most ${num(t.working)}`] : []).join(", ") || "no limit");
      }
      const p = obj(e.planter);
      add("Planting", p && `${num(p.perMin)} a minute within ${num(p.radius)} tiles, grown in ${seconds(Number(p.grow))}`);
      const herd = obj(e.herd);
      add("Herd", herd && `${herd.name}, at most ${num(herd.max)}; a wild one within ${num(herd.radius)} tiles`);
      const haul = obj(e.haul);
      add("Hauls", haul && `within ${num(haul.radius)} tiles`);
      const power = obj(e.power);
      if (power) {
        add("Power", [power.gives ? `gives ${num(power.gives)}` : "", power.needs ? `needs ${num(power.needs)}` : ""].filter(Boolean).join(", ") + ` (${power.grid})`);
        const fuel = obj(power.fuel);
        add("Fuel", fuel && `${num(fuel.perMin)} ${name("item", String(fuel.item))} a minute`);
        add("Sun", power.sun === true && "works with daylight");
      }
      const radius = (k: string) => obj(e[k]) && `${num(obj(e[k])!.radius)} tiles`;
      add("Light at night", radius("light"));
      add("Power pole", radius("pole"));
      add("Near", obj(e.near) && `${name("build", String(obj(e.near)!.of))} within ${num(obj(e.near)!.radius)} tiles`);
      const aura = obj(e.aura);
      add("Aura", aura && `work ${percent(aura.bonus)} faster within ${num(aura.radius)} tiles`);
      const boost = obj(e.boost);
      add("Boost", boost && `workshops ${percent(boost.bonus)} faster within ${num(boost.radius)} tiles`);
      add("Rite", obj(e.rite) && `every ${seconds(Number(obj(e.rite)!.every))}`);
      add("School", obj(e.school) && `teaches, ${seconds(Number(obj(e.school)!.seconds))} a lesson`);
      add("Water", e.needWater === true && "only beside water");
      add("Ages the camp", has("ageUp") && `opens age ${num(e.ageUp)}`);
      add("Shop", typeof e.shop === "string" && e.shop);
      add("Feast", has("fete") && `${num(e.fete)} points`);
      add("Trade", e.trader === true && "trades with the neighbours");
      add("Scouting", obj(e.scout) && plural(obj(e.scout)!.areas, "area"));
      add("Machine", e.arm === true ? "moves pieces from the tile behind to the tile in front" : e.robots === true && "its carriers are robots");
      break;
    }
    case "unlock":
      add("Research time", has("seconds") && seconds(e.seconds as number));
      add("From age", has("age") && num(e.age));
      add("Given by itself", obj(e.auto) && conditionText(e.auto, name));
      {
        const f = obj(e.effects) ?? {};
        add("Carrier load", typeof f.carry === "number" && `${num(f.carry)} pieces`);
        add("Bag", typeof f.bag === "number" && `${num(f.bag)} slots`);
        add("Walking", typeof f.walk === "number" && `${percent(f.walk)} faster`);
        add("Posts", typeof f.posts === "number" && `${percent(f.posts)} faster`);
        add("Homes", typeof f.houses === "number" && `+${num(f.houses)} citizen each`);
        add("Bridges", typeof f.bridge === "number" && `${num(f.bridge)} wood per tile of water`);
        add("Longest bridge", typeof f.bridgeMax === "number" && `${num(f.bridgeMax)} tiles`);
        add("Builders", typeof f.builders === "number" && `${num(f.builders)}× faster`);
        add("Fed village", obj(f.fed) && `one ${name("item", String(obj(f.fed)!.item))} a meal: ${percent(obj(f.fed)!.bonus)} faster`);
        add("Towns", f.towns === true && "second towns may be founded");
        add("Quarter plan", f.stamp === true && "copy buildings and their paths");
      }
      break;
    case "objective":
      add("Condition", conditionText(e.when, name));
      add("Line", e.line === "minute" ? "Short goal" : e.line === "long" ? "Long goal" : e.line === "phase" && "Age goal");
      break;
    case "harvest": {
      add("By hand", has("hits") && plural(e.hits, "gesture"));
      add("Grows back", e.regrow === null ? "never" : has("regrow") && `after ${seconds(e.regrow as number)}`);
      add("Wild plants", e.wild === null && "never grow back");
      const tool = obj(e.tool);
      add("With a tool", tool && `${num(tool.speed)}× faster${tool.tier ? `, tier ${num(tool.tier)} or more` : ""}`);
      const find = obj(e.find);
      add("Surprise", find && `one plant in ${num(find.every)}`);
      add("Nothing to take", e.gives === null && "scenery only");
      break;
    }
    case "neighbour":
    case "relic":
    case "part":
      add("Distance", Array.isArray(e.distance) && `${e.distance.join(" to ")} areas away`);
      add("Trust", has("trust") && num(e.trust));
      add("Kind", typeof e.kind === "string" && e.kind);
      break;
    case "biome":
      add("Home", e.home === true && "the land of the first camp");
      break;
    case "order":
      add("Rate", has("perMin") && `${num(e.perMin)} a minute`);
      add("For", has("seconds") && seconds(e.seconds as number));
      break;
    case "planet":
      add("Rain", e.noRain === true && "never");
      add("Nights", e.coldNights === true && "cold");
      add("Map", typeof e.map === "string" && e.map);
      break;
    case "link":
      add("Load", has("load") && plural(e.load, "piece"));
      add("Trip", has("tripSeconds") && seconds(e.tripSeconds as number));
      add("On water", e.water === true && "yes");
      break;
  }
  return out;
}

/** The relations of a node: its edges, under the title of their field and side. */
function relations(src: CardSource, n: GraphNode): Section[] {
  const by = new Map<string, Map<string, Rel>>();
  const put = (title: string, r: Rel) => {
    const rows = by.get(title) ?? by.set(title, new Map()).get(title)!;
    const old = rows.get(r.id ?? r.name);
    // the same entry twice (several stages): the amounts add up
    if (old?.amount && r.amount) old.amount = `×${Number(old.amount.slice(1)) + Number(r.amount.slice(1))}`;
    else if (!old) rows.set(r.id ?? r.name, r);
  };
  const note = (e: GraphEdge, path: string, owner: GraphNode): string | undefined => {
    const x = obj(owner.entry.extractor);
    if (path === "extractor.item" && x) return `${num(x.perMin)}/min`;
    const f = obj(owner.entry.find);
    if (path === "find.id" && f) return `1 in ${num(f.every)}`;
    if (e.kind === "tool") return obj(owner.entry.tool)?.tier ? `tier ${num(obj(owner.entry.tool)!.tier)}+` : undefined;
    return undefined;
  };
  for (const e of src.graph.edges) {
    if (e.field < 0 || (e.from !== n.id && e.to !== n.id)) continue;
    const f = LINK_FIELDS[e.field];
    const own = e.owner === n.id;
    const other = e.from === n.id ? e.to : e.from;
    // a planet's veins of several sizes: their sum would say nothing
    const amount = f.path === "planet.harvest.*.gives" || f.path === "harvest.*.gives" ? undefined : e.n;
    put(TITLES[`${f.owner}.${f.path}`][own ? 0 : 1], rel(src, other, amount, note(e, f.path, src.graph.byId.get(e.owner)!)));
  }
  const rank = (t: string) => (ORDER.indexOf(t) + 1) || ORDER.length + 1;
  return [...by].map(([title, rows]) => ({ title, rows: [...rows.values()] })).sort((a, b) => rank(a.title) - rank(b.title));
}

/** What no link of the graph says: monument stages, the lists of the game that name an item. */
function extras(src: CardSource, n: GraphNode, game: Obj): Section[] {
  const out: Section[] = [];
  if (n.type === "build" && Array.isArray(n.entry.stages)) {
    (n.entry.stages as Obj[]).forEach((s, i) => out.push({ title: `Stage ${i + 1}: ${s.name}`, rows: stacks(src, s.cost) }));
  }
  // a growing building: each kind of part is drawn like a recipe of its own
  const kinds = n.type === "build" ? obj(n.entry.grows)?.kinds : undefined;
  if (Array.isArray(kinds) && kinds.length) {
    const flows = (kinds as Obj[]).map((k): Flow => {
      const gives = obj(k.gives);
      const work = obj(gives?.work);
      const more = work ? [work.radius ? `+${num(work.radius)} tiles of reach` : "", work.speed ? `${percent(work.speed)} faster` : ""].filter(Boolean).join(", ") : "";
      const note = [gives?.workers ? `+${num(gives.workers)} worker for the building` : "", typeof k.dearer === "number" && k.dearer > 0 ? `each further one ${percent(k.dearer)} dearer` : "", work ? `works as ${nameOf(src.graph.byId.get(`build:${work.build}`)!)}${more ? `; each further one ${more}` : ""}` : "", gives?.beds ? `+${num(gives.beds)} beds` : "", gives?.capacity ? `+${num(gives.capacity)} pieces stored` : ""].filter(Boolean).join(", ");
      const flow: Flow = { id: n.id, name: String(k.name), inputs: stacks(src, k.cost), outputs: [{ name: `1 ${k.name}`, ...(note ? { note } : {}) }] };
      if (typeof k.seconds === "number") flow.seconds = k.seconds;
      if (k.unlock) flow.needs = rel(src, `unlock:${k.unlock}`);
      return flow;
    });
    out.push({ title: "Parts it can grow", flows });
  }
  if (n.type === "item") {
    const rows: Rel[] = [];
    const need = (list: unknown, what: string) => {
      for (const s of (Array.isArray(list) ? list : []) as Obj[]) if (s.id === n.key) rows.push({ name: what, amount: typeof s.n === "number" ? `×${s.n}` : undefined });
    };
    need(obj(game.launch)?.needs, "Rocket launch");
    for (const t of (game.townLevels ?? []) as Obj[]) need(t.wants, `Second town, level ${t.id}`);
    for (const l of (game.levelCosts ?? []) as Obj[]) need(l.cost, `Building upgrade to level ${l.id}`);
    for (const k of Object.values(obj(obj(game.settings)?.pathKinds) ?? {}) as Obj[]) {
      if (k.item === n.key) rows.push({ name: `Path: ${k.name ?? "trail"}`, amount: `×${k.n ?? 1}`, note: "per tile" });
    }
    if (rows.length) out.push({ title: "Also needed for", rows });
  }
  if (n.type === "age") {
    const members = src.graph.nodes.filter((m) => m.age === n.age && m.type !== "age");
    for (const type of ["unlock", "build", "recipe", "item", "objective", "order", "neighbour", "relic", "part", "biome", "planet", "link", "harvest"] as const) {
      const rows = members.filter((m) => m.type === type).map((m) => rel(src, m.id));
      if (rows.length) out.push({ title: `${TYPE_LABEL[type]} (${rows.length})`, rows });
    }
    const ages = src.graph.nodes.filter((m) => m.type === "age").sort((a, b) => a.age - b.age);
    const at = ages.findIndex((a) => a.id === n.id);
    if (ages[at - 1]) out.unshift({ title: "Previous age", rows: [rel(src, ages[at - 1].id)] });
    if (ages[at + 1]) out.splice(at > 0 ? 1 : 0, 0, { title: "Next age", rows: [rel(src, ages[at + 1].id)] });
  }
  return out;
}

const TOWN = ["A town there gets", "Town yield by biome"];

/**
 * `biomes[].gives` (towns.ts): pieces a minute a town founded in the biome makes at level 1, times the
 * level's `mult`. On a harvest card: the yields of what it gives.
 */
function townYields(src: CardSource, n: GraphNode, game: Obj, sections: Section[]): Section[] {
  const levels = ((game.townLevels ?? []) as { id: number; mult: number }[]).filter((l) => l.mult !== 1);
  const note = "Pieces a minute a town founded in that biome makes by itself at level 1" +
    (levels.length ? ` (${levels.map((l) => `×${l.mult} at level ${l.id}`).join(", ")})` : "") +
    ", until its stock is full. These are the lands towns are founded in, not the map's biomes, and not the harvest.";
  const perMinute = (s: Section): Section => ({
    ...s,
    note,
    rows: s.rows!.map((r) => ({ ...r, amount: `${(r.amount ?? "×0").slice(1)}/min` })).sort((a, b) => parseFloat(b.amount) - parseFloat(a.amount)),
  });
  const out = sections.map((s) => (TOWN.includes(s.title) ? perMinute(s) : s));
  if (n.type !== "harvest") return out;
  const ids = [n.entry.gives, n.entry.also].flatMap((g) => (obj(g)?.id ? [String(obj(g)!.id)] : []));
  for (const id of ids) {
    const rows = ((game.biomes ?? []) as { id: string; name: string; gives: { id: string; n: number }[] }[])
      .flatMap((b) => b.gives.filter((g) => g.id === id).map((g) => ({ ...rel(src, `biome:${b.id}`), amount: `×${g.n}` })));
    if (!rows.length) continue;
    const item = src.graph.byId.get(`item:${id}`);
    out.push(perMinute({ title: ids.length > 1 ? `Town yield by biome: ${item ? nameOf(item) : id}` : TOWN[1], rows }));
  }
  return out;
}

/** A recipe in a section is drawn: what goes in, what comes out, where. */
const DRAWN = new Set(["Made by recipes", "Used in recipes", "Recipes made here"]);

function links(src: CardSource, n: GraphNode): Link[] {
  const list = { age: "ages", item: "items", recipe: "recipes", build: "builds", unlock: "unlocks", objective: "objectives", harvest: "harvest",
    neighbour: "neighbours", relic: "relics", part: "parts", biome: "biomes", order: "orders", planet: "planets", link: "links" }[n.type];
  const out: Link[] = n.files.map((file, i) => ({
    app: "Game Rules",
    text: i ? `Completed in ${file}` : "Edit in Game rules",
    href: `/game-rules/#${file}/${list}/${encodeURIComponent(n.key)}`,
  }));
  const e = n.entry;
  if (n.type === "item") out.push(...itemLinks(src.assets, n.key));
  if (n.type === "recipe" && obj(e.out)?.id) out.push(...itemLinks(src.assets, String(obj(e.out)!.id)));
  if (n.type === "build") out.push(...buildLinks(src.assets, { id: n.key, building: String(e.building ?? "") }));
  if (n.type === "harvest") {
    out.push(...harvestLinks(src.assets, String(e.sheet), e.label));
    for (const w of e.sheet === "Faune" ? [] : src.places?.worlds ?? []) {
      out.push({ app: "Map Generator", text: `Biomes of ${w.map} (${w.name})`, href: `/generator-map/#${encodeURIComponent(w.map)}` });
    }
  }
  if (n.type === "planet") {
    if (typeof e.map === "string") out.push({ app: "Map Generator", text: `Map ${e.map}`, href: `/generator-map/#${encodeURIComponent(e.map)}` });
    const seen = new Set<string>();
    for (const h of (Array.isArray(e.harvest) ? e.harvest : []) as Obj[]) {
      if (seen.has(String(h.sheet))) continue;
      seen.add(String(h.sheet));
      out.push(...harvestLinks(src.assets, String(h.sheet), h.label));
    }
  }
  if (n.type === "link" && e.water === true) out.push(...sheetLink(src.assets, "life_veh_peniche", "Barge sheet"));
  return out;
}

const merged = new WeakMap<PhaseFiles, Obj>();

/** Where the harvest of this card is found: the whole story of a rule, short lines for an item and a planet. */
function biomesOf(src: CardSource, n: GraphNode, game: Obj): BiomeBlock | undefined {
  const places = src.places;
  if (!places) {
    const wants = n.type === "harvest" && src.counting;
    return wants ? { title: "Biomes", rows: [], elsewhere: [], notes: ["Counting the tiles of the maps…"], warnings: [] } : undefined;
  }
  const itemName = (id: string) => {
    const t = src.graph.byId.get(`item:${id}`);
    return t ? nameOf(t) : id;
  };
  const block = (title: string, elsewhere: BiomeBlock["elsewhere"]): BiomeBlock | undefined =>
    elsewhere.length ? { title, rows: [], elsewhere, notes: [], warnings: [] } : undefined;
  const planets = (game.planets ?? []) as { id: string; name: string; harvest?: PlanetRule["rule"][] }[];
  const own = planets.flatMap((planet) => (planet.harvest ?? []).map((rule) => ({ planet, rule })));
  if (n.type === "harvest") {
    const rule = places.rule(String(n.entry.sheet), n.entry.label);
    return rule && harvestBlock(places, rule, itemName);
  }
  if (n.type === "planet") return block("Biomes of its own harvest", planetLines(places, own.filter((r) => r.planet.id === n.key), (r) => itemName(r.rule.gives?.id ?? "")));
  if (n.type !== "item") return;
  // the home rules that give it, as `places` holds them (a rule is known by itself, not by its text)
  const lines = ((game.harvest ?? []) as PlanetRule["rule"][]).flatMap((r) => {
    const rule = places.rule(r.sheet, r.label);
    if (!rule || (rule.gives?.id !== n.key && rule.also?.id !== n.key)) return [];
    const node = src.graph.byId.get(`harvest:${r.sheet}/${r.label ?? ""}`), p = places.of(rule);
    const all = spreadView(p.total, places.worlds.find((w) => w.id === "home")?.spread.lands ?? 1);
    const head = p.placed ? "placed by the game" : shortList(p.total);
    return [{ name: node ? nameOf(node) : r.label ?? r.sheet, spread: { ...all, head, none: !p.placed && all.none } }];
  });
  const there = planetLines(places, own.filter((r) => r.rule.gives?.id === n.key), (r) => r.planet.name);
  return block("Where it is found", [...lines, ...there]);
}

/** The card of the node `id`, or null when there is no such node. */
export function buildCard(src: CardSource, id: string): Card | null {
  const n = src.graph.byId.get(id);
  if (!n) return null;
  const game = merged.get(src.files) ?? merged.set(src.files, mergePhases(src.files).value as Obj).get(src.files)!;
  const title = n.type === "objective" || n.type === "order" ? `${TYPE_LABEL[n.type]} ${n.key}` : nameOf(n);
  const description = typeof n.entry.text === "string" ? n.entry.text : n.type === "item" ? obj(game.texts)?.[`item_use_${n.key}`] as string | undefined : undefined;
  const sections = townYields(src, n, game, [...relations(src, n), ...extras(src, n, game)]);
  for (const s of sections) {
    if (!DRAWN.has(s.title) && !(s.title === "Produced by buildings" && n.type === "item")) continue;
    s.flows = s.rows!.map((r) => flowOf(src, src.graph.byId.get(r.id!)!));
    delete s.rows;
  }
  // a workshop is a recipe of its own: drawn like one, on its card and on the cards of what it makes
  const flow = n.type === "recipe" || (n.type === "build" && (obj(n.entry.workshop)?.out as unknown[] | undefined)?.length) ? flowOf(src, n) : undefined;
  const inFlow = n.type === "recipe" ? ["Inputs", "Output", "Made at"] : ["Consumes", "Produces"];
  const biomes = biomesOf(src, n, game);
  return {
    id,
    type: n.type,
    typeLabel: TYPE_LABEL[n.type],
    key: n.key,
    age: n.age,
    ageName: src.graph.byId.get(`age:${n.age}`)?.label ?? `Age ${n.age}`,
    title,
    ...(description ? { description } : {}),
    picture: pictureOf(src, n),
    facts: facts(src, n, game),
    ...(flow ? { flow } : {}),
    // the flow already draws what goes in and out
    sections: flow ? sections.filter((s) => !inFlow.includes(s.title)) : sections,
    links: links(src, n),
    ...(biomes ? { biomes } : {}),
    files: n.files,
  };
}
