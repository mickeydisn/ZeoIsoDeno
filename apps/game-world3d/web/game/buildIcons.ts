/// <reference lib="dom" />
/**
 * The icons of the buildings (quick bar, build menu): the painted picture `build_<id>` when there is one, else a
 * small photo of the building's own 3D model, taken once on first use.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { BuildDef } from "@iso-engine/game/types.ts";
import { footprintSize, placeable } from "../placeable.ts";
import { addWallTexture } from "../wallFx.ts";
import { hasPicture, iconUrl } from "./icons.ts";
import { modelOf } from "./works.ts";

const SIZE = 112;

interface Studio {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.OrthographicCamera;
  material: THREE.MeshPhongMaterial;
}
let studio: Studio | null = null;

function open(): Studio {
  if (studio) return studio;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(SIZE, SIZE);
  renderer.setClearColor(0, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.72;
  renderer.shadowMap.enabled = true;
  const scene = new THREE.Scene(), sun = new THREE.DirectionalLight(0xffe0b4, 3.3);
  sun.position.set(-5, 9, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 24 });
  sun.shadow.bias = -0.002;
  scene.add(sun, new THREE.HemisphereLight(0xa9c8f2, 0x6b5638, 0.75));
  const material = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 6, specular: 0x0a0a0a });
  addWallTexture(material);
  return studio = { renderer, scene, camera: new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 60), material };
}

const cache = new Map<string, string>();

/** The icon of a building of the rules, or of the trail tool, as an image address. */
export function buildIconUrl(def: BuildDef | "path"): string {
  if (def === "path") return iconUrl("ui_path");
  if (hasPicture(`build_${def.id}`)) return iconUrl(`build_${def.id}`);
  const model = modelOf(def);
  if (!model) return iconUrl("ui_build");
  const known = cache.get(model);
  if (known) return known;
  const { renderer, scene, camera, material } = open();
  const m = placeable(model, { x: 0, y: 0, r: 0, seed: 1, fill: 100 });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(m.positions, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(m.normals, 3));
  g.setAttribute("color", new THREE.BufferAttribute(m.colors, 3));
  g.setAttribute("aFx", new THREE.BufferAttribute(m.fx, 4));
  g.setIndex(new THREE.BufferAttribute(m.index, 1));
  const mesh = new THREE.Mesh(g, material);
  mesh.castShadow = mesh.receiveShadow = true;
  scene.add(mesh);
  // framed on its own corners, seen a little lower than in the game
  const { w, h } = footprintSize(model), mid = new THREE.Vector3((w - 1) / 2, 0, (h - 1) / 2);
  camera.position.copy(mid).add(new THREE.Vector3(9, 13, 13));
  camera.lookAt(mid);
  camera.updateMatrixWorld();
  const p = new THREE.Vector3(), lo = new THREE.Vector2(1e9, 1e9), hi = new THREE.Vector2(-1e9, -1e9);
  for (let i = 0; i < m.positions.length; i += 3) {
    p.fromArray(m.positions, i).applyMatrix4(camera.matrixWorldInverse);
    lo.set(Math.min(lo.x, p.x), Math.min(lo.y, p.y));
    hi.set(Math.max(hi.x, p.x), Math.max(hi.y, p.y));
  }
  const half = Math.max(hi.x - lo.x, hi.y - lo.y) * 0.515, cx = (lo.x + hi.x) / 2, cy = (lo.y + hi.y) / 2;
  Object.assign(camera, { left: cx - half, right: cx + half, top: cy + half, bottom: cy - half });
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL("image/webp", 0.92);
  scene.remove(mesh);
  g.dispose();
  cache.set(model, url);
  return url;
}
