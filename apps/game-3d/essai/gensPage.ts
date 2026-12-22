/// <reference lib="dom" />
/** Page of `gens.ts`: the reference, the lumberjack close, and at the game's distance (60 degrees, 64 px a tile). */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { LIGHT, useFilmLight } from "../../../libs/3d/look/light.ts";
import { loadPeople } from "../../../libs/3d/character/people/load.ts";
import { Person } from "../../../libs/3d/character/people/person.ts";

const CELL = 520;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
// the light and the grade of the game
useFilmLight(renderer);
renderer.setClearColor(0x342820, 1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

/** `ground` 0 = only the shadows, over the flat colour behind. */
function scene(ground: number, reach: number) {
  const s = new THREE.Scene(), sun = new THREE.DirectionalLight(LIGHT.sun, LIGHT.sunOn);
  sun.position.set(-5, 9, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 30 });
  sun.shadow.bias = -0.0006;
  s.add(sun, new THREE.HemisphereLight(LIGHT.sky, LIGHT.ground, LIGHT.skyOn));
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
  person.carry(true);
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
out.height = CELL;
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

ctx.fillStyle = "#fff";
ctx.font = "14px sans-serif";
ctx.fillText("reference 2", 8, CELL - 8);
ctx.fillText("ours, close", CELL + 8, CELL - 8);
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
