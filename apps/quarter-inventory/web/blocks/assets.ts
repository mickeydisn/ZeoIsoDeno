/**
 * The blocks of the exchange buildings and of the dungeons: the table that lists them and the detail of one, in the
 * interface of the quarters. None of them gives anything to the town.
 */
import { h } from "../../../../libs/web/dom.ts";
import { DUNGEONS, type DungeonId } from "@iso-engine/generator/building/grow/dungeons/dungeonGraph.ts";
import { VILLAGE_OUTPOSTS, type VillagePeople } from "@iso-engine/generator/building/grow/outposts/outpostConfig.ts";
import { dungeonPieces, type Piece, pieceFaces, pieceSoil } from "@iso-engine/generator/voxelBuilding/places/dungeonCatalogue.ts";
import type { CutSet, CutShape } from "@iso-engine/generator/voxelBuilding/kits/drawing/cutKit.ts";
import { CUT_RUINS, DUNGEON_CUT } from "@iso-engine/generator/voxelBuilding/kits/dungeons/cut/dungeonsCut.ts";
import { OUTPOST_CUTS } from "@iso-engine/generator/voxelBuilding/kits/outposts/outpostsCut.ts";
import { type OutpostPiece, outpostPieces, outpostSoil } from "@iso-engine/generator/voxelBuilding/places/outpostCatalogue.ts";
import { splitTiles } from "@iso-engine/generator/voxelBuilding/places/outpostScene.ts";
import { outpostPicture } from "@iso-engine/generator/voxelBuilding/places/outpostSprite.ts";
import { framedPicture } from "@iso-engine/generator/voxelBuilding/places/pieceFrame.ts";
import type { ColoredFace } from "@iso-engine/generator/voxelBuilding/types.ts";
import { icon, sortIcon } from "../pages/icons.ts";
import { hallRole, PART_NAMES, type Role, ROLES, type Sort, SORTS } from "./inventory.ts";
import { sortCell } from "../pages/pages.ts";
import { lazyShot, rolesFrame, view } from "./shots.ts";
import { type Row, table } from "../pages/ui.ts";

/** The room of a picture in a list, px: shown at half. */
const THUMB: [number, number] = [192, 160];
const SEED = 3, TURNS = ["De face", "Un quart de tour", "Demi-tour", "Trois quarts de tour"];

/**
 * The places outside the town are made of plain blocks ("Bloc isolé"); only the blocks of the cut ruins
 * (kits/dungeons/cut/dungeonsCut.ts) and of the cut outposts (kits/outposts/outpostsCut.ts) are laid case by case, and take the words of the quarters. A block is one row, whatever the
 * shapes it is laid in: those are in its detail.
 */
const USE = { building: ["home", "Bâtiment"], court: ["court", "Cour"], path: ["path", "Chemin"] } as const;
type Use = keyof typeof USE;

const OUTPOST_USE: Record<OutpostPiece<VillagePeople>["type"], Use> = { turret: "building", block: "building", yard: "court", decor: "court", fence: "building", ground: "court" };
const DUNGEON_USE: Record<Piece["type"], Use> = { addon: "building", isolated: "building", work: "building", court: "court", decor: "court", mass: "building", wall: "building", gate: "path", ground: "court" };

const useCell = (use: Use): HTMLElement => h("span", { class: "fx" }, icon(USE[use][0]), USE[use][1]);

/** One block, of a dungeon or of an exchange building, ready to be drawn. */
interface Asset {
  id: string;
  name: string;
  owner: string;
  use: Use;
  sort: Sort;
  age: number;
  size: string;
  tiles: readonly (readonly [number, number])[];
  soil: string;
  faces(seed: number): ColoredFace[];
  /** The other ways it is laid, itself among them: in the detail only. */
  shapes?: (Asset & { label: string })[];
  /** A block of a cut ruin or of a cut outpost. */
  cut?: { set: CutSet; ruin: string; kind: string; shapes: CutShape[] };
}

const dungeonAsset = (p: Piece): Asset => ({
  id: `p:d:${p.id}`, name: p.name, owner: DUNGEONS[p.dungeon].name, use: DUNGEON_USE[p.type], sort: "alone", age: p.age,
  size: p.size ?? `${p.w} × ${p.h} cases`, tiles: p.tiles, soil: pieceSoil(p), faces: (seed) => pieceFaces(p, seed),
});
const outpostAsset = (p: OutpostPiece<VillagePeople>, owner: string): Asset => ({
  id: `p:o:${p.people}:${p.id}`, name: p.name, owner, use: p.id === "path" || p.id === "gate" ? "path" : OUTPOST_USE[p.type], sort: "alone", age: VILLAGE_OUTPOSTS[p.people].age,
  size: `${p.w} × ${p.h} cases`, tiles: p.tiles, soil: outpostSoil(p.people), faces: (seed) => p.faces(seed),
});

/** Rows of one block gathered: the first is shown, the others are its shapes. */
function gathered(list: Asset[], keyOf: (a: Asset) => string, label: (a: Asset) => string, name: (a: Asset) => string): Asset[] {
  const groups = new Map<string, Asset[]>();
  for (const a of list) groups.set(keyOf(a), [...groups.get(keyOf(a)) ?? [], a]);
  return [...groups.values()].map((g) => g.length === 1 ? g[0] : { ...g[0], name: name(g[0]), shapes: g.map((a) => ({ ...a, label: label(a) })) });
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
function dungeonBlocks(list: Piece[]): Asset[] {
  return gathered(
    list.map(dungeonAsset),
    (a) => a.id.replace(/:ground:.*/, ":ground"),
    (a) => cap(a.name.replace(/^[^:]*: /, "")),
    (a) => a.name.replace(/ :.*/, ""),
  );
}

/* ------------------------------------------------- the blocks of a cut ruin */

/** What a tile is, as in the quarters; a ruin has no door. */
function tileRole(set: CutSet, name: string): Role {
  const { part, index, ruin } = set.tiles.find((t) => t.name === name)!;
  if (part === "Cross") return [0, 2, 6, 8].includes(index) ? "notch" : "middle";
  // a line is drawn on its middle row, its three rows are three looks
  const role = hallRole(part === "Head" ? "End" : part, part === "Line" ? 3 + index % 3 : index);
  return role === "door" && ruin in CUT_RUINS ? "wall" : role;
}
/** The faces under the colour of their role, when the switch is on. */
function tinted(faces: ColoredFace[], role: Role): ColoredFace[] {
  if (!view.roles) return faces;
  const [r, g, b, a] = ROLES[role].color.match(/[\d.]+/g)!.map(Number);
  return faces.map((f) => ({ ...f, color: f.color.map((c, i) => c * (1 - a) + [r, g, b][i] / 255 * a) as ColoredFace["color"] }));
}

/** Where the cut blocks of a place belong. */
interface CutPlace {
  /** The head of their ids. */
  id: string;
  owner: string;
  age: number;
  soil: string;
}
/** The blocks of the cut buildings of a place: body, wing end, annex of a bend, annex of a T. */
const cutAssets = (set: CutSet, rows: string[], { id, owner, age, soil }: CutPlace): Asset[] =>
  rows.flatMap((ruin) => {
    const r = set.ruins[ruin], all = set.shapes(ruin);
    const of = (...ids: string[]) => ids.flatMap((i) => all.filter((s) => s.id === `${ruin}-${i}`));
    const block = (kind: string, sort: Sort, size: string, shapes: CutShape[], shown: CutShape, whole: boolean): Asset => {
      // (for the small picture: the whole of the shape, or the first block of this kind in it)
      let made: { tiles: [number, number][]; faces: ColoredFace[] } | undefined;
      const get = () => {
        if (made) return made;
        const mine = new Set(set.tiles.filter((t) => t.kind === kind).map((t) => t.name));
        const own = set.shape(ruin, shown).laid.filter((t) => whole || mine.has(t.name)).slice(0, whole ? undefined : 9);
        const x0 = Math.min(...own.map((t) => t.x)), y0 = Math.min(...own.map((t) => t.y));
        return made = { tiles: own.map((t): [number, number] => [t.x - x0, t.y - y0]), faces: own.flatMap((t) => set.tileFaces(t.name, t.turn, t.x - x0, t.y - y0)) };
      };
      return {
        id: `${id}:cut:${kind}`, name: set.names[kind], owner, use: "building", sort, age, size, soil,
        get tiles() {
          return get().tiles;
        },
        faces: () => get().faces, cut: { set, ruin, kind, shapes },
      };
    };
    return [
      block(r.kind, "body", "3 cases de large", of("lone", "I3", "I7", "L", "T"), of("L")[0], true),
      block(r.head, "head", "3 × 3 cases", of("head", "all"), of("head")[0], false),
      block(r.bend, "nook", "3 × 3 cases", of("bend", "all"), of("bend")[0], false),
      block(r.fork, "nook", "3 × 3 cases", of("fork", "cross"), of("fork")[0], false),
    ];
  });

/** Every block of a dungeon, the cut ones first. */
const dungeonList = (id: DungeonId): Asset[] => {
  const rows = Object.keys(CUT_RUINS).filter((r) => CUT_RUINS[r].dungeon === id), list = dungeonPieces(id);
  const cut = rows.length ? cutAssets(DUNGEON_CUT, rows, { id: `p:d:${id}`, owner: DUNGEONS[id].name, age: DUNGEONS[id].age, soil: pieceSoil(list[0]) }) : [];
  return [...cut, ...dungeonBlocks(list)];
};
/** Every block of an exchange building, its cut buildings first. */
function outpostList(people: VillagePeople, name: string): Asset[] {
  const set = OUTPOST_CUTS[people];
  const cut = cutAssets(set, Object.keys(set.ruins), { id: `p:o:${people}`, owner: name, age: VILLAGE_OUTPOSTS[people].age, soil: outpostSoil(people) });
  return [...cut, ...gathered(
    outpostPieces(people).map((p) => outpostAsset(p, name)),
    (a) => a.id.replace(/:(open|path|square)$/, ":ground"),
    (a) => cap(a.name.replace(/^Sol : /, "")),
    () => "Sol",
  )];
}

const picture = (a: Asset, seed: number, turns: number, [w, h_]: [number, number]) =>
  lazyShot(`${a.id}:${seed}:${turns}:${w}x${h_}`, a.name, () => framedPicture(a.faces(seed), a.tiles, a.soil, w, h_, turns), w, Math.min(h_, 300));

/* ------------------------------------------------- the lists */

const assetTable = (list: Asset[]): HTMLElement =>
  table(["", "Nom", "Type de bloc", "Rôle", "Emprise"], list.map((a): Row => ({
    age: a.age,
    block: a.id,
    cells: [[picture(a, SEED, 0, THUMB)], [h("b", {}, a.name), h("small", {}, a.owner)], [sortCell(a.sort)], [useCell(a.use)], [a.size]],
  })), "blocks assets");

export const dungeonAssets = (id: DungeonId): HTMLElement => assetTable(dungeonList(id));
export const outpostAssets = (people: VillagePeople, name: string): HTMLElement => assetTable(outpostList(people, name));

/* ------------------------------------------------- the detail of one */

export interface AssetDetail {
  name: string;
  /** `redraw`: for the switch of the roles. */
  body: (redraw: () => void) => Node[];
}

const section = (title: string, cls: string, ...figures: HTMLElement[]) => h("section", {}, h("h3", {}, title), h("div", { class: `shots ${cls}` }, ...figures));
const figure = (pic: HTMLElement, name: string, more = "") => h("figure", {}, pic, h("figcaption", {}, name, more ? h("span", {}, more) : null));

/** The whole exchange building, at the sizes it grows to. */
function wholeDetail(people: VillagePeople, name: string): AssetDetail {
  const { sizes } = VILLAGE_OUTPOSTS[people].growth, shot = (seed: number, step: number) => lazyShot(`all:${people}:${seed}:${step}`, name, () => outpostPicture(people, seed, step).raster, 340, 240);
  return {
    name: `${name} : l’avant-poste entier`,
    body: () => [
      section("Ses trois tailles", "scene", ...([["Petit", sizes.small], ["Moyen", sizes.medium], ["Grand", sizes.large]] as const).map(([word, step]) => figure(shot(SEED, step), `${word} (étape ${step})`))),
      section("D’autres tirages", "scene", ...[5, 7, 11].map((seed) => figure(shot(seed, sizes.large), `Tirage ${seed}`))),
    ],
  };
}

/** The shapes and tiles of a block of a cut ruin, as a cut block of a quarter. */
function cutSections(a: Asset, redraw: () => void): Node[] {
  const { set, ruin, kind, shapes } = a.cut!, colored = view.roles ? "c" : "n", looks = set.ruins[ruin].looks;
  const tiles = set.tiles.filter((t) => t.ruin === ruin && t.kind === kind);
  return rolesFrame(
    redraw,
    "Les formes que le jeu pose",
    shapes.map((s) =>
      figure(lazyShot(`${a.id}:${s.id}:${colored}`, s.name, () => {
        const cut = set.shape(ruin, s);
        return framedPicture(cut.laid.flatMap((t) => tinted(set.tileFaces(t.name, t.turn, t.x, t.y), tileRole(set, t.name))), cut.tiles, a.soil, 460, 420);
      }, 340, 280), s.name)
    ),
    tiles.map((t) => {
      const role = tileRole(set, t.name), part = PART_NAMES[t.part] ?? "bout";
      const sub = `${part} ${t.index + 1}${t.part === "Line" ? `, ${looks[Math.floor(t.index / 3)]}` : ""}`;
      return figure(lazyShot(`${a.id}:${t.name}:${colored}`, sub, () => framedPicture(tinted(set.tileFaces(t.name), role), [[0, 0]], a.soil, 110, 140), 90, 120), ROLES[role].name, sub);
    }),
    new Set(tiles.map((t) => tileRole(set, t.name))),
  );
}

/** A block of one fixed drawing: its other shapes, then its four turns. */
function turnSections(a: Asset): Node[] {
  return [
    ...a.shapes ? [section("Les formes que le jeu pose", "shapes", ...a.shapes.map((s) => figure(picture(s, SEED, 0, [340, 300]), s.label)))] : [],
    section("Sous ses quatre tours", "shapes", ...TURNS.map((n, turns) => figure(picture(a, SEED, turns, [340, 300]), n))),
  ];
}

function assetFacts(a: Asset): HTMLElement {
  const fact = (name: string, value: (Node | string)[], wide = false) => h("div", { class: wide ? "wide" : "" }, h("dt", {}, name), h("dd", {}, ...value));
  return h(
    "dl",
    { class: "sizes" },
    fact("Type de bloc", [h("span", {}, sortIcon(a.sort), SORTS[a.sort].name), ...a.sort === "alone" ? [] : [h("small", {}, SORTS[a.sort].about)]], true),
    fact("Rôle", [USE[a.use][1]]),
    fact("Emprise", [a.size]),
    fact("Utilisé par", [`${a.owner}, âge ${a.age}`], true),
  );
}

const pieceDetail = (a: Asset): AssetDetail => ({
  name: a.name,
  body: (redraw) => [
    h("section", {}, h("h3", {}, "Ce qu’il fait"), h("p", { class: "placing" }, "Il ne rapporte rien à la ville.")),
    ...a.cut ? cutSections(a, redraw) : turnSections(a),
    assetFacts(a),
  ],
});

/** The block an id of an address names (`p:d:…` a dungeon's, `p:o:…` an exchange building's), or none. */
export function assetDetail(id: string, peopleName: (people: string) => string): AssetDetail | undefined {
  const [p, kind, owner, ...rest] = id.split(":");
  if (p !== "p") return undefined;
  let list: Asset[];
  if (kind === "d" && owner in DUNGEONS) list = dungeonList(owner as DungeonId);
  else {
    if (kind !== "o" || !(owner in VILLAGE_OUTPOSTS)) return undefined;
    const people = owner as VillagePeople, name = peopleName(people);
    if (rest[0] === "all") return wholeDetail(people, name);
    list = outpostList(people, name);
  }
  const piece = list.find((x) => x.id === id);
  return piece && pieceDetail(piece);
}
