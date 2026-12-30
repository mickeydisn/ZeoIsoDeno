/** The growing quarters of the rules and the sorts of their blocks. */
import { cap } from "@iso-engine/generator/building/grow/research/researchTiles.ts";
import type { BuildDef, Rules } from "@iso-engine/game/types.ts";
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";

export type Configs = ReadonlyMap<string, BuildingConfig>;

/** One growing building of the rules. `type`: the word of its config ("home"), `config`: the whole id. */
export interface Quarter {
  config: string;
  type: string;
  age: number;
  name: string;
  def: BuildDef;
  /** The age of the research that opens each target: only for a type with one quarter for all the ages (camp, farm, mine). */
  opens?: ReadonlyMap<string, number>;
}

/** Only the French words of the types; a type not named here shows with its own word. */
export const TYPE_NAMES: Record<string, string> = { home: "Maisons", craft: "Ateliers", research: "Recherche", store: "Réserves", harvest: "Récolte", farm: "Fermes", mine: "Mines", house: "Maison à agrandir", lone: "Bâtiments isolés" };
export const typeName = (type: string): string => TYPE_NAMES[type] ?? cap(type);

export function quartersOf(rules: Rules): Quarter[] {
  // a research with no age of its own opens with what it needs, and with the monument it waits for
  const research = new Map(rules.unlocks.map((u) => [u.id, u])), known = new Map<string, number>();
  const ageOf = (id: string | undefined): number => {
    const u = research.get(id ?? "");
    if (!u) return 0;
    if (!known.has(u.id)) {
      known.set(u.id, 0);
      const kinds = (b: BuildDef) => b.grows?.kinds.some((k) => k.target === u.stage?.build);
      const at = u.stage ? Math.min(...rules.builds.filter((b) => b.id === u.stage!.build || kinds(b)).map((b) => b.age)) : 0;
      known.set(u.id, u.age ?? Math.max(Number.isFinite(at) ? at : 0, ...(u.needs ?? []).map(ageOf)));
    }
    return known.get(u.id)!;
  };
  const quarters = rules.builds.filter((b) => b.grows).map((def): Quarter => {
    const config = def.grows!.config;
    return { config, type: /^(?:grow_)?(.*?)\d*$/.exec(config)![1], age: def.age, name: def.name, def };
  }).sort((a, b) => a.age - b.age);
  return quarters.map((q) => {
    if (quarters.some((o) => o !== q && o.type === q.type)) return q;
    const opens = new Map<string, number>();
    for (const k of q.def.grows!.kinds) opens.set(k.target, Math.min(opens.get(k.target) ?? 99, Math.max(q.age, ageOf(k.unlock))));
    return { ...q, opens };
  });
}

/**
 * The sorts, by how the town generator lays a block (growing quarters, generator/building/grow/): a block is in one
 * only. `about`: the line that says how. The order of the groups is the order of the page. A sort with no block is not shown.
 */
export const SORTS = {
  body: { name: "Forme découpée", about: "Posé case par case, 3 de large : droit, en L, en T, en U" },
  passage: { name: "Passage", about: "Posé au milieu d’une forme découpée : on passe dessous" },
  head: { name: "Bout d’aile", about: "Termine l’aile d’une forme découpée" },
  nook: { name: "Annexe d’angle", about: "Fait partie d’une forme découpée : son angle, sa croisée, ou un bloc contre ses murs" },
  slim: { name: "Forme découpée, 2 de large", about: "Un métier est un bout à deux coins et son extension ; la maison continue avec les métiers de même toit" },
  alone: { name: "Bloc isolé", about: "Taille fixe, une case libre tout autour" },
  grow: { name: "Case par case", about: "S’agrandit morceau par morceau" },
  gallery: { name: "Galerie de cour", about: "Couvre un côté de l’allée qui fait le tour de la cour" },
  path: { name: "Au bord d’un chemin", about: "Petit objet posé dans un creux, contre un chemin ou un mur" },
  lone: { name: "Bâtiment à placer", about: "Hors des quartiers : le joueur choisit sa place sur la carte" },
  thing: { name: "Décor isolé", about: "Décor bas de taille fixe, posé comme un bloc isolé" },
  garden: { name: "Champ en morceaux", about: "Plusieurs morceaux d’un coup, la plupart collés entre eux" },
  yard: { name: "Travail en plein air", about: "Sans toit, posé comme un bloc isolé" },
  court: { name: "Place et cour", about: "Le sol aménagé au cœur du quartier" },
} as const;
export type Sort = keyof typeof SORTS;

export const GROUPS: readonly { id: string; name: string; sorts: readonly Sort[] }[] = [
  { id: "batiments", name: "Bâtiments", sorts: ["body", "passage", "head", "nook", "slim", "alone", "grow", "gallery", "lone"] },
  { id: "dehors", name: "Dehors", sorts: ["path", "thing", "garden", "yard", "court"] },
];

/** Names of sorts an address saved before may still hold. */
export const OLD_SORTS: Readonly<Record<string, readonly Sort[]>> = {
  trade: ["slim"],
  stick: ["slim"],
  side: ["passage", "gallery"],
  hall: ["grow"],
  ground: ["grow", "garden", "yard"],
  single: ["path", "thing", "garden"],
};
