/** The tile step of the terrain generator (generate.ts): relief, biome, colour and item of each sample. Pure. */
import { hslToRgb, rgbToHsl } from "../../../core/color.ts";
import { depositAmount, depositAt } from "./deposits.ts";
import { type CompiledMap, curveLevel } from "./compile.ts";
import { FORD_SALT, type NoiseGrid, noiseGrid, riverScale, slow } from "./noise.ts";

export interface TilesGrid {
  peakLocal: Float64Array;
  peakValue: Float64Array;
  /** Index in PEAK_TYPES. */
  peakType: Uint8Array;
  climate: Uint8Array;
  biome: Uint8Array;
  genLvl: Float64Array;
  genLvlWater: Float64Array;
  genLvl2: Float64Array;
  biomeRgb: Uint8Array;
  rgb: Uint8Array;
  item: Int16Array;
}

/** The biome of one tile, looked at alone; -1 in the water. */
function biomeOf(cm: CompiledMap, x: number, y: number): number {
  const bare = { ...cm, deposits: null };
  const one = tilesGrid(bare, noiseGrid(bare, { x0: x, y0: y, w: 1, h: 1, step: 1 }));
  const wet = one.peakType[0] === 1 || one.biome[0] === cm.special.ocean || one.biome[0] === cm.special.river;
  return wet ? -1 : one.biome[0];
}

/** The pieces of ore in the tile (x, y) of the world (0: none). */
export function oreAmountAt(cm: CompiledMap, x: number, y: number): number {
  const at = (a: number, b: number) => biomeOf(cm, a, b);
  return cm.deposits ? depositAmount(cm.deposits, x, y, at(x, y), at) : 0;
}

export function tilesGrid(cm: CompiledMap, ng: NoiseGrid): TilesGrid {
  const biomeAt = (x: number, y: number): number => biomeOf(cm, x, y);
  const n = ng.w * ng.h;
  const { world, relief, biomes } = cm.conf;
  const pk = relief.peak, cv = relief.curve;
  const waterLvl = world.waterLvl, mountLvl = world.mountLvl;
  const out: TilesGrid = {
    peakLocal: new Float64Array(n),
    peakValue: new Float64Array(n),
    peakType: new Uint8Array(n),
    climate: new Uint8Array(n),
    biome: new Uint8Array(n),
    genLvl: new Float64Array(n),
    genLvlWater: new Float64Array(n),
    genLvl2: new Float64Array(n),
    biomeRgb: new Uint8Array(n * 3),
    rgb: new Uint8Array(n * 3),
    item: new Int16Array(n).fill(-1),
  };
  const items = cm.conf.items.items, banks = cm.conf.items.banks;
  const c = new Uint8Array(4);

  // mixed biomes share the relief of the plain, or the ground would be spikes at their edges
  const oneRelief = cm.conf.biomes.climate?.patch ? cm.scales[cm.matrix[3 * 8 + 3]] : null;
  const own = new Set([cm.special.ocean, cm.special.mount, cm.special.beach, cm.special.mountEdge, cm.special.river]);
  for (let k = 0; k < n; k++) {
    const rLvl = ng.raw.rLvl[k], rLvl2 = ng.raw.rLvl2[k];
    const fLvl = ng.fLvl[k];

    // genTilePeak
    const eroLvl = ng.raw.rErosion[k];
    const peakLvl = ng.raw.rPeak[k];
    const peakLocal: number = (1 - eroLvl) * peakLvl;
    let peakType = 0, peakValue = 0;
    // world position of the tile, and this tile's river width (the setting, times the width changes)
    const wx = ng.x0 + (k % ng.w) * ng.step, wy = ng.y0 + Math.floor(k / ng.w) * ng.step;
    const riverPeak = pk.riverPeak * riverScale(cm, wx, wy);
    // a ford: a stretch of the river that is shallow gravel instead of water
    // a natural land has no ford at the level of the sea: it would be a dam of sand across the estuary
    const ford = pk.riverFord > 0 && !(cm.conf.world.shape?.natural && fLvl < waterLvl + 6) && slow(cm, wx, wy, 60, FORD_SALT) > 1 - 4.5 * pk.riverFord;
    let sand = false;
    if (peakLocal < riverPeak && eroLvl > pk.riverErosion) {
      const factor = 1 - peakLocal * (1 / riverPeak);
      if (ford) {
        // walkable: not a river tile, a little under the banks
        peakValue = -pk.riverBase;
        sand = true;
      } else {
        peakType = 1;
        peakValue = -(pk.riverDepth * factor + pk.riverBase);
      }
    } else if (pk.riverSand > 0 && eroLvl > pk.riverErosion && peakLocal < riverPeak * (1 + pk.riverSand) && slow(cm, wx, wy, 14, 3.7) > 0.15) {
      // a sand bar on the bank
      sand = true;
    } else if (peakLocal < pk.talusPeak && eroLvl < pk.talusErosion) {
      const factor = 1 - peakLocal * (1 / pk.talusPeak);
      peakType = 2;
      peakValue = pk.talusHeight * factor;
    } else if (peakLocal > pk.hillPeak) {
      let factor = (peakLocal - pk.hillPeak) * (1 / (1 - pk.hillPeak));
      factor = 1 - Math.pow(1 - factor, pk.hillPow);
      peakType = 3;
      peakValue = pk.hillHeight * factor + pk.hillBase;
    }
    out.peakLocal[k] = peakLocal;
    out.peakType[k] = peakType;
    out.peakValue[k] = peakValue;

    // genRawBiome
    const lvl = Math.floor(fLvl);
    const mod = 32;
    const fTemp = ng.fTemp[k], fHydro = ng.fHydro[k];
    const temp = (fTemp - fTemp % mod) / mod;
    const hydro = (fHydro - fHydro % mod) / mod;
    const climate = cm.matrix[temp * 8 + hydro];
    let biome = climate;
    if (lvl < waterLvl) biome = cm.special.ocean;
    else if (lvl > mountLvl) biome = cm.special.mount;
    else if (lvl >= waterLvl && lvl < waterLvl + biomes.beachBand) {
      biome = cm.special.beach;
    } else if (lvl == mountLvl) biome = cm.special.mountEdge;
    else if (peakValue < 0 && !sand) biome = cm.special.river;
    else if (sand) biome = cm.special.beach;
    out.climate[k] = climate;
    out.biome[k] = biome;

    // genLvl
    {
      const rawLvl = rLvl * 256;
      const rawLvlMod = fLvl;
      let g = 0;
      if (rawLvlMod < cv.pivot) {
        g = cv.sea * Math.pow(rawLvl - cv.pivot, 3) + cv.base;
      } else g = cv.land * Math.pow(rawLvl - cv.pivot, 2) + cv.base;
      let water = g;
      if (rawLvlMod < waterLvl) {
        g -= cv.waterGap;
        water = waterLvl;
      } else if (rawLvlMod > waterLvl) {
        if (peakType === 1) {
          water = g - cv.waterGap;
          g = g - cv.waterGap + peakValue;
        } else {
          g += peakValue;
          water = g;
        }
      }
      out.genLvl[k] = g;
      out.genLvlWater[k] = water;
    }

    // genLvlScale
    {
      const rawLvl = rLvl * 255;
      const r2 = 0.5 - (rLvl2 < .5 ? rLvl2 : 1 - rLvl2);
      // The game's bands M1_M2 and M2_T get the mountain ridge: bytes over the mountain level.
      let v = curveLevel(oneRelief && !own.has(biome) ? oneRelief : cm.scales[biome], fLvl, rawLvl);
      if (fLvl > mountLvl) v += r2 * relief.ridgeMountain;
      v += r2 * relief.ridgeAll;
      v = v * relief.gain;
      out.genLvl2[k] = v;
    }

    // genColor
    const col = cm.colors[biome](fLvl, 0);
    c[0] = col[0], c[1] = col[1], c[2] = col[2];
    out.biomeRgb[k * 3] = c[0],
      out.biomeRgb[k * 3 + 1] = c[1],
      out.biomeRgb[k * 3 + 2] = c[2];
    const hsl = rgbToHsl(c[0], c[1], c[2]);
    c.set(hslToRgb(hsl[0], hsl[1] * biomes.saturation, hsl[2]));
    out.rgb[k * 3] = c[0], out.rgb[k * 3 + 1] = c[1], out.rgb[k * 3 + 2] = c[2];

    // genItems: the biome's conditions, last added first.
    const flore = ng.raw.rFlore[k] * 255;
    // nothing grows in the water; along it, a bare bank where only the plants of the edge stand
    const river = eroLvl > pk.riverErosion ? peakLocal / riverPeak : Infinity;
    const bank = banks ? river < banks.river || lvl < waterLvl + banks.sea : false;
    // a deposit takes its tiles before the plants
    if (cm.deposits && !bank && peakType !== 1 && lvl >= waterLvl) {
      const ore = depositAt(cm.deposits, ng.x0 + (k % ng.w) * ng.step, ng.y0 + Math.floor(k / ng.w) * ng.step, biome, biomeAt);
      if (ore >= 0) {
        out.item[k] = ore;
        continue;
      }
    }
    for (const ii of cm.itemsByBiome[biome]) {
      const it = items[ii];
      // the middle of the water stays open, the edge has its reeds
      if (bank && (lvl < waterLvl || river < 0.75 || river > 1.35 || !cm.edgeItem[ii])) continue;
      if (
        (flore * 1024 | 0) % it.flore.mod == it.flore.eq &&
        flore >= it.flore.min && flore < it.flore.max &&
        fLvl >= it.l[0] && fLvl < it.l[1]
      ) {
        out.item[k] = ii;
        break;
      }
    }
  }
  return out;
}
