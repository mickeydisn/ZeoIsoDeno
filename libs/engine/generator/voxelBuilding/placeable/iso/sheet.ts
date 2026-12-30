/**
 * The iso pictures of one placeable model, all in one group:
 *   bld_<id>        the whole building (empty stock), at rest
 *   fill_<id>_1..4  over it: its stock at 25, 50, 75, 100 %
 *   base_<id>       the building without its moving parts, and part_<id>_0..3 the frames of those parts
 *   lit_<id>        over it at night: its windows and fires
 *   lvl_<id>_2, _3  over it: the roof and the pieces of levels 2 and 3 (buildings that rise)
 * and, for the building site, site_<size>_0..4: the progress of a site of 1, 2 or 3 tiles a side. Pure.
 */
import { DECOR_SHINE } from "../../../../core/placed/decor.ts";
import { ROCKET } from "../ruleModels.ts";
import type { CartoonFace } from "../../../../asset/cartoon/render.ts";
import { SMOKE_PART } from "../../kits/industry/worksMoving.ts";
import { movingOf } from "../../kits/village/hameau.ts";
import { type SheetRow, singleGroup, singleSheet } from "../../singleSheet.ts";
import type { ColoredFace, Vec3 } from "../../types.ts";
import { hutSign, isoDress } from "./dress.ts";
import { type Dress, levelFaces } from "../levels/faces.ts";
import { isoMonument, monumentPicture, STAGED } from "./monuments.ts";
import { isoViaduct } from "./viaduct.ts";
import { isoBlock } from "./blocks.ts";
import { isoWork } from "./works.ts";
import { heighten, stretched } from "./heights.ts";
import { finished } from "./homes.ts";
import { BANNERS } from "../../../../game/goals/totem.ts";
import { footprintSize, placeableFaces, type PlaceOpts, variantOf } from "../placeable.ts";

const SEED = 1;
/** The rocket is a picture of its pad's footprint, laid over it: its size, and where its stand is in that footprint. */
const ROCKET_SIZE = 1.55, ROCKET_STAND = [2.4, 2, 0.36], PAD = "pas_de_tir";
export const FILLS = [25, 50, 75, 100];
export const FRAMES = 4;
/** What shines at night, and in which colour. */
const LIGHTS: Record<string, [number, number, number]> = { fire: [1, 0.66, 0.18], lit: [1, 0.86, 0.45], glass: [1, 0.86, 0.45] };

const shine = (f: CartoonFace & { material?: string }, own?: readonly [number, number, number]): CartoonFace => (LIGHTS[f.material ?? ""] ? { ...f, color: own ? [...own] : LIGHTS[f.material ?? ""], glow: true } : f);

/** `v` turned by `angle` about the unit of `axis` (Rodrigues). */
function rotate(v: Vec3, axis: Vec3, angle: number): Vec3 {
  const l = Math.hypot(...axis) || 1, [x, y, z] = [axis[0] / l, axis[1] / l, axis[2] / l];
  const c = Math.cos(angle), s = Math.sin(angle), d = (x * v[0] + y * v[1] + z * v[2]) * (1 - c);
  return [v[0] * c + (y * v[2] - z * v[1]) * s + x * d, v[1] * c + (z * v[0] - x * v[2]) * s + y * d, v[2] * c + (x * v[1] - y * v[0]) * s + z * d];
}

/** The faces of a model as the iso sheets draw it (iso/dress.ts), without the drawn puffs of smoke. */
function facesOf(id: string, o: Partial<PlaceOpts>): ColoredFace[] {
  const { w, h } = footprintSize(id, o.size);
  // some are drawn anew for the iso game, at the size of its trains, its plane and its persons
  const faces = isoWork(id, o.fill) ?? isoBlock(id) ?? isoDress(id, placeableFaces(id, { x: 0, y: 0, r: 0, seed: SEED, ...o }).filter((f) => f.part !== SMOKE_PART), w, h);
  return id === ROCKET ? onStand(faces) : faces;
}

/** The rocket of the iso game: as tall as the tower of its pad, where the stand of the pad is (iso/works.ts). */
const onStand = <F extends CartoonFace>(faces: F[]): F[] =>
  faces.map((f) => ({ ...f, pts: f.pts.map((p): Vec3 => [p[0] * ROCKET_SIZE + ROCKET_STAND[0], p[1] * ROCKET_SIZE + ROCKET_STAND[1], p[2] * ROCKET_SIZE + ROCKET_STAND[2]]) }));

function siteRows(): SheetRow[] {
  // one stretch for the whole site, so that it rises evenly
  const k = heighten("chantier");
  return [1, 2, 3].flatMap((size) =>
    [0, ...FILLS].map((fill, i) => ({ label: `site_${size}_${i}`, faces: stretched("chantier", facesOf("chantier", { size, fill }), k), w: size, h: size }))
  );
}

/**
 * The pictures of the town totem (game/goals/totem.ts), by the parts its kit draws: the square and the post on it, the small
 * one and its pennants, or what stands round the square. Every part is centred on its own footprint.
 */
function totemRows(id: string): SheetRow[] {
  const [, form] = id.split("_"), side = footprintSize(id).w;
  const at = (part: string, w = side): CartoonFace[] => {
    const faces = placeableFaces(id, { x: 0, y: 0, r: 0, seed: SEED, part });
    const off = (w - side) / 2;
    return off ? faces.map((f) => ({ ...f, pts: f.pts.map((p): Vec3 => [p[0] + off, p[1] + off, p[2]]) })) : faces;
  };
  const row = (label: string, part: string, w = side, more: Partial<SheetRow> = {}): SheetRow => ({ label: `${label}_${id}`, faces: at(part, w), w, h: w, ...more });
  const lit = (label: string, of: SheetRow): SheetRow => ({ ...of, label: `lit_${label}`, faces: of.faces.map((f) => shine(f)), keep: (f) => !!f.glow, over: undefined });
  if (form === "props") {
    const fire = row("fire", "fire");
    return [row("bld", "thing"), row("seat", "seat"), fire, lit(`fire_${id}`, fire), row("thing", "thing"), ...BANNERS.map((c) => row(`banner_${c}`, `banner_${c}`))];
  }
  const bld = row("bld", "whole"), stages = [1, 2, 3].map((n): SheetRow => ({ ...row("stage", `build${n}`), label: `stage_${id}_${n}` }));
  if (form === "square") return [bld, row("floor", "floor"), row("core", "core", 3), lit(`core_${id}`, row("core", "core", 3)), ...stages];
  return [bld, ...BANNERS.map((c) => row(`sign_${c}`, `sign_${c}`, side, { over: `bld_${id}` })), ...stages];
}

/** The pictures of a monument while each of its stages is built. */
const stageRows = (id: string): SheetRow[] => Array.from({ length: STAGED[id] ?? 0 }, (_, i) => ({ label: `stage_${id}_${i + 1}`, ...isoMonument(id, i + 1)! }));

/** Every picture of the model as faces, nothing drawn yet. */
export function modelRows(id: string, dress?: Dress): SheetRow[] {
  if (/^totem_(square|small|props)/.test(id)) return totemRows(id);
  const { w, h } = footprintSize(id === ROCKET ? PAD : id), at = (fill?: number) => facesOf(id, { fill });
  const built = monumentPicture(id, w);
  if (built) return [{ label: `bld_${id}`, faces: built, w, h }, ...stageRows(id)];
  const fills = id !== "chantier" && JSON.stringify(at(0)) !== JSON.stringify(at(100));
  const faces = at(fills ? 0 : undefined), bld = `bld_${id}`;
  // as tall as the persons of the iso game want it: one stretch for all the pictures of the model
  const tall = heighten(id === ROCKET ? PAD : id);
  const row = (label: string, more: Partial<SheetRow> = {}): SheetRow => {
    const made: SheetRow = { label, faces, w, h, ...more };
    const risen = stretched(id, made.faces, tall);
    const done = finished(id, risen as ColoredFace[]);
    // at night, the windows the last dressing has added shine too
    return { ...made, faces: label === `lit_${id}` ? done.map((f) => shine(f, DECOR_SHINE[id])) : done };
  };
  const rows = [row(bld)];
  if (fills) FILLS.forEach((fill, k) => rows.push(row(`fill_${id}_${k + 1}`, { faces: at(fill), over: bld })));

  const parts = (movingOf(id, variantOf(SEED, id))?.parts ?? []).filter((p) => !p.lamp);
  const moving = new Set(parts.map((p) => p.part));
  if (faces.some((f) => f.part !== undefined && moving.has(f.part))) {
    // the pivots are in the model's frame: same shift as placeableFaces
    const mid: Vec3 = [(Math.max(w, 1) - 1) / 2, (Math.max(h, 1) - 1) / 2, 0];
    rows[0].anim = { base: `base_${id}`, part: `part_${id}`, frames: FRAMES, speed: parts[0].speed };
    rows.push(row(`base_${id}`, { faces: faces.filter((f) => !moving.has(f.part!)) }));
    for (let k = 0; k < FRAMES; k++) {
      const turned = faces.map((f): CartoonFace & { moves?: boolean } => {
        const part = parts.find((p) => p.part === f.part);
        if (!part) return f;
        const angle = part.swing ? Math.sin((2 * Math.PI * k) / FRAMES) * part.swing : (k * Math.PI) / 2 / FRAMES;
        const pivot: Vec3 = [part.pivot[0] + mid[0], part.pivot[1] + mid[1], part.pivot[2]];
        const pts = f.pts.map((p) => {
          const q = rotate([p[0] - pivot[0], p[1] - pivot[1], p[2] - pivot[2]], part.axis, angle);
          return [q[0] + pivot[0], q[1] + pivot[1], q[2] + pivot[2]] as Vec3;
        });
        return { ...f, pts, moves: true };
      });
      rows.push(row(`part_${id}_${k}`, { faces: turned, keep: (f) => !!(f as { moves?: boolean }).moves }));
    }
  }

  if (faces.some((f) => LIGHTS[f.material ?? ""])) {
    const lit = faces.map((f) => shine(f, DECOR_SHINE[id]));
    rows.push(row(`lit_${id}`, { faces: lit, keep: (f) => !!f.glow }));
  }
  if (dress) {
    // the awnings of a level would bar the mouth of the engine shed: its levels add nothing
    for (const level of [2, 3] as const) rows.push(row(`lvl_${id}_${level}`, { faces: [...(id === "atelier_locomotives" ? faces as ColoredFace[] : levelFaces(faces as ColoredFace[], level, w, h, dress)), ...hutSign(id, level, w, h).map((f) => ({ ...f, pts: f.pts.map((p) => [p[0], p[1], p[2] * 1.2 / tall] as Vec3) }))], over: bld }));
  }
  // a monument with pictures of its stages (Piles, Arches, Voie)
  if (id === "viaduc") for (const stage of [1, 2, 3] as const) rows.push(row(`stage_${id}_${stage}`, { faces: isoViaduct(stage) }));
  else rows.push(...stageRows(id));
  return id === "chantier" ? [...rows, ...siteRows()] : rows;
}

/** The faces of the building's picture before anything rises (what the 3D draws), for the tests. */
export const drawnFaces = (id: string): CartoonFace[] => facesOf(id, {});

/** The faces of the building's own picture as the sheet draws them: what a test measures. */
export function isoFaces(id: string): CartoonFace[] {
  const faces = facesOf(id, {});
  const risen = stretched(id, faces, heighten(id));
  return finished(id, risen);
}

/** The sheet and the Asset Manager group of model `id`. */
export const isoSheet = (id: string, mgroup?: string, dress?: Dress) => singleSheet(singleGroup(id), modelRows(id, dress), mgroup);
