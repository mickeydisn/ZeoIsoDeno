/// <reference lib="dom" />
/**
 * Boards of the survivor for `survivorShots.ts`, with the game's light and nothing else of the game (quick to load):
 * served in place of main.ts by serveur.ts (ZEO_ENTRY).
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { LIGHT, useFilmLight } from "../../../libs/3d/look/light.ts";
import { loadKit } from "../../../libs/3d/character/people/kit.ts";
import { Herd, type Figure } from "../../../libs/3d/character/people/herd.ts";

/** One figure a cell: turned by `turn`, seen from `tilt` (0 = level); the cell is `wide` x `high` metres around `mid`. */
export interface Cell extends Figure {
  turn: number;
  tilt: number;
  word?: string;
}

(globalThis as any).__cells = async (rows: Cell[][], pixels: number, wide = 1.25, high = 2.15, mid = 0.92) => {
  await loadKit();
  const w = Math.round(wide * pixels), h = Math.round(high * pixels);
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  useFilmLight(renderer);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(0x6b6a4e, 1);
  renderer.setSize(w, h);
  const out = document.createElement("canvas"), ctx = out.getContext("2d")!;
  out.width = w * Math.max(...rows.map((r) => r.length));
  out.height = h * rows.length;
  ctx.fillStyle = "#6b6a4e";
  ctx.fillRect(0, 0, out.width, out.height);
  const herd = new Herd();
  for (const [r, row] of rows.entries()) {
    for (const [i, cell] of row.entries()) {
      // one warm light from the side, the same for everyone, with its cast shadow on the ground
      const scene = new THREE.Scene(), sun = new THREE.DirectionalLight(0xffdcae, LIGHT.sunOn);
      sun.position.set(-6, 6.5, 4);
      sun.castShadow = true;
      sun.shadow.mapSize.set(1024, 1024);
      Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3 });
      sun.shadow.normalBias = 0.015;
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 20).rotateX(-Math.PI / 2), new THREE.MeshPhongMaterial({ color: 0x6b6a4e, shininess: 0 }));
      floor.receiveShadow = true;
      scene.add(sun, floor, new THREE.HemisphereLight(LIGHT.sky, LIGHT.ground, LIGHT.skyOn), herd.group);
      herd.put(cell, new THREE.Matrix4().makeRotationY(cell.turn));
      herd.done();
      const camera = new THREE.OrthographicCamera(-wide / 2, wide / 2, high / 2, -high / 2, 0.1, 80);
      camera.position.set(0, mid + 20 * Math.sin(cell.tilt), 20 * Math.cos(cell.tilt));
      camera.lookAt(0, mid, 0);
      renderer.render(scene, camera);
      ctx.drawImage(renderer.domElement, i * w, r * h);
      herd.clear();
      ctx.fillStyle = "#fff";
      ctx.font = "15px sans-serif";
      ctx.fillText(cell.word ?? "", i * w + 6, (r + 1) * h - 6);
    }
  }
  renderer.dispose();
  return out.toDataURL("image/png").split(",")[1];
};
