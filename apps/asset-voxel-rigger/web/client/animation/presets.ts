/**
 * Animation preset library.
 * Compact degree-string definitions are expanded into 4-frame Pose arrays.
 */

import type { Pose, PoseDef, PresetFactory, Vec3 } from "../types.ts";
import { poseOf, cycle, Q, FR, CY, mirror } from "./pose.ts";
import type * as THREE from "three";

type JointMap = Record<string, THREE.Group>;

/** Helpers shared across action presets */
const aR = (s: number, e: number, w: number, z = 8) =>
  `shR:${s},0,${z} elR:${e} wrR:${w} `;
const aL = (s: number, e: number, w = 0, z = -8) =>
  `shL:${s},0,${z} elL:${e} wrL:${w} `;
const ST =
  "hpL:-25 knL:35 anL:-10 hpR:20 knR:40 anR:-20 ";
const LG = "hpL:-6 knL:12 hpR:-6 knR:12 ";
const hold = aR(-60, -90, 60) + aL(-60, -90, 0, -10);

function crouch(
  dy: number,
  h: number,
  k: number,
  w: number,
  c: number,
  sh: number,
  el: number,
  hd: number,
): PoseDef {
  return {
    dy,
    hpL: [h, 0, 0],
    hpR: [h, 0, 0],
    knL: [k, 0, 0],
    knR: [k, 0, 0],
    anL: [-(h + k), 0, 0],
    anR: [-(h + k), 0, 0],
    waist: [w, 0, 0],
    chest: [c, 0, 0],
    head: [hd, 0, 0],
    shL: [sh, 0, -0.1],
    shR: [sh, 0, 0.1],
    elL: [el, 0, 0],
    elR: [el, 0, 0],
    hairB: [-w * 0.6, 0, 0],
  };
}

const guard: PoseDef = {
  shL: [-0.7, 0, -0.1],
  elL: [-1.9, 0, 0],
  hpL: [-0.25, 0, -0.1],
  knL: [0.45, 0, 0],
  anL: [-0.2, 0, 0],
  hpR: [0.2, 0, 0.1],
  knR: [0.5, 0, 0],
  anR: [-0.3, 0, 0],
  dy: -0.8,
};

// Walk / Run base poses (radians, pre-conversion era)
const WA: PoseDef = {
  dy: -0.2,
  hpL: [-0.55, 0, 0],
  knL: [0.15, 0, 0],
  anL: [-0.1, 0, 0],
  hpR: [0.5, 0, 0],
  knR: [0.7, 0, 0],
  anR: [0.35, 0, 0],
  toeR: [-0.35, 0, 0],
  shL: [0.55, 0, 0],
  elL: [-0.5, 0, 0],
  shR: [-0.55, 0, 0],
  elR: [-0.7, 0, 0],
  waist: [0, 0.08, 0],
  chest: [0, 0.1, 0],
  head: [0, -0.1, 0],
  hairB: [-0.15, 0, 0],
};

const WB: PoseDef = {
  dy: 0.35,
  hpL: [0.1, 0, 0],
  knL: [0.2, 0, 0],
  hpR: [-0.15, 0, 0],
  knR: [1.15, 0, 0],
  anR: [0.3, 0, 0],
  shL: [0.1, 0, 0],
  elL: [-0.4, 0, 0],
  shR: [-0.1, 0, 0],
  elR: [-0.5, 0, 0],
  hairB: [0.3, 0, 0],
  hairF: [-0.2, 0, 0],
};

const RA: PoseDef = {
  dy: 0.3,
  waist: [0.2, 0, 0],
  chest: [0.15, 0.15, 0],
  head: [-0.2, 0, 0],
  hpL: [-1, 0, 0],
  knL: [0.6, 0, 0],
  anL: [-0.3, 0, 0],
  hpR: [0.7, 0, 0],
  knR: [1.7, 0, 0],
  anR: [0.7, 0, 0],
  toeR: [-0.6, 0, 0],
  shL: [0.9, 0, -0.1],
  elL: [-1.6, 0, 0],
  shR: [-1.1, 0, 0.1],
  elR: [-1.5, 0, 0],
  hairB: [0.6, 0, 0],
  hairF: [-0.4, 0, 0],
};

const RB: PoseDef = {
  dy: -0.4,
  waist: [0.2, 0, 0],
  chest: [0.15, 0, 0],
  head: [-0.2, 0, 0],
  hpL: [-0.2, 0, 0],
  knL: [0.5, 0, 0],
  anL: [-0.2, 0, 0],
  hpR: [-1.1, 0, 0],
  knR: [1.8, 0, 0],
  anR: [0.3, 0, 0],
  shL: [0.2, 0, -0.1],
  elL: [-1.6, 0, 0],
  shR: [-0.2, 0, 0.1],
  elR: [-1.6, 0, 0],
  hairB: [0.4, 0, 0],
};

/**
 * Build the full preset map once joints are available.
 */
export function buildPresets(
  joints: JointMap,
  names: string[],
): Record<string, PresetFactory> {
  const p = (d: PoseDef) => poseOf(joints, names, d);
  const cyc = (a: PoseDef, b: PoseDef) => cycle(joints, names, a, b);
  const fr = (...frames: string[]) => FR(joints, names, ...frames);
  const cy = (a: string, b: string) => CY(joints, names, a, b);

  return {
    Idle: () =>
      [0, 0.12, 0.2, 0.12].map((d) =>
        p({
          dy: d * 0.4,
          chest: [-d * 0.1, 0, 0],
          head: [d * 0.1, 0, 0],
          shL: [0, 0, -0.1],
          shR: [0, 0, 0.1],
          elL: [-0.15, 0, 0],
          elR: [-0.15, 0, 0],
          hairB: [d * 0.6, 0, 0],
        })
      ),

    Walk: () => cyc(WA, WB),
    Run: () => cyc(RA, RB),

    Jump: () =>
      [
        {
          dy: -2.5,
          hpL: [-1, 0, 0],
          hpR: [-1, 0, 0],
          knL: [1.9, 0, 0],
          knR: [1.9, 0, 0],
          anL: [-0.9, 0, 0],
          anR: [-0.9, 0, 0],
          waist: [0.3, 0, 0],
          chest: [0.2, 0, 0],
          shL: [0.9, 0, -0.1],
          shR: [0.9, 0, 0.1],
          elL: [-0.3, 0, 0],
          elR: [-0.3, 0, 0],
          hairB: [-0.3, 0, 0],
        },
        {
          dy: 1.5,
          anL: [0.6, 0, 0],
          anR: [0.6, 0, 0],
          toeL: [0.3, 0, 0],
          toeR: [0.3, 0, 0],
          shL: [-1, 0, -0.3],
          shR: [-1, 0, 0.3],
          elL: [-0.6, 0, 0],
          elR: [-0.6, 0, 0],
          chest: [-0.1, 0, 0],
          hairB: [0.5, 0, 0],
        },
        {
          dy: 3,
          hpL: [-0.5, 0, 0],
          hpR: [-0.3, 0, 0],
          knL: [0.9, 0, 0],
          knR: [0.7, 0, 0],
          anL: [0.3, 0, 0],
          anR: [0.3, 0, 0],
          shL: [0, 0, -2.5],
          shR: [0, 0, 2.5],
          head: [-0.15, 0, 0],
          hairB: [0.7, 0, 0],
          hairF: [-0.5, 0, 0],
        },
        {
          dy: -2,
          hpL: [-0.9, 0, 0],
          hpR: [-0.9, 0, 0],
          knL: [1.7, 0, 0],
          knR: [1.7, 0, 0],
          anL: [-0.8, 0, 0],
          anR: [-0.8, 0, 0],
          waist: [0.25, 0, 0],
          chest: [0.2, 0, 0],
          shL: [-0.5, 0, -0.2],
          shR: [-0.5, 0, 0.2],
          elL: [-0.5, 0, 0],
          elR: [-0.5, 0, 0],
          hairB: [-0.4, 0, 0],
        },
      ].map(p),

    Punch: () =>
      [
        { ...guard, shR: [-0.7, 0, 0.1], elR: [-1.9, 0, 0] },
        {
          ...guard,
          chest: [0, 0.45, 0],
          waist: [0, 0.2, 0],
          shR: [-0.4, 0, 0.2],
          elR: [-2.2, 0, 0],
          hairB: [0.2, 0, 0],
        },
        {
          ...guard,
          chest: [0, -0.55, 0],
          waist: [0, -0.2, 0],
          head: [0, 0.3, 0],
          shR: [-1.5, 0, 0.05],
          elR: [-0.1, 0, 0],
          dz: 0.4,
          hpL: [-0.5, 0, -0.1],
          hairB: [0.3, 0, 0],
        },
        {
          ...guard,
          chest: [0, -0.2, 0],
          shR: [-0.9, 0, 0.1],
          elR: [-1.5, 0, 0],
        },
      ].map(p),

    Crouch: () =>
      [
        crouch(-0.5, -0.4, 0.8, 0.1, 0.1, -0.2, -0.3, 0),
        crouch(-2.5, -1, 1.9, 0.2, 0.2, -0.4, -0.4, 0),
        crouch(-3.9, -1.4, 2.4, 0.4, 0.3, -0.5, -0.8, -0.3),
        crouch(-4.1, -1.3, 2.5, 0.6, 0.4, -0.9, -0.4, -0.4),
      ].map(p),

    Climb: () =>
      cy(
        "dy:.2 chest:6 head:-25 shR:-165,0,12 elR:-8 shL:-105,0,-12 elL:-85 hpR:-75 knR:95 anR:-10 hpL:-8 knL:15 anL:-5 hairB:20",
        "dy:.7 chest:4 head:-22 shR:-140,0,10 elR:-40 shL:-140,0,-10 elL:-40 hpR:-45 knR:65 anR:-10 hpL:-30 knL:55 anL:-10 hairB:10",
      ),

    "Climb jetpack": () =>
      fr(
        "dy:1 chest:-8 head:-20 shR:-160,0,14 elR:-12 shL:-150,0,-14 elL:-14 hpR:12 knR:35 anR:30 hpL:-5 knL:20 anL:25 hairB:70 hairF:40",
        "dy:1.6 chest:-6 head:-24 shR:-165,0,14 elR:-8 shL:-155,0,-14 elL:-10 hpR:-8 knR:25 anR:28 hpL:10 knL:40 anL:30 hairB:80 hairF:50",
        "dy:1.1 chest:-9 head:-20 shR:-158,0,14 elR:-14 shL:-152,0,-14 elL:-12 hpR:8 knR:30 anR:30 hpL:-8 knL:25 anL:25 hairB:70 hairF:40",
        "dy:1.5 chest:-6 head:-23 shR:-165,0,14 elR:-8 shL:-155,0,-14 elL:-10 hpR:-6 knR:28 anR:28 hpL:12 knL:38 anL:30 hairB:80 hairF:50",
      ),

    Fall: () =>
      cy(
        "shR:-150,0,60 elR:-30 shL:-150,0,-75 elL:-45 hpL:-30 knL:60 anL:20 hpR:-8 knR:25 anR:10 chest:-12 head:-20 hairB:140 hairF:100",
        "dy:.3 shR:-170,0,85 elR:-20 shL:-135,0,-55 elL:-35 hpL:-12 knL:30 anL:20 hpR:-32 knR:65 anR:15 chest:-14 head:-15 hairB:155 hairF:110",
      ),

    Sneak: () =>
      cy(
        "dy:-2 chest:25 waist:12 head:-22 hpL:-60 knL:100 anL:-40 hpR:-10 knR:60 anR:-50 shL:-25,0,-10 elL:-70 shR:-35,0,10 elR:-65",
        "dy:-1.8 chest:25 waist:12 head:-22 hpL:-30 knL:60 anL:-30 hpR:-70 knR:105 anR:-35 shL:-30,0,-10 elL:-70 shR:-30,0,10 elR:-65",
      ),

    Fly: () =>
      fr(
        "dy:3.2 hips:22 waist:6 chest:8 head:-18 hpL:12 knL:35 anL:20 hpR:6 knR:50 anR:25 shL:12,0,-14 elL:-25 shR:12,0,14 elR:-25 hairB:70",
        "dy:3.7 hips:22 waist:6 chest:8 head:-18 hpL:8 knL:45 anL:20 hpR:12 knR:35 anR:25 shL:16,0,-18 elL:-30 shR:16,0,18 elR:-30 hairB:80",
        "dy:3.3 hips:24 waist:6 chest:8 head:-20 hpL:6 knL:50 anL:25 hpR:12 knR:35 anR:20 shL:12,0,-14 elL:-25 shR:12,0,14 elR:-25 hairB:70",
        "dy:2.9 hips:20 waist:6 chest:8 head:-16 hpL:12 knL:35 anL:20 hpR:8 knR:45 anR:25 shL:8,0,-12 elL:-22 shR:8,0,12 elR:-22 hairB:60",
      ),

    Swim: () =>
      cy(
        "dy:1 hips:72 head:-60 shR:-175,0,5 elR:-5 shL:25,0,-5 elL:-10 hpL:14 knL:22 hpR:-6 knR:12 hairB:-20",
        "dy:1 hips:72 head:-60 shR:-100,0,5 elR:-60 shL:-100,0,-5 elL:-60 hpL:-6 knL:12 hpR:14 knR:22 hairB:-20",
      ),

    Laugh: () =>
      fr(
        "dy:.3 head:-28 chest:-14 waist:-6 shL:-30,0,-8 elL:-100 shR:-30,0,8 elR:-100 hairB:15 " + LG,
        "dy:-.2 head:-12 chest:-4 waist:2 shL:-34,0,-8 elL:-104 shR:-34,0,8 elR:-104 hairB:-5 hpL:-8 knL:16 hpR:-8 knR:16",
        "dy:.3 head:-30 chest:-15 waist:-6 shL:-30,0,-8 elL:-100 shR:-30,0,8 elR:-100 hairB:15 " + LG,
        "dy:-.2 head:-10 chest:-3 waist:2 shL:-34,0,-8 elL:-104 shR:-34,0,8 elR:-104 hairB:-5 hpL:-8 knL:16 hpR:-8 knR:16",
      ),

    Cry: () =>
      fr(
        "dy:-.1 head:38 chest:12 waist:6 shL:-85,0,-6 elL:-140 shR:-95,0,6 elR:-135 hairF:30 " + LG,
        "dy:-.3 head:32 chest:14 waist:8 shL:-95,0,-6 elL:-138 shR:-85,0,6 elR:-142 hairF:35 " + LG,
        "dy:-.1 head:38 chest:12 waist:6 shL:-85,0,-6 elL:-140 shR:-95,0,6 elR:-135 hairF:30 " + LG,
        "dy:-.3 head:32 chest:14 waist:8 shL:-95,0,-6 elL:-138 shR:-85,0,6 elR:-142 hairF:35 " + LG,
      ),

    Angry: () =>
      fr(
        "dy:-.2 head:12 chest:10 waist:6 shL:15,0,-22 elL:-35 shR:15,0,22 elR:-35 hpL:-20 knL:40 anL:-20 hpR:5 knR:10 clavL:-8 clavR:8 hairF:20",
        "dy:-.5 head:14 chest:14 waist:6 shL:25,0,-28 elL:-40 shR:25,0,28 elR:-40 hpL:5 knL:10 hpR:-20 knR:40 anR:-20 clavL:-8 clavR:8 hairF:25",
        "dy:-.2 head:12 chest:10 waist:6 shL:15,0,-22 elL:-35 shR:15,0,22 elR:-35 hpL:-20 knL:40 anL:-20 hpR:5 knR:10 clavL:-8 clavR:8 hairF:20",
        "dy:-.5 head:14 chest:14 waist:6 shL:25,0,-28 elL:-40 shR:25,0,28 elR:-40 hpL:5 knL:10 hpR:-20 knR:40 anR:-20 clavL:-8 clavR:8 hairF:25",
      ),

    Love: () =>
      cy(
        "dy:.2 head:0,0,10 chest:2,0,5 shL:-55,0,25 elL:-120 shR:-55,0,-25 elR:-120 " + LG,
        "dy:-.1 head:0,0,8 chest:2,0,4 shL:-60,0,22 elL:-125 shR:-60,0,-22 elR:-125 " + LG,
      ),

    Hello: () =>
      fr(
        "head:0,10,-8 chest:0,6 shR:-10,0,150 elR:-25,0,30 shL:5,0,-12 elL:-15 hairB:10",
        "head:0,10,-8 chest:0,6 shR:-10,0,150 elR:-25,0,-30 shL:5,0,-12 elL:-15 hairB:10",
        "head:0,10,-8 chest:0,6 shR:-10,0,150 elR:-25,0,30 shL:5,0,-12 elL:-15 hairB:10",
        "head:0,10,-8 chest:0,6 shR:-10,0,150 elR:-25,0,-30 shL:5,0,-12 elL:-15 hairB:10",
      ),

    "Point at you": () =>
      fr(
        "head:0,-8 chest:0,-10 shR:-90,0,2 elR:0 shL:15,0,-30 elL:-90",
        "dy:.15 head:5,-8 chest:0,-10 shR:-86,0,2 elR:-4 shL:15,0,-30 elL:-90",
        "head:0,-8 chest:0,-10 shR:-90,0,2 elR:0 shL:15,0,-30 elL:-90",
        "dy:.15 head:5,-8 chest:0,-10 shR:-94,0,2 elR:0 shL:15,0,-30 elL:-90",
      ),

    Sick: () =>
      fr(
        "dy:-.4 waist:22 chest:20 head:32 shL:-30,0,8 elL:-115 shR:6,0,20 elR:-20 hpL:-12 knL:25 hpR:-8 knR:20 hairF:35 hairB:-15",
        "dy:-.7 waist:25,0,-4 chest:22,0,8 head:36,0,-8 shL:-30,0,8 elL:-115 shR:6,0,20 elR:-20 hpL:-12 knL:25 hpR:-8 knR:20 hairF:40 hairB:-15",
        "dy:-.4 waist:22 chest:20 head:32 shL:-30,0,8 elL:-115 shR:6,0,20 elR:-20 hpL:-12 knL:25 hpR:-8 knR:20 hairF:35 hairB:-15",
        "dy:-.7 waist:25,0,4 chest:22,0,-8 head:36,0,8 shL:-30,0,8 elL:-115 shR:6,0,20 elR:-20 hpL:-12 knL:25 hpR:-8 knR:20 hairF:40 hairB:-15",
      ),

    Victory: () =>
      fr(
        "dy:-.9 chest:8 hpL:-35 knL:65 anL:-30 hpR:-35 knR:65 anR:-30 shL:35,0,-12 elL:-15 shR:35,0,12 elR:-15 hairB:-10",
        "dy:2 chest:-12 head:-12 shL:0,0,-150 elL:-10 shR:0,0,150 elR:-10 hpL:-6 knL:20 anL:35 hpR:4 knR:25 anR:35 hairB:60",
        "dy:2.4 chest:-16 head:-16 shL:-20,0,-165 elL:-5 shR:-20,0,165 elR:-5 hpL:-12 knL:50 anL:20 hpR:-8 knR:45 anR:20 hairB:80",
        "dy:-.3 chest:4 shL:-10,0,-130 elL:-15 shR:-10,0,130 elR:-15 hpL:-30 knL:55 anL:-25 hpR:-30 knR:55 anR:-25 hairB:20",
      ),

    Shrug: () =>
      fr(
        "shL:0,0,-15 shR:0,0,15 elL:-20 elR:-20",
        "dy:.1 clavL:-22 clavR:22 shL:-10,0,-40 elL:-80 shR:-10,0,40 elR:-80 head:0,0,8",
        "dy:.15 clavL:-22 clavR:22 shL:-10,0,-40 elL:-80 shR:-10,0,40 elR:-80 head:0,0,10",
        "clavL:-8 clavR:8 shL:0,0,-30 elL:-50 shR:0,0,30 elR:-50 head:0,0,4",
      ),

    Dance: () =>
      cy(
        "dy:-.3 waist:0,0,8 chest:0,10,-8 head:0,0,-8 shR:-30,0,130 elR:-70 shL:10,0,-35 elL:-90 hpL:-25 knL:45 anL:-20 hpR:15 knR:20 hairB:25",
        "dy:.3 waist:0,0,-4 chest:0,-4,4 head:0,0,4 shR:-60,0,100 elR:-40 shL:0,0,-30 elL:-60 hpL:-8 knL:20 hpR:-8 knR:20",
      ),

    Clap: () =>
      fr(
        "head:5 shL:-72,0,-32 elL:-58 shR:-72,0,32 elR:-58 " + LG,
        "dy:.2 shL:-76,0,22 elL:-64 shR:-76,0,-22 elR:-64 " + LG,
        "head:5 shL:-72,0,-32 elL:-58 shR:-72,0,32 elR:-58 " + LG,
        "dy:.2 shL:-76,0,22 elL:-64 shR:-76,0,-22 elR:-64 " + LG,
      ),

    Bow: () =>
      fr(
        "shL:0,0,-8 shR:0,0,8 elL:-20 elR:-20",
        "waist:25 chest:20 head:10 shL:15,0,-10 elL:-20 shR:-40,0,-10 elR:-100 hairF:30 dy:-.2",
        "waist:42 chest:35 head:20 shL:20,0,-12 elL:-20 shR:-50,0,-12 elR:-100 hpL:-6 knL:10 dy:-.5 hairF:45",
        "waist:20 chest:15 head:8 shL:12,0,-10 elL:-20 shR:-35,0,-10 elR:-100 hairF:20",
      ),

    Think: () =>
      fr(
        "head:12,18,-10 chest:2,-4 shR:-62,0,-26 elR:-145 shL:-30,0,18 elL:-105 hpR:-10 knR:20 hairB:5",
        "head:6,10,-12 chest:2,4 shR:-62,0,-26 elR:-145 shL:-30,0,18 elL:-105 hpR:-10 knR:20 hairB:5",
        "head:12,18,-10 chest:2,-4 shR:-62,0,-26 elR:-145 shL:-30,0,18 elL:-105 hpR:-10 knR:20 hairB:5",
        "head:6,10,-12 chest:2,4 shR:-62,0,-26 elR:-145 shL:-30,0,18 elL:-105 hpR:-10 knR:20 hairB:5",
      ),

    Scared: () =>
      fr(
        "dy:.1 head:-8 chest:-10 shL:-70,0,-35 elL:-125 shR:-70,0,35 elR:-125 hpL:10 knL:15 hpR:-5 knR:25",
        "dy:.7 head:-14 chest:-18 shL:-40,0,-60 elL:-100 shR:-40,0,60 elR:-100 hpL:10 knL:20 hpR:12 knR:30 hairB:50 hairF:40",
        "dy:.2 head:-8,4 chest:-10 shL:-70,0,-35 elL:-125 shR:-70,0,35 elR:-125 hpL:10 knL:15 hpR:-5 knR:25",
        "dy:.5 head:-12 chest:-16 shL:-50,0,-50 elL:-110 shR:-50,0,50 elR:-110 hpL:10 knL:20 hpR:10 knR:28 hairB:35",
      ),

    "Attack vertical": () =>
      fr(
        aR(-165, -20, 65) + aL(-150, -30) +
          "dy:-.2 chest:-18 waist:-8 head:-10 hpL:-15 knL:20 hpR:12 knR:25",
        aR(-175, -10, 85) + aL(-165, -15) +
          "dy:.4 chest:-26 waist:-10 head:-18 hpL:-10 knL:12 hpR:10 knR:12",
        aR(-40, -15, 95) + aL(-45, -25) +
          "dy:-1 chest:25 waist:15 head:15 hpL:-45 knL:55 anL:-10 hpR:25 knR:30 anR:-15",
        aR(-20, -10, 80) + aL(-25, -20) +
          "dy:-1.1 chest:30 waist:16 head:18 hpL:-45 knL:55 anL:-10 hpR:25 knR:30 anR:-15",
      ),

    "Attack horizontal": () =>
      fr(
        aR(-80, -10, 90) + aL(-30, -60, 0, -45) +
          "chest:0,55 waist:0,20 head:0,-25 dy:-.8 " + ST,
        aR(-85, -5, 90) + aL(-30, -60, 0, -45) +
          "chest:0,10 waist:0,4 head:0,-8 dy:-.8 " + ST,
        aR(-90, 0, 90) + aL(-10, -20, 0, -60) +
          "chest:0,-55 waist:0,-20 head:0,20 dy:-.8 " + ST,
        aR(-70, -20, 90) + aL(-10, -20, 0, -50) +
          "chest:0,-30 waist:0,-12 head:0,10 dy:-.8 " + ST,
      ),

    "Spin vertical": () =>
      fr(
        aR(-200, -5, 85) + aL(-120, -30, 0, -25) +
          "dy:.5 chest:-12 hpL:-10 knL:25 hpR:-10 knR:25",
        aR(-110, -5, 85) + aL(-90, -30, 0, -25) +
          "dy:1.3 chest:0 hpL:-10 knL:25 hpR:-10 knR:25",
        aR(-20, -5, 85) + aL(-30, -30, 0, -25) +
          "dy:1 chest:10 hpL:-10 knL:25 hpR:-10 knR:25",
        aR(70, -5, 85) + aL(30, -20, 0, -25) +
          "dy:.4 chest:6 hpL:-10 knL:25 hpR:-10 knR:25",
      ),

    Jab: () =>
      fr(
        aR(10, -100, 95) + aL(30, -20, 0, -25) +
          "chest:0,20 dy:-.6 hpL:-10 knL:25 hpR:10 knR:30",
        aR(-50, -40, 95) + aL(30, -20, 0, -25) +
          "chest:0,-8 dy:-.7 hpL:-25 knL:35 hpR:15 knR:35",
        aR(-85, -5, 90) + aL(35, -20, 0, -30) +
          "chest:0,-28 waist:0,-10 dy:-.9 hpL:-35 knL:40 hpR:20 knR:40",
        aR(-40, -60, 100) + aL(30, -20, 0, -25) +
          "chest:0,-5 dy:-.6 hpL:-20 knL:30 hpR:12 knR:30",
      ),

    Mine: () =>
      fr(
        aR(-160, -25, 60) + aL(-150, -35) +
          "chest:-20 dy:-.3 hpL:-10 knL:20 hpR:10 knR:20",
        aR(-175, -10, 80) + aL(-165, -20) + "chest:-28 head:-15 dy:.3",
        aR(-30, -10, 100) + aL(-40, -25) +
          "chest:40 waist:22 head:12 dy:-1.8 hpL:-55 knL:85 anL:-30 hpR:-30 knR:75 anR:-45",
        aR(-35, -10, 95) + aL(-45, -25) +
          "chest:38 waist:20 head:12 dy:-1.7 hpL:-55 knL:85 anL:-30 hpR:-30 knR:75 anR:-45",
      ),

    Chop: () =>
      fr(
        aR(-150, -30, 50) + aL(-130, -40, 0, -20) +
          "chest:-10,45,-10 waist:0,15 head:0,-20 dy:-.5 " + ST,
        aR(-120, -20, 70) + aL(-110, -30, 0, -20) +
          "chest:5,20,-5 head:0,-10 dy:-.7 " + ST,
        aR(-50, -10, 100) + aL(-50, -20, 0, -20) +
          "chest:22,-40,8 waist:10,-15 head:5,15 dy:-1.1 " + ST,
        aR(-40, -10, 95) + aL(-40, -20, 0, -20) +
          "chest:25,-35,8 waist:10,-12 dy:-1.2 " + ST,
      ),

    Plant: () =>
      fr(
        aR(0, -10, 100) + aL(10, -15) + "head:8",
        aR(-20, -20, 120) + aL(15, -30) +
          "waist:20 chest:12 head:18 dy:-1 hpL:-30 knL:50 anL:-20 hpR:-25 knR:45 anR:-20",
        aR(-40, -30, 140) + aL(10, -45) +
          "waist:40 chest:20 head:22 dy:-2.4 hpL:-60 knL:105 anL:-45 hpR:-50 knR:100 anR:-50",
        aR(-30, -25, 130) + aL(10, -40) +
          "waist:30 chest:18 head:20 dy:-1.8 hpL:-45 knL:80 anL:-35 hpR:-38 knR:75 anR:-37",
      ),

    Block: () =>
      fr(
        hold + "chest:-4 dy:-.5 " + ST,
        hold + "chest:-10 dy:-.3 hpL:-20 knL:30 hpR:15 knR:35",
        hold + "chest:-4 dy:-.5 " + ST,
        hold + "chest:-12 dy:-.3 hpL:-20 knL:30 hpR:15 knR:35",
      ),

    Dig: () =>
      fr(
        aR(-30, -20, 110) + aL(-35, -25) +
          "waist:12 chest:10 dy:-.5 hpR:-20 knR:30 hpL:-5",
        aR(-20, -25, 120) + aL(-30, -30) +
          "waist:25 chest:18 dy:-1 hpR:-45 knR:70 hpL:-5 knL:10",
        aR(-45, -40, 100) + aL(-50, -45) +
          "waist:30 chest:20 dy:-1.1 hpR:-45 knR:70",
        aR(-75, -30, 95) + aL(-75, -35) +
          "waist:-5 chest:-10 dy:-.3 hpR:-20 knR:30",
      ),

    Smash: () =>
      fr(
        aR(-170, -15, 75) + aL(-160, -20) +
          "dy:-.5 chest:-20 waist:-8 hpL:-20 knL:35 hpR:15 knR:40",
        aR(-180, -5, 90) + aL(-175, -10) +
          "dy:1.8 chest:-32 head:-20 hpL:-5 knL:10 hpR:5 knR:10 anL:30 anR:30 hairB:50",
        aR(-35, -10, 100) + aL(-40, -15) +
          "dy:-2 chest:45 waist:25 head:20 hpL:-65 knL:105 anL:-40 hpR:-55 knR:100 anR:-45",
        aR(-35, -10, 100) + aL(-40, -15) +
          "dy:-1.8 chest:40 waist:22 head:18 hpL:-62 knL:100 anL:-38 hpR:-52 knR:95 anR:-43",
      ),

    Lunge: () =>
      fr(
        aR(-40, -90, 130) + aL(10, -30) +
          "dy:-1 chest:10 hpL:-30 knL:45 hpR:30 knR:25",
        aR(-60, -50, 115) + aL(25, -25, 0, -30) +
          "dy:-2 chest:18 hpL:-70 knL:90 anL:-20 hpR:35 knR:15 anR:35",
        aR(-85, -5, 90) + aL(35, -20, 0, -35) +
          "dy:-2.4 chest:22,-20 hpL:-80 knL:95 anL:-15 hpR:40 knR:10 anR:40",
        aR(-60, -40, 100) + aL(20, -20, 0, -30) +
          "dy:-1.6 chest:14 hpL:-55 knL:70 hpR:32 knR:20 anR:30",
      ),

    Fish: () =>
      fr(
        aR(-60, -90, 60) + aL(-50, -80) + "chest:-5 dy:-.2 " + LG,
        aR(-120, -40, 40) + aL(-90, -60) + "chest:-18 dy:-.1 " + LG,
        aR(-90, -20, 60) + aL(-70, -40) + "chest:8 dy:-.3 " + LG,
        aR(-60, -30, 80) + aL(-55, -50) + "chest:4 " + LG,
      ),

    Dash: () =>
      cy(
        "dy:.4 hips:14 chest:10 head:-14 hpL:-65 knL:20 anL:-5 hpR:50 knR:95 anR:40 toeR:-30 shL:60,0,-8 elL:-20 shR:-50,0,8 elR:-60 hairB:75 hairF:50",
        "dy:-.2 hips:14 chest:10 head:-14 hpL:-15 knL:35 hpR:-70 knR:110 shL:20,0,-8 elL:-40 shR:10,0,8 elR:-50 hairB:80 hairF:50",
      ),

    Slide: () =>
      fr(
        "dy:-3.6 hips:-35 chest:-10 head:10 hpL:-85 knL:5 anL:-20 hpR:-60 knR:100 anR:-30 shL:-30,0,-35 elL:-30 shR:-50,0,30 elR:-30 hairB:-30",
        "dy:-3.8 hips:-35 chest:-8 head:10 hpL:-85 knL:5 anL:-20 hpR:-62 knR:100 anR:-30 shL:-35,0,-38 elL:-30 shR:-55,0,32 elR:-30 hairB:-35",
        "dy:-3.6 hips:-35 chest:-10 head:10 hpL:-85 knL:5 anL:-20 hpR:-60 knR:100 anR:-30 shL:-30,0,-35 elL:-30 shR:-50,0,30 elR:-30 hairB:-30",
        "dy:-2 hips:-15 chest:5 hpL:-60 knL:40 anL:-20 hpR:-40 knR:80 anR:-30 shL:-10,0,-30 elL:-30 shR:-20,0,30 elR:-30",
      ),

    Roll: () =>
      fr(
        "hips:60 hpL:-100 knL:130 anL:30 hpR:-100 knR:130 anR:30 waist:35 chest:35 head:40 shL:-70,0,-10 elL:-110 shR:-70,0,10 elR:-110 dy:-1",
        "hips:150 hpL:-100 knL:130 anL:30 hpR:-100 knR:130 anR:30 waist:35 chest:35 head:40 shL:-70,0,-10 elL:-110 shR:-70,0,10 elR:-110 dy:-1",
        "hips:240 hpL:-100 knL:130 anL:30 hpR:-100 knR:130 anR:30 waist:35 chest:35 head:40 shL:-70,0,-10 elL:-110 shR:-70,0,10 elR:-110 dy:-1",
        "hips:330 hpL:-100 knL:130 anL:30 hpR:-100 knR:130 anR:30 waist:35 chest:35 head:40 shL:-70,0,-10 elL:-110 shR:-70,0,10 elR:-110 dy:-1",
      ),

    Crawl: () =>
      cy(
        "dy:-2.3 hips:78 head:-70 shR:-170,0,10 elR:-5 shL:-120,0,-10 elL:-30 hpL:-20 knL:95 hpR:15 knR:60 anL:-20 anR:-10",
        "dy:-2.3 hips:78 head:-70 shR:-130,0,10 elR:-30 shL:-170,0,-10 elL:-5 hpL:15 knL:60 hpR:-20 knR:95 anL:-10 anR:-20",
      ),

    Land: () =>
      fr(
        "dy:1.5 anL:35 anR:35 shL:0,0,-80 shR:0,0,80 elL:-10 elR:-10 hpL:-5 knL:10 hpR:-5 knR:10",
        "dy:-1.8 chest:20 waist:10 hpL:-60 knL:105 anL:-45 hpR:-60 knR:105 anR:-45 shL:20,0,-45 elL:-30 shR:20,0,45 elR:-30",
        "dy:-2.8 chest:30 waist:15 head:-10 hpL:-75 knL:125 anL:-50 hpR:-75 knR:125 anR:-50 shL:30,0,-50 elL:-25 shR:30,0,50 elR:-25 hairB:-40",
        "dy:-1 chest:12 waist:6 hpL:-40 knL:70 anL:-30 hpR:-40 knR:70 anR:-30 shL:15,0,-30 elL:-20 shR:15,0,30 elR:-20",
      ),

    Hang: () =>
      fr(
        "dy:1 shL:-175,0,-8 shR:-175,0,8 elL:-5 elR:-5 chest:-6 head:-25 hpL:10 knL:15 hpR:6 knR:20 hairB:30",
        "dy:1.1 hips:-6 shL:-175,0,-8 shR:-175,0,8 elL:-5 elR:-5 chest:-6 head:-25 hpL:-12 knL:35 hpR:14 knR:12 hairB:40",
        "dy:1 shL:-175,0,-8 shR:-175,0,8 elL:-5 elR:-5 chest:-6 head:-25 hpL:10 knL:15 hpR:6 knR:20 hairB:30",
        "dy:1.1 hips:6 shL:-175,0,-8 shR:-175,0,8 elL:-5 elR:-5 chest:-6 head:-25 hpL:14 knL:12 hpR:-12 knR:35 hairB:40",
      ),

    Tiptoe: () =>
      cy(
        "dy:.6 chest:-3 head:-5 hpL:-25 knL:30 anL:35 toeL:-40 hpR:15 knR:25 anR:45 toeR:-40 shL:15,0,-35 elL:-20 shR:-15,0,35 elR:-20",
        "dy:.9 hpL:-5 knL:15 anL:50 toeL:-40 hpR:-30 knR:50 anR:35 toeR:-30 shL:0,0,-35 elL:-20 shR:0,0,35 elR:-20",
      ),

    Salute: () =>
      fr(
        "shR:5,0,10 elR:-10",
        "shR:-95,0,45 elR:-120",
        "shR:-100,0,42 elR:-130 head:-6 chest:-4",
        "shR:-98,0,44 elR:-128 head:-4 chest:-3",
      ),

    Cheer: () =>
      cy(
        "dy:.5 shR:-170,0,25 elR:-10 shL:-50,0,-20 elL:-100 hpL:-6 knL:15 hpR:-10 knR:25 head:-12 chest:-8",
        "dy:-.5 shR:-120,0,20 elR:-60 shL:-120,0,-20 elL:-60 hpL:-30 knL:50 hpR:-30 knR:50 anL:-20 anR:-20 head:-8",
      ),

    Facepalm: () =>
      fr(
        "head:20 chest:6 shR:-80,0,-5 elR:-125 shL:5,0,-15",
        "head:28 chest:10 shR:-85,0,-8 elR:-135 shL:5,0,-15",
        "head:30 chest:12 shR:-85,0,-8 elR:-135 shL:5,0,-15",
        "head:24 chest:8 shR:-82,0,-6 elR:-130 shL:5,0,-15",
      ),

    Flex: () =>
      fr(
        "shL:0,0,-90 elL:0,0,-110 shR:0,0,90 elR:0,0,110 chest:-4 hpL:-12 knL:10 hpR:12 knR:10 dy:-.2",
        "shL:0,0,-90 elL:0,0,-125 shR:0,0,90 elR:0,0,125 chest:-8 hpL:-12 knL:10 hpR:12 knR:10 clavL:-8 clavR:8",
        "shL:0,0,-90 elL:0,0,-110 shR:0,0,90 elR:0,0,110 chest:-4 hpL:-12 knL:10 hpR:12 knR:10 dy:-.2",
        "shL:0,0,-90 elL:0,0,-125 shR:0,0,90 elR:0,0,125 chest:-8 hpL:-12 knL:10 hpR:12 knR:10 clavL:-8 clavR:8",
      ),

    Yawn: () =>
      fr(
        "head:-10 shR:-30,0,20 elR:-40 shL:-30,0,-20 elL:-40",
        "dy:.3 head:-30 chest:-12 shR:-170,0,40 elR:-10 shL:-170,0,-40 elL:-10 hairB:50",
        "dy:.4 head:-35 chest:-16 shR:-175,0,45 elR:-10 shL:-175,0,-45 elL:-10 hairB:55",
        "head:0 chest:2 shR:-60,0,25 elR:-30 shL:-60,0,-25 elL:-30",
      ),

    Dizzy: () =>
      fr(
        "head:0,0,14 chest:0,0,8 waist:0,0,-6 shL:0,0,-45 elL:-20 shR:0,0,45 elR:-20 hpL:-10 knL:20 hpR:6 knR:12",
        "head:10 chest:5 shL:0,0,-55 elL:-25 shR:0,0,35 elR:-20 hpL:-6 knL:12 hpR:10 knR:20",
        "head:0,0,-14 chest:0,0,-8 waist:0,0,6 shL:0,0,-35 elL:-20 shR:0,0,55 elR:-25 hpL:6 knL:12 hpR:-10 knR:20",
        "head:-8 chest:-4 shL:0,0,-45 elL:-20 shR:0,0,45 elR:-20 hpL:-8 knL:15 hpR:-8 knR:15",
      ),

    Throw: () =>
      fr(
        aR(20, -90, 0) + aL(-60, -20, 0, -40) +
          "chest:0,45 waist:0,12 head:0,-30 dy:-.6 " + ST,
        aR(-120, -30, 40) + aL(-60, -20, 0, -40) +
          "chest:-8,10 dy:-.7 " + ST,
        aR(-160, -5, 70) + aL(10, -20, 0, -30) +
          "chest:12,-45 waist:0,-15 head:0,25 dy:-1 hpL:-45 knL:50 hpR:25 knR:30",
        aR(-60, -10, 80) + aL(10, -20, 0, -30) +
          "chest:25,-35 dy:-1.1 hpL:-45 knL:50 hpR:25 knR:30",
      ),

    Cast: () =>
      fr(
        aR(-60, -90, 60) + aL(-30, -30, 0, -30) + "chest:-4 dy:-.2 " + LG,
        aR(-120, -60, 90) + aL(-70, -30) + "chest:-12 head:-12 dy:.2 " + LG,
        aR(-170, -10, 80) + aL(-120, -20, 0, -40) +
          "chest:-18 head:-20 dy:.5 hairB:40 " + LG,
        aR(-100, -20, 70) + aL(-80, -20) + "chest:-8 head:-8 dy:.2 " + LG,
      ),

    Parry: () =>
      fr(
        aR(-60, -90, 60) + aL(-20, -40, 0, -30) + "chest:0,-10 dy:-.6 " + ST,
        aR(-80, -40, 70) + aL(-20, -40, 0, -30) +
          "chest:0,25 head:0,-10 dy:-.6 " + ST,
        aR(-85, -30, 100) + aL(-20, -40, 0, -30) +
          "chest:0,-30 head:0,10 dy:-.7 " + ST,
        aR(-70, -60, 60) + aL(-20, -40, 0, -30) + "chest:0,-5 dy:-.6 " + ST,
      ),

    Launch: () =>
      fr(
        aR(40, -20, 90) + aL(20, -20, 0, -40) +
          "chest:15 waist:10 dy:-1 " + ST,
        aR(0, -10, 90) + aL(20, -20, 0, -40) +
          "chest:10 waist:6 dy:-1.2 hpL:-45 knL:55 hpR:25 knR:30",
        aR(-80, -10, 80) + aL(-40, -20, 0, -40) +
          "chest:-4 dy:-.4 hpL:-20 knL:30 hpR:10 knR:20",
        aR(-160, -10, 70) + aL(-80, -20, 0, -40) +
          "chest:-14 head:-12 dy:.6 anL:30 anR:30 hairB:40",
      ),

    Sweep: () =>
      fr(
        aR(-30, -10, 40) + aL(-20, -40, 0, -40) +
          "chest:0,55 waist:0,15 dy:-2.2 hpL:-60 knL:105 anL:-45 hpR:-50 knR:100 anR:-50",
        aR(-30, -10, 40) + aL(-20, -40, 0, -40) +
          "chest:0,10 dy:-2.2 hpL:-60 knL:105 anL:-45 hpR:-50 knR:100 anR:-50",
        aR(-30, -10, 40) + aL(-20, -40, 0, -40) +
          "chest:0,-55 waist:0,-15 dy:-2.2 hpL:-60 knL:105 anL:-45 hpR:-50 knR:100 anR:-50",
        aR(-30, -10, 40) + aL(-20, -40, 0, -40) +
          "chest:0,-30 dy:-2.2 hpL:-60 knL:105 anL:-45 hpR:-50 knR:100 anR:-50",
      ),

    Plunge: () =>
      fr(
        aR(-170, -5, 80) + aL(-160, -10) + "dy:.5 chest:-20 " + LG,
        aR(-120, -10, 110) + aL(-110, -10) + "dy:-.3 chest:0 " + LG,
        aR(-60, -10, 160) + aL(-60, -10) +
          "dy:-2 chest:35 waist:20 head:15 hpL:-60 knL:105 anL:-45 hpR:-50 knR:100 anR:-50",
        aR(-60, -10, 160) + aL(-60, -10) +
          "dy:-1.9 chest:33 waist:20 head:15 hpL:-60 knL:105 anL:-45 hpR:-50 knR:100 anR:-50",
      ),

    "Spin horizontal": () =>
      fr(
        aR(-90, 0, 90) + aL(-90, 0, 0, -8) + "dy:.2 chest:5 " + LG,
        aR(-90, 0, 90) + aL(-90, 0, 0, -8) + "hips:0,-90 dy:.3 chest:8 " + LG,
        aR(-90, 0, 90) + aL(-90, 0, 0, -8) + "hips:0,-180 dy:.3 chest:8 " + LG,
        aR(-90, 0, 90) + aL(-90, 0, 0, -8) + "hips:0,-270 dy:.2 chest:5 " + LG,
      ),
  };
}
