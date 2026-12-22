/**
 * The "ages" kit: the buildings of ages 4 and 5, the relics and the decoration walls, each drawn in one piece
 * around the middle of its footprint. The parameter `piece` picks it, `fill` (0 to 100) grows the output pile.
 * The pieces live in city.ts, city_fire.ts, caravans.ts, harbour.ts and relics.ts: ONE list, `PIECES` below.
 */
import { pick, subRng } from "../../../asset/voxelEnv/params.ts";
import type { Primitive } from "../../../asset/voxelEnv/types.ts";
import type { ParamTree, TileShape } from "../types.ts";
import type { BuildingArchetype, KitContext } from "./kit.ts";
import { bourg } from "./bourg.ts";
import { variantOfSeed } from "./hameau.ts";
import { clamp01, mirrored } from "./hameau_outils.ts";
import { shadeHollows } from "./rustique.ts";
import type { AgePiece } from "./age_tools.ts";
import { CITY } from "./city.ts";
import { CITY_FIRE } from "./city_fire.ts";
import { CARAVANS } from "./caravans.ts";
import { HARBOUR } from "./harbour.ts";
import { RELICS } from "./relics.ts";

const PIECES: Record<string, AgePiece> = { ...CITY, ...CITY_FIRE, ...CARAVANS, ...HARBOUR, ...RELICS };

/** The names of the pieces the kit can draw. */
export const AGES_PIECES = Object.keys(PIECES);

/** New colours of these ages (the others come from the town kit). */
const PALETTE: Record<string, string> = {
  paper: "#efe8d4", ink: "#3a3340", bookRed: "#a23d2c", bookBlue: "#3f5f86", bookGreen: "#4f7349", bookOchre: "#c0903a",
  sand: "#e3cb8a", salt: "#f2f1ea", brine: "#a9c6c4", glassHot: "#ff9a35", pane: "#8fd2c8", paneB: "#5fb0b8",
  sootStone: "#56504c", steelBlue: "#6f7c8c", steelHi: "#a9b6c6", brass: "#d0a548", verdigris: "#5f9a82",
  sail: "#e9dfc2", sailStripe: "#b8553a", sailBlue: "#4f7590", sailOchre: "#cf9a45", flagRed: "#b4452f", flagOchre: "#d0a030",
  needleRed: "#c0392b", needleWhite: "#ece8dc", sea: "#4d86a6", land: "#a88a52", cheese: "#f0c752", cheeseRind: "#d89a35", cheeseDark: "#c08a28",
  tin: "#aab0b4", grass: "#6f8f45", foliage: "#557a34", fruitRed: "#c23a2e", fruitOrange: "#e89128",
  glaze: "#8a5a34", glazeBlue: "#56707c", cork: "#c8a672", jam: "#8c2f35", adobe: "#c99a6a", camel: "#c2975f", camelDark: "#9c7445",
  lightBeam: "#ffe9a0", hullWhite: "#dfe3e4", hullOrange: "#e06a2a", moss: "#62803f",
};

const PLAIN = Object.keys(PALETTE).filter((k) => !["sand", "salt", "sootStone", "sail", "sailStripe", "sailBlue", "sailOchre", "grass", "foliage", "adobe", "moss"].includes(k));

export const ages: BuildingArchetype = {
  id: "ages",
  label: "Ages 4 and 5: the stone city, the caravans, relics and decoration walls",
  defaults: { piece: "papeterie", fill: 60, shade: { faceJitter: 0.05, heightAO: 0.16 } } as ParamTree,
  palette: { ...bourg.palette, ...PALETTE },
  materials: {
    ...bourg.materials,
    ...Object.fromEntries(PLAIN.map((k) => [k, "plain" as const])),
    sand: "soil", salt: "plain", sootStone: "masonry", sail: "hide", sailStripe: "hide", sailBlue: "hide", sailOchre: "hide",
    grass: "leaf", foliage: "leaf", adobe: "plaster", moss: "leaf",
  },
  generate(params: ParamTree, _shape: TileShape, ctx: KitContext): Primitive[] {
    const make = PIECES[String(params.piece ?? "papeterie")] ?? PIECES.papeterie;
    const fill = clamp01(pick(params.fill, subRng(ctx.seed, "remplissage"), 60) / 100);
    const prims = shadeHollows(make(subRng(ctx.seed, "ages"), subRng(1, "ages-tas"), fill));
    // variant 2 is the east-west mirror; the fronts, the gates and the sails stay on the south
    return variantOfSeed(ctx.seed) === 1 ? mirrored(prims, "x") : prims;
  },
};
