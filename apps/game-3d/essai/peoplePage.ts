/// <reference lib="dom" />
/**
 * The real page of the game, plus boards of people drawn with the game's light for the trial `peopleShots.ts`:
 * served in place of main.ts by serveur.ts (ZEO_ENTRY), so both use the same three.js.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import "../web/main.ts";
import { LIGHT, useFilmLight } from "../../../libs/3d/look/light.ts";
import { loadKit } from "../../../libs/3d/character/people/kit.ts";
import { Herd } from "../../../libs/3d/character/people/herd.ts";
import type { Look } from "../../../libs/3d/character/people/outfit.ts";
import type { ClipName } from "../../../libs/3d/character/people/poser.ts";

export interface Stand {
  look: Look;
  clip?: ClipName;
  cycle?: number;
  lod?: number;
}

/** A board: rows of figures seen a little from above, `pixels` a metre, with a word under each column. */
(globalThis as any).__board = async (rows: Stand[][], pixels: number, words: string[]) => {
  await loadKit();
  const columns = Math.max(...rows.map((r) => r.length)), cell = { w: 1.25, h: 2.3 };
  const width = Math.round(columns * cell.w * pixels), height = Math.round(rows.length * cell.h * pixels);
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  useFilmLight(renderer);
  renderer.setClearColor(0x6b6a4e, 1);
  renderer.setSize(width, height);
  const out = document.createElement("canvas"), ctx = out.getContext("2d")!;
  out.width = width;
  out.height = height;
  for (const [r, row] of rows.entries()) {
    const scene = new THREE.Scene(), sun = new THREE.DirectionalLight(LIGHT.sun, LIGHT.sunOn), herd = new Herd();
    sun.position.set(-5, 9, 6);
    scene.add(sun, new THREE.HemisphereLight(LIGHT.sky, LIGHT.ground, LIGHT.skyOn), herd.group);
    row.forEach((s, i) => {
      const matrix = new THREE.Matrix4().makeRotationY(0.35).setPosition((i + 0.5) * cell.w - (columns * cell.w) / 2, 0, 0);
      herd.put({ look: s.look, lod: s.lod ?? 0, clip: s.clip ?? "idle", cycle: s.cycle ?? 0.2 }, matrix);
    });
    herd.done();
    const w = columns * cell.w / 2, h = cell.h / 2, camera = new THREE.OrthographicCamera(-w, w, h, -h, 0.1, 80);
    camera.position.set(0, 0.95 + 20 * Math.sin(0.45), 20 * Math.cos(0.45));
    camera.lookAt(0, 0.95, 0);
    renderer.setSize(width, Math.round(cell.h * pixels));
    renderer.render(scene, camera);
    ctx.drawImage(renderer.domElement, 0, Math.round(r * cell.h * pixels));
    herd.clear();
  }
  ctx.fillStyle = "#fff";
  ctx.font = "15px sans-serif";
  words.forEach((word, i) => ctx.fillText(word, i * cell.w * pixels + 6, height - 6));
  renderer.dispose();
  return out.toDataURL("image/png").split(",")[1];
};
