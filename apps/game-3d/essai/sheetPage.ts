/// <reference lib="dom" />
/** Page of `sheet.ts`: every asked building on its own patch of grass, seen like in the game, in one picture. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { footprintSize, placeable } from "../../../iso-game/3d/placeable.ts";
import { addWallTexture } from "../../../iso-game/3d/wallFx.ts";
import { loadTexturePack } from "../../../iso-game/3d/texturePack.ts";
import { groundDecal } from "../../../iso-game/3d/groundDecal.ts";
import { LIGHT, useFilmLight } from "../../../libs/3d/look/light.ts";
import { type Fire, Fires } from "../../../libs/3d/look/fire.ts";

/** Pitch of the game's camera above the ground. */
const PITCH = (60 * Math.PI) / 180;

function geometry(m: { positions: Float32Array; normals: Float32Array; colors: Float32Array; fx: Float32Array; index: Uint32Array }) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(m.positions, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(m.normals, 3));
  g.setAttribute("color", new THREE.BufferAttribute(m.colors, 3));
  g.setAttribute("aFx", new THREE.BufferAttribute(m.fx, 4));
  g.setIndex(new THREE.BufferAttribute(m.index, 1));
  return g;
}

const q = new URLSearchParams(location.search);
const ids = q.get("ids")!.split(","), px = Number(q.get("px") ?? 64), cols = Number(q.get("cols") ?? 4);
const cellW = px * 5, cellH = px * 5;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(cellW, cellH);
// the light and the grade of the game
useFilmLight(renderer);
renderer.setClearColor(0x55663a, 1);
renderer.shadowMap.enabled = true;
const scene = new THREE.Scene(), sun = new THREE.DirectionalLight(LIGHT.sun, LIGHT.sunOn);
sun.position.set(-5, 9, 3);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 30 });
sun.shadow.bias = -0.002;
scene.add(sun, new THREE.HemisphereLight(LIGHT.sky, LIGHT.ground, LIGHT.skyOn));
const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshPhongMaterial({ color: 0x55663a }));
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.005;
ground.receiveShadow = true;
scene.add(ground);
const material = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 6, specular: 0x0a0a0a });
addWallTexture(material);
const fires = new Fires();
scene.add(fires.group);
const camera = new THREE.OrthographicCamera(-2.5, 2.5, 2.5, -2.5, 0.1, 60);
await loadTexturePack(renderer, "/textures");

/** An inhabitant for the scale (P = 0.6 tile high, see kits/scaleTable.ts): legs, body, head. */
function mannequin(): THREE.Group {
  const g = new THREE.Group();
  const part = (geo: THREE.BufferGeometry, color: number, x: number, y: number) => {
    const m = new THREE.Mesh(geo, new THREE.MeshPhongMaterial({ color }));
    m.position.set(x, y, 0);
    m.castShadow = true;
    g.add(m);
  };
  for (const x of [-0.04, 0.04]) part(new THREE.BoxGeometry(0.055, 0.24, 0.07), 0x2b3550, x, 0.12);
  part(new THREE.BoxGeometry(0.17, 0.23, 0.1), 0xc8402c, 0, 0.355);
  part(new THREE.SphereGeometry(0.068, 12, 10), 0xe8b990, 0, 0.532);
  return g;
}
const person = q.get("person") ? mannequin() : null;

const out = document.createElement("canvas");
out.width = cellW * cols;
out.height = cellH * Math.ceil(ids.length / cols);
const ctx = out.getContext("2d")!;
ids.forEach((shot, n) => {
  const [id, fill] = shot.split("@");
  const m = placeable(id, { x: 0, y: 0, r: 0, seed: 1, fill: fill === undefined ? 100 : Number(fill) });
  const { w, h } = footprintSize(id), cx = (w - 1) / 2, cz = (h - 1) / 2;
  const mesh = new THREE.Mesh(geometry(m), material);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.add(groundDecal(w, h, 1));
  scene.add(mesh);
  // on the front edge of the footprint, to the right
  if (person) scene.add(person), person.position.set(cx + w / 2 - 0.14, 0, cz + h / 2 + 0.02);
  const flames: Fire[] = [];
  for (let i = 0; i < m.fires.length; i += 4) flames.push({ x: m.fires[i], y: m.fires[i + 1], z: m.fires[i + 2], size: m.fires[i + 3] });
  fires.set(flames);
  fires.update(new THREE.Vector3(cx, 0, cz), 1.3);
  camera.position.set(cx, 20 * Math.sin(PITCH), cz + 20 * Math.cos(PITCH));
  camera.lookAt(cx, 0, cz);
  // the middle of the picture a little above the footprint: tall roofs stay in
  camera.position.y += 0.6;
  // fit: small buildings are shown bigger
  camera.zoom = q.get("fit") ? Math.min(2.8, 4.4 / (Math.max(w, h) + 0.6)) : 1;
  if (q.get("fit")) camera.position.y -= 0.4;
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);
  const x = (n % cols) * cellW, y = Math.floor(n / cols) * cellH;
  ctx.drawImage(renderer.domElement, x, y);
  ctx.fillStyle = "#fff";
  ctx.font = "13px sans-serif";
  ctx.fillText(`${shot} ${w}x${h} ${Math.round(m.index.length / 3)}t`, x + 6, y + 16);
  scene.remove(mesh);
  mesh.geometry.dispose();
});
document.body.style.margin = "0";
document.body.appendChild(out);
(globalThis as any).__done = true;
