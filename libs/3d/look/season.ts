/// <reference lib="dom" />
/**
 * The seasons on the land: colours that the ground, the grass and the leaves
 * multiply by, and the snow. The values are shared uniforms: the materials read
 * them, `seasonLook` writes them once a frame. Spring, summer, autumn, winter
 * are keyframes at the middle of each season; between them the colours blend.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { lerp } from "@iso-engine/core/num.ts";

/** Shared uniforms (the same objects in every material that uses them). */
export const SEASON = {
  /** Multiplies the ground and the grass blades. */
  grass: { value: new THREE.Color(1, 1, 1) },
  /** Multiplies the leaves of the trees and bushes. */
  leaf: { value: new THREE.Color(1, 1, 1) },
  /** Snow on the flat ground, 0 to 1. */
  snow: { value: 0 },
  /** Fallen leaves and yellowed grass on the ground, 0 to 1. */
  autumn: { value: 0 },
};

interface Key {
  grass: [number, number, number];
  leaf: [number, number, number];
  snow: number;
  /** Falling things: leaves (autumn) or snow (winter), 0 to 1. */
  fall: number;
}

// spring, summer, autumn, winter
const KEYS: Key[] = [
  { grass: [1.04, 1.14, 0.94], leaf: [1.05, 1.14, 0.9], snow: 0, fall: 0 },
  { grass: [1.02, 1.0, 0.9], leaf: [1.0, 1.0, 0.95], snow: 0, fall: 0 },
  { grass: [1.22, 0.96, 0.7], leaf: [1.7, 0.85, 0.4], snow: 0, fall: 0.8 },
  { grass: [0.96, 1.0, 1.08], leaf: [0.92, 0.9, 0.92], snow: 0.8, fall: 0.6 },
];


/** What is falling now: kind and amount (0 to 1), for the particles. */
export const FALL = { kind: "none" as "none" | "leaves" | "snow", amount: 0 };

/** `season` 0 to 3 and `t` 0 to 1 inside it. Sets the shared uniforms. */
export function seasonLook(season: number, t: number): void {
  // position in the year, keyframes at the middle of each season
  const p = (season + t + 3.5) % 4, i = Math.floor(p), f = p - i;
  const a = KEYS[i % 4], b = KEYS[(i + 1) % 4];
  SEASON.grass.value.setRGB(lerp(a.grass[0], b.grass[0], f), lerp(a.grass[1], b.grass[1], f), lerp(a.grass[2], b.grass[2], f));
  SEASON.leaf.value.setRGB(lerp(a.leaf[0], b.leaf[0], f), lerp(a.leaf[1], b.leaf[1], f), lerp(a.leaf[2], b.leaf[2], f));
  // the thaw is over when spring opens: a game starts on the 1st of March, and half a winter's snow
  // turned its grass grey
  SEASON.snow.value = i % 4 === 3 ? a.snow * Math.max(0, 1 - 2 * f) : lerp(a.snow, b.snow, f);
  // full around the middle of autumn (keyframe 2), gone at the middle of the seasons beside it
  SEASON.autumn.value = Math.min(1, 1.6 * Math.max(0, 1 - Math.abs(p - 2)));
  const fall = lerp(a.fall, b.fall, f);
  // autumn (keyframe 2) drops leaves, winter (3) snow: choose by the nearer keyframe
  const near = f < 0.5 ? i % 4 : (i + 1) % 4;
  FALL.kind = fall < 0.05 ? "none" : near === 2 ? "leaves" : near === 3 ? "snow" : "none";
  FALL.amount = fall;
}
