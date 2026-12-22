/// <reference lib="dom" />
/**
 * The small sign over a building that needs the player: a dark worn plate with the picture of the missing item,
 * or a dull "!" when no item is to blame. Nothing is drawn on a building that works, waits or is being built:
 * the model says it (moving parts, smoke, scaffold) and its panel gives the detail.
 * One material per item, kept.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { iconUrl } from "../../../libs/web/gameUi/icons.ts";

const cache = new Map<string, THREE.SpriteMaterial>();
const PLATE = "rgba(28,24,20,.82)", EDGE = "#6b4a34", INK = "#c9a06a";

/** Its size in the world, in tiles. */
export const SIGN_SIZE = 0.42;

function plate(c: CanvasRenderingContext2D): void {
  const a = 6, b = 58, r = 10;
  c.beginPath();
  c.moveTo(a + r, a);
  c.arcTo(b, a, b, b, r);
  c.arcTo(b, b, a, b, r);
  c.arcTo(a, b, a, a, r);
  c.arcTo(a, a, b, a, r);
  c.closePath();
  c.fillStyle = PLATE;
  c.fill();
  c.lineWidth = 3;
  c.strokeStyle = EDGE;
  c.stroke();
}

/** The material of the sign, drawn at the first call. `item` null: the "!". */
export function signMaterial(item: string | null): THREE.SpriteMaterial {
  const key = item ?? "", known = cache.get(key);
  if (known) return known;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const c = canvas.getContext("2d")!;
  plate(c);
  const texture = new THREE.CanvasTexture(canvas);
  if (item) {
    const img = new Image();
    img.onload = () => {
      c.drawImage(img, 13, 13, 38, 38);
      texture.needsUpdate = true;
    };
    img.src = iconUrl(item);
  } else {
    c.fillStyle = INK;
    c.fillRect(29, 17, 6, 19);
    c.fillRect(29, 41, 6, 6);
  }
  const mat = new THREE.SpriteMaterial({ map: texture, depthTest: false, transparent: true, opacity: 0.9 });
  cache.set(key, mat);
  return mat;
}
