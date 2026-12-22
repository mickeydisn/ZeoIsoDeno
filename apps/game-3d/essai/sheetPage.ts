/// <reference lib="dom" />
/** Page of `sheet.ts`: every asked building on its own patch of grass, seen like in the game, in one picture. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { footprintSize, placeable } from "../../../iso-game/3d/placeable.ts";
import { addWallTexture } from "../../../iso-game/3d/wallFx.ts";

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
renderer.setClearColor(0x6f8a48, 1);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.72;
renderer.shadowMap.enabled = true;
const scene = new THREE.Scene(), sun = new THREE.DirectionalLight(0xffe0b4, 3.3);
sun.position.set(-5, 9, 3);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 30 });
sun.shadow.bias = -0.002;
scene.add(sun, new THREE.HemisphereLight(0xa9c8f2, 0x6b5638, 0.75));
const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshPhongMaterial({ color: 0x6f8a48 }));
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.005;
ground.receiveShadow = true;
scene.add(ground);
const material = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 6, specular: 0x0a0a0a });
addWallTexture(material);
const camera = new THREE.OrthographicCamera(-2.5, 2.5, 2.5, -2.5, 0.1, 60);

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
  scene.add(mesh);
  camera.position.set(cx, 20 * Math.sin(PITCH), cz + 20 * Math.cos(PITCH));
  camera.lookAt(cx, 0, cz);
  // the middle of the picture a little above the footprint: tall roofs stay in
  camera.position.y += 0.6;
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
