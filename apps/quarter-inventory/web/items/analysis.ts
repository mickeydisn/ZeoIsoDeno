/**
 * Who makes each item and who uses it. The harvests, workshops, recipes, costs and researches come from the chain of the
 * engine (work/chain.ts); here is added what it leaves out: finds, villages, orders, goals, stages, roads. Pure.
 */
import { chain } from "@iso-engine/game/work/chain.ts";
import type { Rules, Stack } from "@iso-engine/game/types.ts";

export type LinkKind = "hand" | "build" | "recipe" | "research" | "village" | "order" | "goal" | "other";

/** One maker, user or asker. `ref` is the id of the building, recipe, research, village or goal. */
export interface Link {
  kind: LinkKind;
  label: string;
  ref?: string;
  /** What the maker takes; what the user gives back. */
  items: Stack[];
  /** Pieces asked for at once. */
  n?: number;
}

export interface ItemEntry {
  id: string;
  name: string;
  age: number;
  tool: boolean;
  made: Link[];
  used: Link[];
  /** The villages, orders and goals that wait for it. */
  asked: Link[];
}

export function itemsOf(rules: Rules, ages: ReadonlyMap<string, number>): ItemEntry[] {
  const found = chain(rules).items, builds = new Map(rules.builds.map((b) => [b.id, b])), recipes = new Map(rules.recipes.map((r) => [r.id, r]));
  const items = new Map(found.map((i): [string, ItemEntry] => [i.id, { id: i.id, name: i.name, age: ages.get(i.id) ?? 1, tool: i.tool, made: [], used: [], asked: [] }]));
  const add = (list: "made" | "used" | "asked", item: string | undefined, link: Omit<Link, "items"> & { items?: readonly Stack[] }) => {
    const e = items.get(item ?? ""), same = e?.[list].find((x) => x.kind === link.kind && x.label === link.label && (x.ref === link.ref || link.kind === "build"));
    if (e && !same) e[list].push({ ...link, items: [...link.items ?? []] });
  };

  for (const i of found) {
    for (const s of i.sources) {
      if (s.kind === "hand") add("made", i.id, { kind: "hand", label: s.label.includes(" · ") && !s.label.includes("vox_") ? `Récolte : ${s.label.split(" · ").slice(1).join(" · ")}` : s.label.includes("(à trouver)") ? s.label : "Récolte à la main" });
      else if (s.kind === "recipe") add("made", i.id, { kind: "recipe", label: s.label, ref: s.ref, items: recipes.get(s.ref!)?.in });
      else add("made", i.id, { kind: "build", label: s.label, ref: s.ref, items: s.kind === "workshop" ? builds.get(s.ref!)?.workshop?.in : [] });
    }
    for (const u of i.uses) {
      if (u.kind === "recipe") {
        const r = recipes.get(u.ref);
        add("used", i.id, { kind: "recipe", label: u.label, ref: u.ref, n: u.n, items: r ? [r.out] : [] });
      } else if (u.kind === "workshop") add("used", i.id, { kind: "build", label: u.label, ref: u.ref, n: u.n, items: builds.get(u.ref)?.workshop?.out });
      else if (u.kind === "build" && u.label.includes(" : ")) add("used", i.id, { kind: "build", label: u.label.split(" : ")[1], ref: u.ref, n: u.n }); // a block of a quarter: said once, whatever the quarters
      else add("used", i.id, { kind: u.kind === "unlock" ? "research" : builds.has(u.ref) ? "build" : "other", label: u.label, ref: u.ref, n: u.n });
    }
  }

  for (const u of rules.unlocks) for (const tool of u.effects.tools ?? []) add("made", tool, { kind: "research", label: u.name, ref: u.id });
  for (const i of rules.items) if (i.ground?.length) add("used", i.id, { kind: "other", label: "Travailler le terrain" });
  for (const h of rules.harvest) {
    if (h.tool) add("used", h.tool.item, { kind: "other", label: "Récolter plus vite" });
    if (h.find) add("made", h.find.id, { kind: "hand", label: "Trouvaille en récoltant" });
  }
  for (const p of rules.planets ?? []) for (const h of p.harvest ?? []) for (const s of [h.gives, h.also, h.find]) if (s) add("made", s.id, { kind: "hand", label: `Récolte : ${p.name}` });
  for (const b of rules.builds) {
    for (const s of b.salvage ?? []) add("made", s.id, { kind: "build", label: `Démonter : ${b.name}`, ref: b.id, n: s.n });
    for (const s of b.stages?.flatMap((x) => x.cost) ?? []) add("used", s.id, { kind: "build", label: b.name, ref: b.id });
    for (const s of b.herd?.buy ?? []) add("used", s.id, { kind: "build", label: b.name, ref: b.id });
  }
  for (const r of rules.relics ?? []) for (const s of r.gives ?? []) add("made", s.id, { kind: "other", label: "Trouvé sur la carte" });
  for (const b of rules.biomes ?? []) for (const s of b.gives) add("made", s.id, { kind: "other", label: "Apporté par les terres lointaines" });
  for (const v of rules.neighbours ?? []) {
    for (const x of v.exchanges) {
      add("made", x.give.id, { kind: "village", label: v.name, ref: v.id, items: [x.want] });
      add("asked", x.want.id, { kind: "village", label: v.name, ref: v.id, n: x.want.n, items: [x.give] });
    }
  }
  for (const s of rules.townLevels?.flatMap((t) => t.wants) ?? []) add("used", s.id, { kind: "other", label: "Faire grandir la ville" });
  for (const s of rules.levelCosts?.flatMap((l) => l.cost) ?? []) add("used", s.id, { kind: "other", label: "Monter le niveau d’un bâtiment" });
  for (const s of rules.links?.flatMap((l) => l.cost) ?? []) add("used", s.id, { kind: "other", label: "Relier les villes" });
  const roads = rules.settings;
  for (const p of Object.values(roads.pathKinds ?? {}) as { item?: string }[]) add("used", p.item, { kind: "other", label: "Poser des chemins" });
  for (const s of roads.carriers?.flatMap((c) => c.cost) ?? []) add("used", s.id, { kind: "other", label: "Équiper les porteurs" });
  for (const s of roads.highBridge?.cost ?? []) add("used", s.id, { kind: "other", label: "Construire un viaduc" });
  for (const s of [...roads.canal?.cost ?? [], ...roads.canal?.deep ?? []]) add("used", s.id, { kind: "other", label: "Creuser un canal" });
  for (const list of Object.values(roads.mono ?? {})) if (Array.isArray(list)) for (const s of list as Stack[]) add("used", s.id, { kind: "other", label: "Construire le monorail" });
  if (rules.travel) add("used", rules.travel.item, { kind: "other", label: "Voyager entre les mondes" });
  for (const o of rules.orders ?? []) add("asked", o.item, { kind: "order", label: `Commande de la capsule (âge ${o.age})`, ref: o.id });
  for (const o of rules.objectives) {
    const w = o.when;
    for (const item of w.type === "automated" ? w.items : "item" in w ? [w.item] : []) add("asked", item, { kind: "goal", label: o.text ?? o.id, ref: o.id });
  }
  return [...items.values()];
}

export const noMaker = (e: ItemEntry): boolean => !e.made.length;
/** Nothing is built, made or asked with it. */
export const noUse = (e: ItemEntry): boolean => !e.used.length && !e.asked.length && !e.tool;
