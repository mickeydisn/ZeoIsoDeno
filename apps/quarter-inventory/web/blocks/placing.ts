/* How the town lays a block: the sentence, the scene and its caption. */
import { grow } from "@iso-engine/generator/building/grow/grow.ts";
import { layoutOf } from "@iso-engine/generator/building/grow/layout.ts";
import { slimMates } from "@iso-engine/generator/building/grow/research/standing/slim.ts";
import { cap, key, spot } from "@iso-engine/generator/building/grow/research/researchTiles.ts";
import { familyOf } from "@iso-engine/generator/building/grow/quarters/quarters.ts";
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";
import type { LayoutTile } from "@iso-engine/generator/building/villageLayout.ts";
import { type Quarter, SORTS, type Sort } from "./quarters.ts";
import { allTiles, familyTiles, kindOf } from "./tiles.ts";
import type { Entry } from "./entries.ts";

/* ---------------------------------------------------------------- how the town lays it */

/** What the sentence and the caption need of a block. */
type Placed = Pick<Entry, "target" | "name" | "sort" | "size" | "quarter">;

/** One French sentence: how the generator lays this block. `nameOf`: the shown name of another target of its quarter. */
export function placingOf(cfg: BuildingConfig, b: Placed, nameOf: (target: string) => string): string {
  const k = kindOf(cfg, b.target), named = (t: string) => `« ${nameOf(t)} »`;
  const shape = `une ${SORTS.body.name.toLowerCase()}`, size = k ? `${k.w} × ${k.d} cases` : "";
  if (!k) {
    if (b.target === "H" || b.sort === "court" && b.target !== "FP") return "Posé au départ, au milieu du quartier : le reste pousse autour.";
    if (b.target === "FP") return "Posée case par case, surtout dans les angles entre les halles et les chemins.";
    if (b.sort === "path") return "Posé sur une case libre, au bord d’un chemin ou d’un angle de cour, sans couper le passage.";
    return `Posé case par case (${SORTS[b.sort].name.toLowerCase()}), à la place que le quartier trouve.`;
  }
  const also = k.with ? ` Un ${named(k.with)} vient avec.` : "";
  switch (b.sort) {
    case "body":
      return "Posé case par case, sur 3 cases de large et de n’importe quelle longueur (droit, en L, en T ou en U), avec une case libre autour.";
    case "passage":
      return `Posé au milieu de ${named(k.roof!)} (${shape}) : on passe dessous et la maison continue des deux côtés.`;
    case "head":
      return `Termine une aile de ${named(k.roof!)} (${shape}) sur ${k.head} rangées ; si aucune aile n’a de place, il en commence une courte.`;
    case "nook": {
      // a whole building of its own: glued to the slim houses (place/nook.ts)
      if (!k.how) return "Se colle au mur d’un atelier déjà bâti, le dos contre lui et la porte vers l’extérieur ; il ne tient jamais seul.";
      const joint = k.only === "Turn" ? "l’angle (L)" : k.only === "Fork" ? "la croisée (T)" : "l’angle (L) ou la croisée (T)", hosts = Object.keys(k.tower!).filter((t) => familyTiles(cfg, t).length > 0);
      return `C’est ${joint} d’${shape} de ${hosts.map(named).join(" ou ")} : la tour monte là où la maison tourne ou se croise déjà, ou la maison pousse une aile courte pour elle. Sans maison qui ait la place, elle en commence une petite.`;
    }
    case "slim":
      return `Posé par bouts de maison de 2 cases de large : seul 2 × 2, puis il allonge sa maison à son bout (droit, en L ou en U), ou prend le bout libre d’une maison de même toit ; une case libre sépare les maisons.${also}`;
    case "gallery":
      return "Couvre un côté de l’allée qui fait le tour de la cour, jamais celui de devant.";
    case "path":
      return `Posé sur ${k.w * k.d > 1 ? size : "une case libre"}, dans un creux au bord d’un chemin ou d’un mur.${also}`;
    case "garden": {
      const [from, to] = k.patch ?? [1, 1];
      return `Une commande pose ${from} à ${to} morceaux de ${size} : la plupart collés entre eux${k.beside ? ` ou à ${named(k.beside)}` : ""}, un à part.${also}`;
    }
    case "court":
      return `Posée d’un seul morceau de ${size}, avec une case libre autour.`;
    case "yard":
      return `Sans toit, posé comme un ${SORTS.alone.name.toLowerCase()} : ${size} avec une case libre autour.`;
    case "thing":
      return `Décor de ${size}, posé comme un ${SORTS.alone.name.toLowerCase()} : une case libre tout autour.`;
    default:
      return `Bloc de ${size}, toujours posé avec une case libre tout autour.`;
  }
}

/** A real piece of a quarter made by the generator, round one block. */
export interface Scene {
  layout: LayoutTile[];
  /** The cells of the block, "x,y". */
  own: Set<string>;
  /** Is what its sort says really there (against a hall, a neighbour...)? Null: the sort claims nothing to look for. */
  found: boolean | null;
}

/** The kinds the block needs laid before it, and whether a laid scene shows its relation with them. */
function neighboursOf(cfg: BuildingConfig, target: string): { before: string[]; with: string[]; opposite?: true } {
  const onto = kindOf(cfg, target)?.onto?.kind;
  if (onto) return { before: [onto], with: [] };
  const { family } = familyOf(cfg)!, k = family.kinds[target], courts = new Set(Object.values(family.courts));
  const has = (t: string) => t !== target && familyTiles(cfg, t).length > 0;
  // a slim house: `roof` is its group, not a kind
  if (k.how === "slim") {
    const mates = slimMates(family, target).filter(has);
    return { before: mates.slice(0, 1), with: mates };
  }
  // glued to a slim house of its hosts: `tower` names their roofs
  if (k.tower && !k.how) {
    const hosts = Object.keys(family.kinds).filter((t) => has(t) && family.kinds[t].how === "slim" && k.tower![family.kinds[t].roof!]);
    return { before: hosts.slice(0, 1), with: hosts };
  }
  if (k.roof) return { before: [k.roof, k.roof], with: [k.roof], ...(k.between ? { opposite: true } : {}) };
  if (k.how === "field") return k.beside ? { before: [k.beside], with: [k.beside] } : { before: [], with: [] };
  return { before: [], with: [] };
}

/** The tiles a kind is laid with: its own, and those of a field (`<Kind>Plot5`), drawn by their neighbours. */
function laidNames(cfg: BuildingConfig, target: string): string[] {
  const plot = new RegExp(`^${cap(target)}Plot\\d*$`);
  return [...familyTiles(cfg, target), ...allTiles(cfg).map((t) => t.name!).filter((n) => plot.test(n))];
}

const SEEDS = 12;
/** Tiles kept round the block. */
const AROUND_BLOCK = 4;

/**
 * The block laid by the real generator after the neighbours it needs, cut to the tiles round it. Null: a block with no
 * kind of a family (the core, the old stores) or none of the draws laid it. About 30 ms a draw.
 */
export function sceneOf(cfg: BuildingConfig, q: Quarter, target: string): Scene | null {
  if (!kindOf(cfg, target)) return null;
  const need = neighboursOf(cfg, target);
  const unit = (t: string) => ({ target: t, bias: "radial" as const, targetFirst: true, steps: 1 });
  const mine = new Set(laidNames(cfg, target)), others = new Set(need.with.flatMap((t) => laidNames(cfg, t)));
  let first: Scene | null = null;
  for (let seed = 1; seed <= SEEDS; seed++) {
    const a = grow(cfg, { config: q.config, seed, units: [...need.before, target].map(unit), blocked: [], reach: q.def.grows!.reach });
    if (!a.ok) continue;
    const cells = new Map([...a.grown, ...a.closed].map((c) => [key(c[0], c[1]), a.names[c[2]]]));
    const own = new Set([...cells].filter(([, n]) => mine.has(n)).map(([k]) => k));
    if (!own.size) continue;
    /** The sides (0 to 3) on which the block touches what it needs. */
    const sides = new Set([...own].flatMap((k) => {
      const [x, y] = spot(k);
      return [[0, -1], [1, 0], [0, 1], [-1, 0]].flatMap(([dx, dy], s) => others.has(cells.get(key(x + dx, y + dy)) ?? "") ? [s] : []);
    }));
    const found = !need.with.length ? null
      : need.opposite ? sides.has(0) && sides.has(2) || sides.has(1) && sides.has(3)
      : sides.size > 0;
    if (found === false && first) continue;
    const at = [...own].map(spot);
    const layout = layoutOf(cfg, a.names, a.grown, a.closed).filter((t) => at.some(([x, y]) => Math.max(Math.abs(t.x - x), Math.abs(t.y - y)) <= AROUND_BLOCK));
    const scene = { layout, own, found };
    if (found !== false) return scene;
    first = scene;
  }
  return first;
}

/** The line under the picture of a scene: it claims the relation only when it is there. */
export function captionOf(cfg: BuildingConfig, b: Placed, scene: Scene, nameOf: (target: string) => string): string {
  const k = kindOf(cfg, b.target), beside = k?.beside;
  const there: Partial<Record<Sort, string>> = {
    passage: "au milieu d’une maison",
    head: "au bout d’une aile",
    nook: k?.tower && !k.how ? "collé à un atelier" : k?.tower ? k.only === "Turn" ? "à l’angle d’une maison" : k.only === "Fork" ? "à la croisée d’une maison" : "à l’angle ou à la croisée d’une maison" : "adossé à une forme découpée",
    slim: "dans la même maison qu’un autre métier",
    garden: beside ? `contre « ${nameOf(beside)} »` : "",
  };
  return `En teinte : « ${b.name} », ${scene.found && there[b.sort] || "posé par la ville"}.`;
}
