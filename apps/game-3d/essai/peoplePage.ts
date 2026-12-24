/// <reference lib="dom" />
/**
 * The real page of the game, plus boards of people drawn with the game's light for the trial `peopleShots.ts`:
 * served in place of main.ts by serveur.ts (ZEO_ENTRY), so both use the same three.js.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import "../web/main.ts";
// for a trial that looks into the scene (heroTone.ts)
(globalThis as any).__THREE = THREE;
import { LIGHT, useFilmLight } from "../../../libs/3d/look/light.ts";
import { loadKit } from "../../../libs/3d/character/people/kit.ts";
import { Herd } from "../../../libs/3d/character/people/herd.ts";
import type { Look } from "../../../libs/3d/character/people/outfit.ts";
import { PEOPLE_VIEW } from "../../../libs/3d/character/people/material.ts";
import { PEOPLE_WEATHER } from "../../../libs/3d/character/people/matter.ts";
import { PEOPLE_STYLE } from "../../../libs/3d/character/people/facet/style.ts";
import type { ClipName } from "../../../libs/3d/character/people/poser.ts";

// the old look, for a trial that compares (read before anyone is drawn)
if (localStorage.getItem("zeoiso-facets") === "0") PEOPLE_STYLE.facets = false;

export interface Stand {
  look: Look;
  clip?: ClipName;
  cycle?: number;
  load?: number;
  lod?: number;
}

export interface Board {
  shadows?: boolean;
  tilt?: number;
  ground?: number;
  people?: Record<string, unknown>;
  /** A warm sun from the side and the cast shadows on the ground, as the validated sheet. */
  cast?: boolean;
  /** Drawn as the game draws it at this size (lighter from far), and under how much rain. */
  asGame?: boolean;
  wet?: number;
  /** How the figures face (radians). */
  face?: number;
}

/** A board: rows of figures seen a little from above, `pixels` a metre, with a word under each column. */
(globalThis as any).__board = async (rows: Stand[][], pixels: number, words: string[], opts: Board = {}) => {
  const k = await loadKit(), shadows = opts.shadows ?? false;
  // entries made for this board only (a naked body of each shape)
  Object.assign(k.people.parts.people, opts.people ?? {});
  const columns = Math.max(...rows.map((r) => r.length)), cell = { w: 1.25, h: 2.3 };
  const width = Math.round(columns * cell.w * pixels), height = Math.round(rows.length * cell.h * pixels);
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true });
  useFilmLight(renderer);
  renderer.setClearColor(opts.ground ?? 0x6b6a4e, shadows ? 0 : 1);
  // shadows: black shapes from the game's high camera (the contact spot is too faint to count)
  const tilt = opts.tilt ?? (shadows ? 0.95 : 0.5);
  renderer.setSize(width, height);
  PEOPLE_VIEW.uHalfH.value = opts.asGame ? pixels * cell.h / 2 : 360;
  PEOPLE_WEATHER.uWet.value = opts.wet ?? 0;
  const out = document.createElement("canvas"), ctx = out.getContext("2d")!;
  out.width = width;
  out.height = height;
  for (const [r, row] of rows.entries()) {
    const scene = new THREE.Scene(), sun = new THREE.DirectionalLight(LIGHT.sun, LIGHT.sunOn), herd = new Herd();
    sun.position.set(-5, 9, 6);
    scene.add(sun, new THREE.HemisphereLight(LIGHT.sky, LIGHT.ground, opts.cast ? LIGHT.skyOn * 1.05 : LIGHT.skyOn), herd.group);
    if (opts.cast) {
      renderer.shadowMap.enabled = true;
      sun.position.set(-6, 7.5, 6);
      sun.intensity = LIGHT.sunOn * 1.6;
      sun.castShadow = true;
      sun.shadow.mapSize.set(4096, 1024);
      Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 3, bottom: -3, near: 1, far: 30 });
      sun.shadow.bias = -0.0015;
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.45 }));
      floor.receiveShadow = true;
      scene.add(floor);
    }
    row.forEach((s, i) => {
      const matrix = new THREE.Matrix4().makeRotationY(opts.face ?? 0.35).setPosition((i + 0.5) * cell.w - (columns * cell.w) / 2, 0, 0);
      herd.put({ look: s.look, lod: s.lod ?? 0, clip: s.clip ?? "idle", cycle: s.cycle ?? 0.2, load: s.load }, matrix);
    });
    herd.done();
    const w = columns * cell.w / 2, h = cell.h / 2, camera = new THREE.OrthographicCamera(-w, w, h, -h, 0.1, 80);
    camera.position.set(0, 0.95 + 20 * Math.sin(tilt), 20 * Math.cos(tilt));
    camera.lookAt(0, 0.95, 0);
    renderer.setSize(width, Math.round(cell.h * pixels));
    renderer.render(scene, camera);
    ctx.drawImage(renderer.domElement, 0, Math.round(r * cell.h * pixels));
    herd.clear();
  }
  if (shadows) {
    const data = ctx.getImageData(0, 0, width, height), d = data.data;
    for (let i = 0; i < d.length; i += 4) {
      const inside = d[i + 3] > 170;
      d[i] = d[i + 1] = d[i + 2] = inside ? 0 : 236;
      d[i + 3] = 255;
    }
    ctx.putImageData(data, 0, 0);
  }
  ctx.fillStyle = shadows ? "#222" : "#fff";
  ctx.font = "15px sans-serif";
  words.forEach((word, i) => ctx.fillText(word, i * cell.w * pixels + 6, height - 6));
  renderer.dispose();
  return out.toDataURL("image/png").split(",")[1];
};

/**
 * One lumberjack on grass-coloured ground, with the game's light: by day, or in the evening beside a fire. Asked for
 * `before | after` pictures of the matter and light of the people (peopleMatter.ts).
 */
(globalThis as any).__matter = async (pixels: number, width: number, height: number, evening: boolean) => {
  await loadKit();
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  useFilmLight(renderer);
  renderer.setClearColor(evening ? 0x1c2230 : 0x6b6a4e, 1);
  renderer.shadowMap.enabled = true;
  renderer.setSize(width, height);
  const scene = new THREE.Scene(), herd = new Herd();
  const sun = new THREE.DirectionalLight(evening ? 0x6d86c8 : LIGHT.sun, evening ? 0.7 : LIGHT.sunOn);
  sun.position.set(-5, 9, 6);
  sun.castShadow = true;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new THREE.MeshPhongMaterial({ color: evening ? 0x46503a : 0x6b6a4e, shininess: 0 }));
  floor.receiveShadow = true;
  scene.add(sun, new THREE.HemisphereLight(LIGHT.sky, LIGHT.ground, evening ? 0.35 : LIGHT.skyOn), floor, herd.group);
  if (evening) {
    const fire = new THREE.PointLight(0xff8a30, 3.2, 7, 2);
    fire.position.set(1.1, 0.7, 0.9);
    scene.add(fire);
  }
  herd.put({ look: { sex: "male", trade: "none", age: 1, v: 0 }, lod: 0, clip: "walk", cycle: 0.3, load: 1 }, new THREE.Matrix4().makeRotationY(0.35));
  herd.done();
  const w = width / pixels / 2, h = height / pixels / 2, camera = new THREE.OrthographicCamera(-w, w, h, -h, 0.1, 80);
  camera.position.set(0, 0.95 + 20 * Math.sin(0.6), 20 * Math.cos(0.6));
  camera.lookAt(0, 0.95, 0);
  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL("image/png");
  herd.clear();
  renderer.dispose();
  return url;
};
