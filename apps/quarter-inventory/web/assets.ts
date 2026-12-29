/**
 * The blocks of the exchange buildings and of the dungeons: the table that lists them and the detail of one, in the
 * interface of the quarters. None of them gives anything to the town.
 */
import { h } from "../../../libs/web/dom.ts";
import { DUNGEONS, type DungeonId } from "@iso-engine/generator/building/grow/dungeonGraph.ts";
import { OUTPOSTS, type OutpostPeople } from "@iso-engine/generator/building/grow/outpostKinds.ts";
import { dungeonPieces, type Piece, pieceFaces, pieceSoil } from "@iso-engine/generator/voxelBuilding/dungeonCatalogue.ts";
import { CUT_NAMES, CUT_RUINS, CUT_TILES, type CutShape, cutShape, cutShapes, cutTileFaces } from "@iso-engine/generator/voxelBuilding/kits/dungeonsCut.ts";
import { HOUSE_SHAPES, type OutpostPiece, outpostPieces, outpostSoil } from "@iso-engine/generator/voxelBuilding/outpostCatalogue.ts";
import { splitTiles } from "@iso-engine/generator/voxelBuilding/outpostScene.ts";
import { outpostPicture } from "@iso-engine/generator/voxelBuilding/outpostSprite.ts";
import { framedPicture } from "@iso-engine/generator/voxelBuilding/pieceFrame.ts";
import type { ColoredFace } from "@iso-engine/generator/voxelBuilding/types.ts";
import { icon, sortIcon } from "./icons.ts";
import { hallRole, PART_NAMES, type Role, ROLES, type Sort, SORTS } from "./inventory.ts";
import { sortCell } from "./pages.ts";
import { lazyShot, rolesFrame, view } from "./shots.ts";
import { type Row, table } from "./ui.ts";

/** The room of a picture in a list, px: shown at half. */
const THUMB: [number, number] = [192, 160];
const SEED = 3, TURNS = ["De face", "Un quart de tour", "Demi-tour", "Trois quarts de tour"];

/**
 * The places outside the town are made of plain blocks ("Bloc isolé"); only the blocks of the cut ruins
 * (kits/dungeonsCut.ts) are laid case by case, and take the words of the quarters. A block is one row, whatever the
 * shapes it is laid in: those are in its detail.
 */
const USE = { building: ["home", "Bâtiment"], court: ["court", "Cour"], path: ["path", "Chemin"] } as const;
type Use = keyof typeof USE;

const OUTPOST_USE: Record<OutpostPiece["type"], Use> = { house: "building", turret: "building", addon: "building", outdoor: "court", yard: "court", court: "court", fence: "building", ground: "court" };
const DUNGEON_USE: Record<Piece["type"], Use> = { composed: "building", tall: "building", annex: "building", addon: "building", isolated: "building", work: "building", court: "court", decor: "court", mass: "building", wall: "building", gate: "path", ground: "court" };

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
  /** A block of a cut ruin. */
  cut?: { ruin: string; kind: string; shapes: CutShape[] };
}

const dungeonAsset = (p: Piece): Asset => ({
  id: `p:d:${p.id}`, name: p.name, owner: DUNGEONS[p.dungeon].name, use: DUNGEON_USE[p.type], sort: "alone", age: p.age,
  size: p.size ?? `${p.w} × ${p.h} cases`, tiles: p.tiles, soil: pieceSoil(p), faces: (seed) => pieceFaces(p, seed),
});
const outpostAsset = (p: OutpostPiece, owner: string): Asset => ({
  id: `p:o:${p.people}:${p.id}`, name: p.name, owner, use: p.id === "path" || p.id === "gate" ? "path" : OUTPOST_USE[p.type], sort: "alone", age: OUTPOSTS[p.people].age,
  size: `${p.w} × ${p.h} cases`, tiles: p.tiles, soil: outpostSoil(p.people), faces: (seed) => p.faces(seed),
});

/** Rows of one block gathered: the first is shown, the others are its shapes. */
function gathered(list: Asset[], keyOf: (a: Asset) => string, label: (a: Asset) => string, name: (a: Asset) => string): Asset[] {
  const groups = new Map<string, Asset[]>();
  for (const a of list) groups.set(keyOf(a), [...groups.get(keyOf(a)) ?? [], a]);
  return [...groups.values()].map((g) => g.length === 1 ? g[0] : { ...g[0], name: name(g[0]), shapes: g.map((a) => ({ ...a, label: label(a) })) });
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** The modules of a composed building were listed as its L, its cross and its strip: one block. */
function dungeonBlocks(list: Piece[]): Asset[] {
  const rank = (a: Asset) => a.id.endsWith("-l") ? 0 : a.id.endsWith("-cross") ? 1 : a.id.endsWith("-modules") ? 2 : 3;
  return gathered(
    list.map(dungeonAsset).sort((a, b) => rank(a) - rank(b)),
    (a) => a.id.replace(/-(l|cross|modules)$/, "").replace(/:ground:.*/, ":ground"),
    (a) => cap(a.name.replace(/^[^:]*: /, "")),
    (a) => a.name.replace(/ :.*/, ""),
  );
}

/* ------------------------------------------------- the blocks of a cut ruin */

const TILE = new Map(CUT_TILES.map((t) => [t.name, t]));
/** What a tile is, as in the quarters; a ruin has no door. */
function tileRole(name: string): Role {
  const { part, index } = TILE.get(name)!;
  if (part === "Cross") return [0, 2, 6, 8].includes(index) ? "notch" : "middle";
  // a line is drawn on its middle row, its three rows are three looks
  const role = hallRole(part === "Head" ? "End" : part, part === "Line" ? 3 + index % 3 : index);
  return role === "door" ? "wall" : role;
}
/** The faces under the colour of their role, when the switch is on. */
function tinted(faces: ColoredFace[], role: Role): ColoredFace[] {
  if (!view.roles) return faces;
  const [r, g, b, a] = ROLES[role].color.match(/[\d.]+/g)!.map(Number);
  return faces.map((f) => ({ ...f, color: f.color.map((c, i) => c * (1 - a) + [r, g, b][i] / 255 * a) as ColoredFace["color"] }));
}

/** The blocks of the cut ruins of a dungeon: body, wing end, annex of a bend, annex of a T. */
const cutAssets = (id: DungeonId): Asset[] =>
  Object.keys(CUT_RUINS).filter((r) => CUT_RUINS[r].dungeon === id).flatMap((ruin) => {
    const r = CUT_RUINS[ruin], all = cutShapes(ruin);
    const of = (...ids: string[]) => ids.flatMap((i) => all.filter((s) => s.id === `${ruin}-${i}`));
    const soil = pieceSoil(dungeonPieces(id)[0]);
    const block = (kind: string, sort: Sort, size: string, shapes: CutShape[], shown: CutShape, whole: boolean): Asset => {
      // (for the small picture: the whole of the shape, or the first block of this kind in it)
      let made: { tiles: [number, number][]; faces: ColoredFace[] } | undefined;
      const get = () => {
        if (made) return made;
        const own = cutShape(ruin, shown).laid.filter((t) => whole || TILE.get(t.name)!.kind === kind).slice(0, whole ? undefined : 9);
        const x0 = Math.min(...own.map((t) => t.x)), y0 = Math.min(...own.map((t) => t.y));
        return made = { tiles: own.map((t): [number, number] => [t.x - x0, t.y - y0]), faces: own.flatMap((t) => cutTileFaces(t.name, t.turn, t.x - x0, t.y - y0)) };
      };
      return {
        id: `p:d:${id}:cut:${kind}`, name: CUT_NAMES[kind], owner: DUNGEONS[id].name, use: "building", sort, age: DUNGEONS[id].age, size, soil,
        get tiles() {
          return get().tiles;
        },
        faces: () => get().faces, cut: { ruin, kind, shapes },
      };
    };
    return [
      block(r.kind, "body", "3 cases de large", of("I3", "I7", "L", "T"), of("L")[0], true),
      block(r.head, "head", "3 × 3 cases", of("head", "all"), of("head")[0], false),
      block(r.bend, "nook", "3 × 3 cases", of("bend", "all"), of("bend")[0], false),
      block(r.fork, "nook", "3 × 3 cases", of("fork", "cross"), of("fork")[0], false),
    ];
  });

/** Every block of a dungeon, the cut ones first. */
const dungeonList = (id: DungeonId): Asset[] => [...cutAssets(id), ...dungeonBlocks(dungeonPieces(id))];
const outpostList = (people: OutpostPeople, name: string): Asset[] =>
  gathered(
    outpostPieces(people).map((p) => outpostAsset(p, name)),
    (a) => a.id.replace(/:house-\w+$/, ":house").replace(/:(open|path|square)$/, ":ground"),
    (a) => cap(HOUSE_SHAPES.find((s) => a.id.endsWith(`:house-${s.id}`))?.name ?? a.name.replace(/^Sol : /, "")),
    (a) => a.id.endsWith(":open") ? "Sol" : "Maison",
  );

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
export const outpostAssets = (people: OutpostPeople, name: string): HTMLElement => assetTable(outpostList(people, name));

/* ------------------------------------------------- the detail of one */

export interface AssetDetail {
  name: string;
  /** `redraw`: for the switch of the roles. */
  body: (redraw: () => void) => Node[];
}

const section = (title: string, cls: string, ...figures: HTMLElement[]) => h("section", {}, h("h3", {}, title), h("div", { class: `shots ${cls}` }, ...figures));
const figure = (pic: HTMLElement, name: string, more = "") => h("figure", {}, pic, h("figcaption", {}, name, more ? h("span", {}, more) : null));

/** The whole exchange building, at the sizes it grows to. */
function wholeDetail(people: OutpostPeople, name: string): AssetDetail {
  const shot = (seed: number, size: number) => lazyShot(`all:${people}:${seed}:${size}`, name, () => outpostPicture(people, seed, size).raster, 340, 240);
  return {
    name: `${name} : l’avant-poste entier`,
    body: () => [
      section("Ses trois tailles", "scene", ...[[10, "Petit"], [11, "Moyen"], [12, "Grand"]].map(([size, word]) => figure(shot(SEED, size as number), `${word} (taille ${size})`))),
      section("D’autres tirages", "scene", ...[5, 7, 11].map((seed) => figure(shot(seed, 12), `Tirage ${seed}`))),
    ],
  };
}

/** The shapes and tiles of a block of a cut ruin, as a cut block of a quarter. */
function cutSections(a: Asset, redraw: () => void): Node[] {
  const { ruin, kind, shapes } = a.cut!, colored = view.roles ? "c" : "n", looks = CUT_RUINS[ruin].looks;
  const tiles = CUT_TILES.filter((t) => t.ruin === ruin && t.kind === kind);
  return rolesFrame(
    redraw,
    "Les formes que le jeu pose",
    shapes.map((s) =>
      figure(lazyShot(`${a.id}:${s.id}:${colored}`, s.name, () => {
        const cut = cutShape(ruin, s);
        return framedPicture(cut.laid.flatMap((t) => tinted(cutTileFaces(t.name, t.turn, t.x, t.y), tileRole(t.name))), cut.tiles, a.soil, 460, 420);
      }, 340, 280), s.name)
    ),
    tiles.map((t) => {
      const role = tileRole(t.name), part = PART_NAMES[t.part] ?? "bout";
      const sub = `${part} ${t.index + 1}${t.part === "Line" ? `, ${looks[Math.floor(t.index / 3)]}` : ""}`;
      return figure(lazyShot(`${a.id}:${t.name}:${colored}`, sub, () => framedPicture(tinted(cutTileFaces(t.name), role), [[0, 0]], a.soil, 110, 140), 90, 120), ROLES[role].name, sub);
    }),
    new Set(tiles.map((t) => tileRole(t.name))),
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
    if (kind !== "o" || !(owner in OUTPOSTS)) return undefined;
    const people = owner as OutpostPeople, name = peopleName(people);
    if (rest[0] === "all") return wholeDetail(people, name);
    list = outpostList(people, name);
  }
  const piece = list.find((x) => x.id === id);
  return piece && pieceDetail(piece);
}
