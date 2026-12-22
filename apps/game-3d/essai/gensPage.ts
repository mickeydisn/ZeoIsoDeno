/// <reference lib="dom" />
/** Page of `gens.ts`: the reference, the lumberjack close, and at the game's distance (60 degrees, 64 px a tile). */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { placeable } from "../../../iso-game/3d/placeable.ts";
import { addWallTexture } from "../../../iso-game/3d/wallFx.ts";
import { loadPeople } from "../../../libs/3d/character/people/load.ts";
import { Person } from "../../../libs/3d/character/people/person.ts";

const CELL = 520, LOW = 360;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setClearColor(0x342820, 1);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
// the exposure of the houses' contact sheet (sheetPage.ts)
renderer.toneMappingExposure = 0.72;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

/** `ground` 0 = only the shadows, over the flat colour behind. */
function scene(ground: number, reach: number) {
  const s = new THREE.Scene(), sun = new THREE.DirectionalLight(0xffe0b4, 3.3);
  sun.position.set(-5, 9, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 30 });
  sun.shadow.bias = -0.0006;
  s.add(sun, new THREE.HemisphereLight(0xa9c8f2, 0x6b5638, 0.75));
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), ground ? new THREE.MeshPhongMaterial({ color: ground, shininess: 0 }) : new THREE.ShadowMaterial({ opacity: 0.4 }));
  plane.rotation.x = -Math.PI / 2;
  plane.position.y = -0.002;
  plane.receiveShadow = true;
  s.add(plane);
  return s;
}

/** The soft dark patch under the feet. */
function contact(): THREE.Mesh {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d")!, fade = ctx.createRadialGradient(32, 32, 2, 32, 32, 31);
  fade.addColorStop(0, "rgba(0,0,0,0.65)");
  fade.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 64, 64);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.002;
  return m;
}

const people = await loadPeople("/people");
/** The lumberjack walking; a tile is 3 m. */
function lumberjack(x: number, z: number, turn: number, time: number): THREE.Group {
  const person = new Person(people);
  person.carryWood();
  person.group.add(contact());
  person.group.scale.setScalar(1 / 3);
  person.group.position.set(x, 0, z);
  person.group.rotation.y = turn;
  person.pose("walk", time);
  return person.group;
}

function look(width: number, height: number, pixels: number, pitch: number, target: THREE.Vector3): THREE.OrthographicCamera {
  const w = width / pixels / 2, h = height / pixels / 2, camera = new THREE.OrthographicCamera(-w, w, h, -h, 0.1, 80);
  camera.position.set(target.x, target.y + 20 * Math.sin(pitch), target.z + 20 * Math.cos(pitch));
  camera.lookAt(target);
  renderer.setSize(width, height);
  return camera;
}

const out = document.createElement("canvas");
out.width = CELL * 2;
out.height = CELL + LOW;
const ctx = out.getContext("2d")!;
const picture = new Image();
picture.src = "/reference.png";
await picture.decode();
ctx.drawImage(picture, 0, 0, CELL, CELL);

// close, front three-quarter, on the reference's brown
const close = scene(0, 1.2);
close.add(lumberjack(0, 0, 0.12, 0.33));
renderer.render(close, look(CELL, CELL, CELL / 0.74, 0.36, new THREE.Vector3(0, 0.31, 0)));
ctx.drawImage(renderer.domElement, CELL, 0);

// at the game's distance, in front of a hut of the first age
const game = scene(0x6f8a48, 5);
const m = placeable("hutte", { x: 0, y: 0, r: 0, seed: 1, fill: 100 });
const geometry = new THREE.BufferGeometry();
for (const [name, data, size] of [["position", m.positions, 3], ["normal", m.normals, 3], ["color", m.colors, 3], ["aFx", m.fx, 4]] as const) {
  geometry.setAttribute(name, new THREE.BufferAttribute(data, size));
}
geometry.setIndex(new THREE.BufferAttribute(m.index, 1));
const walls = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 6, specular: 0x0a0a0a });
addWallTexture(walls);
const hut = new THREE.Mesh(geometry, walls);
hut.castShadow = hut.receiveShadow = true;
game.add(hut, lumberjack(-0.4, 2.2, 0.5, 0.33), lumberjack(1.7, 2, -0.9, 0.75));
renderer.render(game, look(CELL, LOW, 64, Math.PI / 3, new THREE.Vector3(0.6, 0.2, 1.1)));
ctx.drawImage(renderer.domElement, 0, CELL);
// the same pixels, twice as large, to judge them
ctx.imageSmoothingEnabled = false;
ctx.drawImage(renderer.domElement, CELL / 4, LOW / 4, CELL / 2, LOW / 2, CELL, CELL, CELL, LOW);
ctx.fillStyle = "#fff";
ctx.font = "14px sans-serif";
ctx.fillText("reference 2", 8, CELL - 8);
ctx.fillText("ours, close", CELL + 8, CELL - 8);
ctx.fillText("game distance 1:1", 8, CELL + LOW - 8);
ctx.fillText("the same x2", CELL + 8, CELL + LOW - 8);
document.body.appendChild(out);

// six phases of one step cycle, close
const march = document.createElement("canvas");
march.id = "march";
march.width = 300 * 6;
march.height = 380;
const strip = march.getContext("2d")!;
const length = people.clip("male", "walk").duration;
for (let i = 0; i < 6; i++) {
  const s = scene(0, 1.2);
  s.add(lumberjack(0, 0, 0.12, (i / 6) * length));
  renderer.render(s, look(300, 380, 380 / 0.86, 0.36, new THREE.Vector3(0, 0.34, 0)));
  strip.drawImage(renderer.domElement, i * 300, 0);
}
document.body.appendChild(march);
(globalThis as any).__done = true;
