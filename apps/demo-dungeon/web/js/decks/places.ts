/**
 * The buildings of the real dungeons and outposts, as quarters the arenas can grow and draw beside those of the towns: the
 * kinds of their files (grow/dungeons, grow/outposts), drawn by their own kits, tile by tile. Named `place:<id>`. Pure.
 */
import { subRng } from "@iso-engine/asset/voxelEnv/params.ts";
import { polyNormal } from "@iso-engine/asset/voxelEnv/primitives.ts";
import { TO_CAMERA } from "@iso-engine/asset/voxelEnv/render.ts";
import { type DungeonId, PLACES as DUNGEON_PLACES } from "@iso-engine/generator/building/grow/dungeons/dungeonConfig.ts";
import { OUTPOSTS, type OutpostPeople } from "@iso-engine/generator/building/grow/outposts/outpostConfig.ts";
import type { Place } from "@iso-engine/generator/building/grow/places/placeConfig.ts";
import { familyOf } from "@iso-engine/generator/building/grow/places/placeGrowing.ts";
import { QUARTERS } from "@iso-engine/generator/building/grow/quarters/quarters.ts";
import type { Family } from "@iso-engine/generator/building/grow/quarters/siteKinds.ts";
import { type Core, shapeBodies } from "@iso-engine/generator/building/grow/research/standing/bodies.ts";
import { cap } from "@iso-engine/generator/building/grow/research/researchTiles.ts";
import { turnPoint } from "@iso-engine/generator/voxelBuilding/model/edges.ts";
import { DUNGEON_THINGS } from "@iso-engine/generator/voxelBuilding/kits/dungeons/dungeons.ts";
import { LATE_TALL } from "@iso-engine/generator/voxelBuilding/kits/dungeons/dungeonsLate.ts";
import { CUT_NAMES, cutTileFaces } from "@iso-engine/generator/voxelBuilding/kits/dungeons/cut/dungeonsCut.ts";
import { OUTPOST_CUTS } from "@iso-engine/generator/voxelBuilding/kits/outposts/outpostsCut.ts";
import { dungeonPieces } from "@iso-engine/generator/voxelBuilding/places/dungeonCatalogue.ts";
import { paint } from "@iso-engine/generator/voxelBuilding/places/dungeonScene.ts";
import { outpostPieces } from "@iso-engine/generator/voxelBuilding/places/outpostCatalogue.ts";
import { outpostPaint, outpostThing, splitTiles } from "@iso-engine/generator/voxelBuilding/places/outpostScene.ts";
import type { ColoredFace } from "@iso-engine/generator/voxelBuilding/types.ts";
import { areaOf, type Drawings } from "../fire/stage.ts";

const SIGN = "place:";
type V = [number, number, number];
const isDungeon = (id: string): id is DungeonId => Object.hasOwn(DUNGEON_PLACES, id);
/** Whether a quarter of a deck is a dungeon or an outpost; and its id. */
export const isPlace = (quarter: string): boolean => quarter.startsWith(SIGN);
const idOf = (quarter: string) => quarter.slice(SIGN.length);
const fileOf = (id: string): Place => isDungeon(id) ? DUNGEON_PLACES[id] : OUTPOSTS[id as OutpostPeople].place;

const families = new Map<string, Family>();
/** The kinds of a quarter of the towns, or of a place. */
export function familyAt(quarter: string): Family {
  if (!isPlace(quarter)) return QUARTERS[quarter].family;
  let had = families.get(quarter);
  if (!had) {
    const own = familyOf(fileOf(idOf(quarter)));
    // (they stand beside the houses of any age)
    had = { ...own, courts: {}, kinds: Object.fromEntries(Object.entries(own.kinds).filter(([k]) => !["dplace", "dcour", "dparvis"].includes(k)).map(([k, kind]) => [k, { ...kind, age: 1 }])) };
    families.set(quarter, had);
  }
  return had;
}

const names = (id: string): Record<string, string> => isDungeon(id)
  ? { ...CUT_NAMES, ...Object.fromEntries(dungeonPieces(id).map((p) => [p.id.split(":")[2], p.name])) }
  : { ...OUTPOST_CUTS[id as OutpostPeople].names, ...Object.fromEntries(outpostPieces(id as OutpostPeople).map((p) => [p.id, p.name])) };

/** Its pieces for its deck, `target:Name:role,role`: of a dungeon, monsters come from the ruins and the boss from the great work; of an outpost, guards hold the towers and the first hall, the goods lie in the others. */
export function toldOf(id: string): { needs: string; pieces: string } {
  const { halls, work, pieces } = fileOf(id), says = names(id), [a, b, c] = Object.values(halls);
  const hall = (kind: string, roles: string) => `${kind}:${says[kind]}:${roles}`, thing = ({ thing, stamp }: { thing: string; stamp: string }, roles: string) => `${stamp}:${says[thing]}:${roles}`;
  if (isDungeon(id)) return { needs: a[0], pieces: [hall(a[0], "lair"), hall(b[0], "lair,burn"), thing(pieces[0], "decor"), hall(c[0], "home,burn"), hall(a[1], "lair"), hall(c[1], "burn,decor"), ...pieces.slice(1, 2).map((p) => thing(p, "decor")), thing(work, "landmark,lair")].join(";") };
  const { things } = OUTPOSTS[id as OutpostPeople], turret = pieces.find((p) => p.thing === "turret")!, solid = pieces.filter((p) => p !== turret && !things[p.thing].walked);
  return { needs: a[0], pieces: [hall(a[0], "post"), hall(b[0], "store,burn"), thing(turret, "post"), hall(c[0], "home,burn"), thing(solid[0], "store"), hall(a[1], "post,burn"), thing(solid.at(-2)!, "decor"), thing(work, "landmark,post")].join(";") };
}

/** What stands whole, by the tile of it: about the middle of each, as it stands at turn 0. */
function stampTiles(id: string, thing: string, [w, d]: readonly [number, number]): ColoredFace[][] {
  const rng = subRng(1, `deck ${id} ${thing}`), tall = LATE_TALL[thing] ?? 1, place = ([x, y, z]: V): V => [x + w / 2, y + d / 2, z * tall];
  const faces = isDungeon(id) ? paint(DUNGEON_THINGS[thing](subRng(1, thing), w), rng, place) : outpostPaint(outpostThing(id as OutpostPeople, thing)(subRng(1, thing)), rng, ([x, y, z]) => [x + w / 2, y + d / 2, z]);
  const out = Array.from({ length: w * d }, (): ColoredFace[] => []);
  // (what hangs over its edge goes with the nearest of its tiles)
  for (const t of splitTiles(faces)) {
    const x = Math.max(0, Math.min(w - 1, t.x)), y = Math.max(0, Math.min(d - 1, t.y));
    out[y * w + x].push(...t.x === x && t.y === y ? t.faces : t.faces.map((f) => ({ ...f, pts: f.pts.map(([a, b, c]): V => [a + t.x - x, b + t.y - y, c]) })));
  }
  return out;
}

/** The drawings of a place, as those of a quarter (fire/stage.ts); faces under `tiny` square tiles are left out. */
export function placeDrawings(quarter: string, tiny: number): Drawings {
  const id = idOf(quarter), { work, greats, pieces } = fileOf(id), { kinds } = familyAt(quarter), stamps = new Map([work, ...greats, ...pieces].map((s) => [s.stamp, s]));
  const whole = new Map<string, ColoredFace[][]>(), made = new Map<string, { seen: ColoredFace[]; top: number }>();
  const kindOf = (name: string) => { const k = /^([A-Z]\w*?)(?:Lone|End|Line|Turn|Fork|Head)\d+$/.exec(name)?.[1].toLowerCase() ?? ""; return Object.hasOwn(kinds, k) ? k : ""; };
  return {
    layer: kindOf,
    faces(name, turn) {
      const at = `${name} ${turn % 4}`, had = made.get(at), kind = kindOf(name), stamp = stamps.get(kind);
      if (had) return had;
      let all: ColoredFace[] = [];
      if (stamp) {
        if (!whole.has(kind)) whole.set(kind, stampTiles(id, stamp.thing, [kinds[kind].w, kinds[kind].d]));
        all = (whole.get(kind)![+/\d+$/.exec(name)![0]] ?? []).map((f) => ({ ...f, pts: f.pts.map((p) => turnPoint(p as V, turn)) }));
      } else if (kind) {
        const cut = isDungeon(id) ? cutTileFaces : OUTPOST_CUTS[id as OutpostPeople].tileFaces;
        all = cut(name, turn, 0, 0).map((f) => ({ ...f, pts: f.pts.map(([x, y, z]): V => [x - 0.5, y - 0.5, z]) }));
      }
      const own = { seen: all.filter((f) => polyNormal(f.pts).reduce((s, n, i) => s + n * TO_CAMERA[i], 0) > 1e-9 && areaOf(f.pts) > tiny), top: Math.max(0, ...all.map((f) => Math.max(...f.pts.map((p) => p[2])))) };
      made.set(at, own);
      return own;
    },
  };
}

/** One of a kind alone, for its card: its tiles by name. A head has a short piece of its hall behind it. */
export function placeCells(quarter: string, target: string): { x: number; y: number; name: string; turn: number }[] {
  const { kinds, bodies } = familyAt(quarter), kind = kinds[target];
  if (kind.how !== "hall") return Array.from({ length: kind.w * kind.d }, (_, i) => ({ x: i % kind.w, y: Math.floor(i / kind.w), name: `${cap(target)}Lone${i}`, turn: 0 }));
  const head = bodies[target]?.head ?? 0, line = new Map(Array.from({ length: head ? head + 2 : 4 }, (_, y): [string, Core] => [`0,${y}`, { kind: target, unit: 0, ...(y < head ? { head: y } : {}) } as Core]));
  return [...shapeBodies(line, bodies).tiles].map(([k, t]) => { const [x, y] = k.split(",").map(Number); return { x, y, name: t.name, turn: t.turn }; });
}
export const placeOfDeck = (id: string): string => SIGN + id;
