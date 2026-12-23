/**
 * Locomotive and wagons, built of plain solids: heavy dark worn metal, rust, soot, one dull ochre
 * accent. Forward is +z, the rail head is y = 0, a car is two tiles long.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";

export const METAL = { iron: 0x34363a, dark: 0x202124, soot: 0x17171a, rust: 0x6e4a34, steel: 0x74767a, ochre: 0x9a7a32, wood: 0x4d3d2e };
const mats = new Map<number, THREE.MeshLambertMaterial>();
export const metal = (color: number) => mats.get(color) ?? mats.set(color, new THREE.MeshLambertMaterial({ color })).get(color)!;

function add(g: THREE.Object3D, geo: THREE.BufferGeometry, color: number, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(geo, metal(color));
  m.position.set(x, y, z);
  m.castShadow = true;
  g.add(m);
  return m;
}
export const box = (g: THREE.Object3D, color: number, w: number, h: number, d: number, x: number, y: number, z: number) => add(g, new THREE.BoxGeometry(w, h, d), color, x, y, z);
/** A cylinder lying along z. */
const drum = (g: THREE.Object3D, color: number, r: number, len: number, x: number, y: number, z: number) => add(g, new THREE.CylinderGeometry(r, r, len, 14).rotateX(Math.PI / 2), color, x, y, z);
const post = (g: THREE.Object3D, color: number, top: number, bottom: number, h: number, x: number, y: number, z: number) => add(g, new THREE.CylinderGeometry(top, bottom, h, 10), color, x, y, z);

export interface Car {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  rods: THREE.Object3D[];
  load: THREE.Group;
  /** The front and rear bogies of a wagon. */
  bogies: THREE.Object3D[];
}

/** Distance from the middle of a wagon to each of its bogies. */
export const PIVOT = 0.55;

function wheel(car: Car, r: number, x: number, z: number, on: THREE.Object3D = car.group): void {
  const w = new THREE.Group();
  w.position.set(x, r, z);
  add(w, new THREE.CylinderGeometry(r, r, 0.07, 14).rotateZ(Math.PI / 2), METAL.soot, 0, 0, 0);
  box(w, METAL.rust, 0.09, r * 1.7, 0.04, 0, 0, 0);
  box(w, METAL.rust, 0.09, 0.04, r * 1.7, 0, 0, 0);
  on.add(w);
  car.wheels.push(w);
}

const empty = (): Car => {
  const car: Car = { group: new THREE.Group(), wheels: [], rods: [], load: new THREE.Group(), bogies: [] };
  car.group.add(car.load);
  return car;
};

export function locomotiveCar(): Car {
  const car = empty(), g = car.group;
  box(g, METAL.dark, 0.66, 0.12, 1.86, 0, 0.36, 0);
  drum(g, METAL.iron, 0.27, 1.05, 0, 0.68, 0.3);
  for (const z of [-0.12, 0.22, 0.56]) drum(g, METAL.rust, 0.285, 0.05, 0, 0.68, z);
  drum(g, METAL.soot, 0.29, 0.2, 0, 0.68, 0.86);
  drum(g, METAL.steel, 0.09, 0.04, 0, 0.68, 0.97);
  post(g, METAL.soot, 0.13, 0.08, 0.34, 0, 1.08, 0.72);
  post(g, METAL.ochre, 0.1, 0.13, 0.16, 0, 0.99, 0.25);
  post(g, METAL.iron, 0.08, 0.1, 0.14, 0, 0.97, -0.05);
  // the cab: walls with windows, a worn roof
  box(g, METAL.iron, 0.7, 0.36, 0.55, 0, 0.6, -0.56);
  for (const x of [-0.32, 0.32]) for (const z of [-0.8, -0.32]) box(g, METAL.iron, 0.06, 0.34, 0.07, x, 0.95, z);
  box(g, 0x4a4641, 0.78, 0.07, 0.7, 0, 1.15, -0.56);
  for (const z of [-0.84, -0.56, -0.28]) box(g, METAL.rust, 0.8, 0.02, 0.04, 0, 1.19, z);
  box(g, METAL.ochre, 0.3, 0.04, 0.22, 0, 1.2, -0.56);
  box(g, METAL.ochre, 0.72, 0.045, 0.57, 0, 0.74, -0.56);
  box(g, METAL.rust, 0.7, 0.1, 0.09, 0, 0.33, 0.97);
  for (const x of [-0.22, 0.22]) drum(g, METAL.steel, 0.055, 0.12, x, 0.34, 1.05);
  for (const y of [0.24, 0.16]) box(g, METAL.dark, 0.6, 0.035, 0.08, 0, y, 1.02 + (0.24 - y));
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.06), new THREE.MeshBasicMaterial({ color: 0xffd98a }));
  lamp.position.set(0, 0.99, 0.93);
  g.add(lamp);
  for (const x of [-0.3, 0.3]) {
    for (const z of [-0.55, -0.02, 0.45]) wheel(car, 0.21, x, z);
    wheel(car, 0.12, x, 0.83);
    car.rods.push(box(g, METAL.steel, 0.03, 0.045, 1.05, x * 1.2, 0.21, -0.05));
  }
  return car;
}

export function wagonCar(): Car {
  const car = empty(), g = car.group;
  box(g, METAL.dark, 0.64, 0.1, 1.76, 0, 0.3, 0);
  box(g, METAL.wood, 0.64, 0.04, 1.66, 0, 0.36, 0);
  for (const x of [-0.33, 0.33]) {
    box(g, METAL.rust, 0.06, 0.3, 1.64, x, 0.52, 0);
    for (const z of [-0.76, -0.27, 0.27, 0.76]) box(g, METAL.dark, 0.085, 0.34, 0.08, x, 0.52, z);
  }
  for (const end of [1, -1]) {
    const bogie = new THREE.Group();
    bogie.position.z = end * PIVOT;
    box(bogie, METAL.soot, 0.42, 0.07, 0.5, 0, 0.18, 0);
    for (const x of [-0.29, 0.29]) for (const z of [-0.14, 0.14]) wheel(car, 0.13, x, z, bogie);
    g.add(bogie);
    car.bogies.push(bogie);
  }
  for (const z of [-0.84, 0.84]) box(g, METAL.rust, 0.66, 0.28, 0.06, 0, 0.51, z);
  for (const z of [-0.95, 0.95]) box(g, METAL.steel, 0.06, 0.05, 0.16, 0, 0.3, z);
  car.group.add(car.load);
  return car;
}

const LOOK: Record<string, number> = { coal: 0x141416, stone: 0x8d8a84, iron_ore: 0x8a5540, copper_ore: 0x5f8a72, iron: 0x9da1a8, copper: 0xb06a42, wood: 0x6b4c2e, wheat: 0xc2a24a, clay: 0xa2674a };
const colorOf = (id: string) => LOOK[id] ?? [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) & 0x7f7f7f, 0x202020) + 0x303030;
const lump = new THREE.DodecahedronGeometry(0.11);

/** The cargo in a wagon: a heap that grows, in the colour of the item. */
export function fill(car: Car, id: string | undefined, share: number): void {
  const n = id ? Math.ceil(share * 24) : 0;
  if (car.load.userData.key === `${id}:${n}`) return;
  car.load.userData.key = `${id}:${n}`;
  car.load.clear();
  for (let i = 0; i < n; i++) {
    const layer = Math.floor(i / 12), k = i % 12;
    const m = add(car.load, lump, colorOf(id!), (k % 3 - 1) * 0.18, 0.47 + layer * 0.15 + (k % 2) * 0.02, (Math.floor(k / 3) - 1.5) * 0.36);
    m.rotation.set(i, i * 2.1, i * 0.7);
  }
}
