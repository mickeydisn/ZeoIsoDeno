/**
 * La chaîne de production : qui fabrique quoi, combien par minute, et ce qui cloche.
 *
 *   chain(rules)         -> les objets avec leurs sources et leurs usages, les rapports
 *                           (« 1 cordier = 3 cueilleurs »), le porteur, le coût en ressources brutes
 *   balanceIssues(rules) -> les avertissements d'équilibre (ils ne bloquent rien)
 *   rawCost(rules, pile) -> une liste d'objets dépliée en ressources brutes
 *
 * Pur : il ne lit que les règles. Il ne change aucun champ de types.ts : un champ qu'il ne
 * connaît pas est simplement ignoré.
 */
import type { BuildDef, Rules, Stack } from "../types.ts";

/** Combien de pièces par minute, arrondi au dixième. */
const r1 = (n: number) => Math.round(n * 10) / 10;

export type SourceKind = "hand" | "post" | "workshop" | "recipe";
export type UseKind = "workshop" | "recipe" | "build" | "unlock";

/** Ce qui fabrique un objet. */
export interface Source {
  kind: SourceKind;
  /** Nom lisible : « Arbres », « Cueilleur de bois »... */
  label: string;
  /** Pièces par minute (pour une recette à la main : sans compter la marche). */
  perMin: number;
  /** L'id du bâtiment ou de la recette, s'il y en a un. */
  ref?: string;
  /** Pour la main : l'objet est coupé plus vite avec cet outil. */
  note?: string;
}

/** Ce qui utilise un objet. */
export interface Use {
  kind: UseKind;
  label: string;
  /** Pièces utilisées par minute (atelier ou recette), sinon null. */
  perMin: number | null;
  /** Pièces utilisées en une fois (coût d'un bâtiment, d'une recherche, d'une recette). */
  n: number;
  ref: string;
}

export interface ItemChain {
  id: string;
  name: string;
  tool: boolean;
  sources: Source[];
  uses: Use[];
  /** brut : on le prend dans le monde ; transformé : un atelier ou une recette le fait et on s'en sert ; final : personne ne s'en sert. */
  level: "raw" | "made" | "final";
}

/** « Un atelier a besoin de X par minute : il faut tant de producteurs. » */
export interface Ratio {
  workshop: string;
  workshopName: string;
  item: string;
  needPerMin: number;
  /** Le meilleur producteur de cet objet. */
  supplier: string;
  supplierPerMin: number;
  /** Nombre exact de producteurs, puis arrondi au-dessus. */
  exact: number;
  count: number;
  /** vrai si le producteur est un poste (et non la main). */
  fromPost: boolean;
}

export interface CarrierRow {
  distance: number;
  perMin: number;
}

export interface CostRow {
  id: string;
  name: string;
  /** Le coût écrit dans les règles. */
  cost: Stack[];
  /** Le même coût déplié en ressources brutes. */
  raw: Stack[];
}

export interface ChainResult {
  items: ItemChain[];
  ratios: Ratio[];
  carrier: CarrierRow[];
  builds: CostRow[];
  unlocks: CostRow[];
}

export interface BalanceIssue {
  /** Un code court, stable : « post_faible », « jamais_produit »... */
  code: string;
  /** La phrase pour Gaïlen. */
  text: string;
  /** La fiche à ouvrir. */
  section: "items" | "builds" | "unlocks";
  id: string;
}

// ---------- débits ----------

/** Pièces par minute à la main sur une plante : gives.n × 60 / (coups × secondes du geste). */
export function handRate(gives: Stack, hits: number, gestureSeconds: number, speed = 1): number {
  const gestures = Math.max(1, hits / speed);
  return Math.round((gives.n * 60 * 100) / (gestures * gestureSeconds)) / 100;
}

/** Pièces par minute d'un porteur, à `d` cases : carry × 60 / (2 × d / vitesse + dépôt). */
export function carrierRate(carry: number, speed: number, dropSeconds: number, d: number): number {
  return (carry * 60) / ((2 * d) / speed + dropSeconds);
}

const outs = (b: BuildDef) => (b.workshop ? (Array.isArray(b.workshop.out) ? b.workshop.out : [b.workshop.out as unknown as Stack]) : []);
const ins = (b: BuildDef) => (b.workshop ? (b.workshop.in ?? []) : []);

/** The builds of the rules file: not those made for the worked tables (tableWork.ts). */
const written = (rules: Rules) => rules.builds.filter((b) => !b.tableOf);
const nameOf = (rules: Rules, id: string) => rules.items.find((i) => i.id === id)?.name ?? id;

/** Les recettes ou ateliers qui font `item`, pour déplier un coût. */
function makers(rules: Rules, item: string): { in: Stack[]; n: number }[] {
  const out: { in: Stack[]; n: number }[] = [];
  for (const r of rules.recipes) if (r.out?.id === item) out.push({ in: r.in ?? [], n: r.out.n });
  for (const b of written(rules)) {
    for (const o of outs(b)) if (o.id === item) out.push({ in: ins(b), n: o.n });
  }
  return out;
}

/** Déplie une pile d'objets en ressources brutes (celles qu'aucune recette ne fait). */
export function rawCost(rules: Rules, stacks: Stack[]): Stack[] {
  const total = new Map<string, number>();
  const walk = (id: string, n: number, depth: number) => {
    const m = depth < 8 ? makers(rules, id)[0] : undefined;
    if (!m || m.n <= 0) return void total.set(id, (total.get(id) ?? 0) + n);
    for (const s of m.in) walk(s.id, (s.n * n) / m.n, depth + 1);
  };
  for (const s of stacks ?? []) walk(s.id, s.n, 0);
  return [...total].map(([id, n]) => ({ id, n: Math.ceil(n - 1e-9) }));
}

// ---------- la chaîne ----------

export function chain(rules: Rules): ChainResult {
  const g = rules.settings.gestureSeconds;
  const byId = new Map<string, ItemChain>();
  for (const i of rules.items) byId.set(i.id, { id: i.id, name: i.name, tool: !!i.tool, sources: [], uses: [], level: "raw" });
  const get = (id: string) => byId.get(id);

  // sources : la main
  for (const h of rules.harvest) {
    if (!h.gives) continue;
    const label = `${h.sheet}${h.label ? ` · ${h.label}` : ""}`;
    get(h.gives.id)?.sources.push({
      kind: "hand",
      label,
      perMin: r1(handRate(h.gives, h.hits, g)),
      note: h.tool ? `avec ${nameOf(rules, h.tool.item)} : ${r1(handRate(h.gives, h.hits, g, h.tool.speed))} par minute` : undefined,
    });
  }
  // sources : ce que la plante donne en plus quand elle tombe
  for (const h of rules.harvest) {
    if (!h.gives || !h.also) continue;
    get(h.also.id)?.sources.push({ kind: "hand", label: `${h.sheet}${h.label ? ` · ${h.label}` : ""} (en plus)`, perMin: r1(handRate(h.also, h.hits, g)) });
  }
  // les pièces de la capsule : trouvées sur la carte, et réparées elles vont à la fusée
  for (const p of rules.parts ?? []) {
    get(p.item)?.sources.push({ kind: "hand", label: `${p.name} (à trouver)`, perMin: 0 });
    get(p.fixed)?.uses.push({ kind: "build", label: "La fusée", perMin: null, n: 1, ref: p.id });
  }
  // ce que la fusée emporte sert à partir
  for (const s of rules.launch?.needs ?? []) get(s.id)?.uses.push({ kind: "build", label: "La fusée", perMin: null, n: s.n, ref: "launch" });
  // sources : les graines laissées par un arbre coupé (une fois la recherche faite)
  for (const h of rules.harvest) {
    if (!h.gives || !h.bonus) continue;
    get(h.bonus.id)?.sources.push({ kind: "hand", label: `${h.sheet}${h.label ? ` · ${h.label}` : ""} (graines)`, perMin: r1(handRate({ id: h.bonus.id, n: h.bonus.n }, h.hits, g)) });
  }
  // sources : les postes, les ateliers, les recettes ; usages : ateliers, recettes, coûts
  for (const b of written(rules)) {
    if (b.extractor) get(b.extractor.item)?.sources.push({ kind: "post", label: b.name, perMin: b.extractor.perMin, ref: b.id });
    if (b.workshop) {
      for (const o of outs(b)) get(o.id)?.sources.push({ kind: "workshop", label: b.name, perMin: r1((o.n * 60) / b.workshop.seconds), ref: b.id });
      for (const s of ins(b)) {
        get(s.id)?.uses.push({ kind: "workshop", label: b.name, perMin: r1((s.n * 60) / b.workshop.seconds), n: s.n, ref: b.id });
      }
    }
    const x = b.workshop?.aux;
    if (x) get(x.item)?.uses.push({ kind: "workshop", label: b.name, perMin: r1((x.n * 60) / b.workshop!.seconds), n: x.n, ref: b.id });
    for (const s of b.cost ?? []) get(s.id)?.uses.push({ kind: "build", label: b.name, perMin: null, n: s.n, ref: b.id });
    for (const k of b.grows?.kinds ?? []) {
      for (const s of k.cost) get(s.id)?.uses.push({ kind: "build", label: `${b.name} : ${k.name}`, perMin: null, n: s.n, ref: b.id });
    }
    if (b.power?.fuel) get(b.power.fuel.item)?.uses.push({ kind: "workshop", label: b.name, perMin: b.power.fuel.perMin, n: 1, ref: b.id });
    if (b.planter) get(b.planter.item)?.uses.push({ kind: "build", label: `${b.name} (plante)`, perMin: b.planter.perMin, n: 1, ref: b.id });
  }
  for (const r of rules.recipes) {
    get(r.out?.id)?.sources.push({ kind: "recipe", label: r.at === "hand" ? `${r.name} (à la main)` : r.name, perMin: r1((r.out.n * 60) / r.seconds), ref: r.id });
    for (const s of r.in ?? []) get(s.id)?.uses.push({ kind: "recipe", label: r.name, perMin: r.seconds > 0 ? r1((s.n * 60) / r.seconds) : null, n: s.n, ref: r.id });
  }
  for (const u of rules.unlocks) {
    for (const s of u.cost ?? []) get(s.id)?.uses.push({ kind: "unlock", label: u.name, perMin: null, n: s.n, ref: u.id });
    // the food of a fed village is eaten, one piece per citizen at each meal
    if (u.effects?.fed) get(u.effects.fed.item)?.uses.push({ kind: "unlock", label: `${u.name} (repas du village)`, perMin: null, n: 1, ref: u.id });
  }

  // niveau : brut (on le prend dans le monde), transformé (une recette ou un atelier le fait), final (rien ne s'en sert)
  for (const it of byId.values()) {
    const taken = it.sources.some((s) => s.kind === "hand" || s.kind === "post");
    const made = it.sources.some((s) => s.kind === "recipe" || s.kind === "workshop");
    it.level = taken || !made ? "raw" : it.uses.length ? "made" : "final";
  }

  // rapports : chaque entrée de chaque atelier ÷ le meilleur producteur
  const ratios: Ratio[] = [];
  for (const b of written(rules)) {
    if (!b.workshop) continue;
    for (const s of ins(b)) {
      const need = r1((s.n * 60) / b.workshop.seconds);
      const cands = (get(s.id)?.sources ?? []).filter((x) => x.kind !== "recipe" || x.perMin > 0);
      // un poste ou un atelier d'abord ; la main seulement s'il n'y a rien d'autre
      const pro = cands.filter((x) => x.kind === "post" || x.kind === "workshop");
      const pool = pro.length ? pro : cands;
      const best = pool.reduce<Source | null>((a, x) => (!a || x.perMin > a.perMin ? x : a), null);
      if (!best || best.perMin <= 0) continue;
      const exact = Math.round((need / best.perMin) * 100) / 100;
      ratios.push({
        workshop: b.id,
        workshopName: b.name,
        item: s.id,
        needPerMin: need,
        supplier: best.label,
        supplierPerMin: best.perMin,
        exact,
        count: Math.ceil(exact - 1e-9),
        fromPost: best.kind === "post",
      });
    }
  }

  const st = rules.settings;
  const carrier = [10, 20, 30].map((d) => ({ distance: d, perMin: Math.round(carrierRate(st.carry, st.citizenSpeed, st.dropSeconds, d)) }));
  const row = (id: string, name: string, cost: Stack[]): CostRow => ({ id, name, cost: cost ?? [], raw: rawCost(rules, cost ?? []) });
  return {
    items: [...byId.values()],
    ratios,
    carrier,
    builds: written(rules).map((b) => row(b.id, b.name, b.cost)),
    unlocks: rules.unlocks.map((u) => row(u.id, u.name, u.cost)),
  };
}

// ---------- les avertissements ----------

/** Les 8 avertissements d'équilibre. Ils ne bloquent pas l'enregistrement. */
export function balanceIssues(rules: Rules): BalanceIssue[] {
  const out: BalanceIssue[] = [];
  const c = chain(rules);
  const itemName = (id: string) => nameOf(rules, id);

  // 1. un poste donne moins de 30 % de la main
  for (const b of written(rules)) {
    if (!b.extractor) continue;
    const hand = c.items.find((i) => i.id === b.extractor!.item)?.sources.filter((s) => s.kind === "hand").reduce((m, s) => Math.max(m, s.perMin), 0) ?? 0;
    if (hand > 0 && b.extractor.perMin < 0.3 * hand) {
      out.push({
        code: "post_faible",
        section: "builds",
        id: b.id,
        text: `${b.name} donne ${b.extractor.perMin} ${itemName(b.extractor.item)} par minute : moins de 30 % de ce que tu fais à la main (${hand}).`,
      });
    }
  }
  // 2. un objet jamais produit, ou jamais utilisé
  const given = new Set(rules.items.filter((i) => i.ground?.length).map((i) => i.id)); // les outils du terrain viennent avec leur recherche (terraform.ts)
  for (const i of c.items) {
    if (!i.sources.length && !given.has(i.id)) out.push({ code: "jamais_produit", section: "items", id: i.id, text: `${i.name} n'est jamais produit : rien ne le donne.` });
    else if (!i.uses.length && !i.tool) out.push({ code: "jamais_utilise", section: "items", id: i.id, text: `${i.name} ne sert à rien : aucune recette, aucun bâtiment, aucune recherche ne l'utilise.` });
  }
  // 3. l'entrée d'un atelier ne vient que de la main
  for (const r of c.ratios) {
    const only = c.items.find((i) => i.id === r.item)?.sources.every((s) => s.kind === "hand" || (s.kind === "recipe" && s.label.endsWith("(à la main)")));
    if (only) out.push({ code: "entree_main", section: "builds", id: r.workshop, text: `${r.workshopName} a besoin de ${itemName(r.item)}, mais seul le joueur à la main en fait : l'atelier ne tournera pas seul.` });
  }
  // 4 et 5. les âges
  const ageUps = new Set(rules.builds.filter((b) => b.ageUp !== undefined).map((b) => b.ageUp));
  const opened = new Set(rules.unlocks.flatMap((u) => u.effects?.builds ?? []));
  for (const b of written(rules)) {
    if (b.salvage) continue; // a wreck is never in the menu: the start places it
    if (b.age > rules.age && !ageUps.has(b.age)) {
      out.push({ code: "age_jamais", section: "builds", id: b.id, text: `${b.name} demande l'âge ${b.age}, mais aucun bâtiment ne donne cet âge.` });
    }
    if (b.age <= rules.age) continue;
    if (!ageUps.has(b.age) && !opened.has(b.id)) {
      out.push({ code: "jamais_ouvert", section: "builds", id: b.id, text: `${b.name} n'est ouvert ni par un âge ni par une recherche : le joueur ne le verra jamais.` });
    }
  }
  // 6. une réserve plus petite que la charge d'un porteur
  const carryMax = Math.max(rules.settings.carry, ...rules.unlocks.map((u) => u.effects?.carry ?? 0));
  for (const b of written(rules)) {
    if (b.capacity !== undefined && b.capacity < carryMax) {
      out.push({ code: "reserve_petite", section: "builds", id: b.id, text: `${b.name} contient ${b.capacity} pièces, moins que la charge d'un porteur (${carryMax}).` });
    }
  }
  // 6 bis. un bâtiment dont le coût ne tient dans aucun sac : on le paie avec le sac
  const bagMax = Math.max(rules.settings.bagSize, ...rules.unlocks.map((u) => u.effects?.bag ?? 0));
  const stackOf = (id: string) => rules.items.find((i) => i.id === id)?.stack ?? 20;
  for (const b of written(rules)) {
    const slots = (b.cost ?? []).reduce((n, s) => n + Math.ceil(s.n / stackOf(s.id)), 0);
    if (slots > bagMax) {
      out.push({ code: "cout_impossible", section: "builds", id: b.id, text: `${b.name} coûte ${slots} cases de sac, et le plus grand sac n'en a que ${bagMax} : personne ne pourra le payer.` });
    }
  }
  // 7. un atelier demande plus de 4 postes d'une même ressource
  for (const r of c.ratios) {
    if (r.fromPost && r.count > 4) out.push({ code: "trop_de_postes", section: "builds", id: r.workshop, text: `${r.workshopName} demande ${r.count} postes de ${itemName(r.item)} : c'est beaucoup.` });
  }
  return out;
}
