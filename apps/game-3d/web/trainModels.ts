/**
 * The engine, its tender and the wagons as three.js objects, drawn by the train kits (trainEngine.ts,
 * trainWagons.ts). Forward is +z, the rail head is y = 0, a car is two tiles long.
 */
// @ts-types="npm:@types/three@0.128.0"
import { CAR_PIVOT } from "@iso-engine/game/trainCurve.ts";
import * as THREE from "three";
import { electricBody } from "@iso-engine/generator/voxelBuilding/kits/trainElectric.ts";
import type { Primitive } from "@iso-engine/asset/voxelEnv/types.ts";
import { CYLINDER, driverAxle, DRIVER_R, DRIVERS, engineBody, LEADER_R, LEADERS, sideRod, tenderBody } from "@iso-engine/generator/voxelBuilding/kits/trainEngine.ts";
import { LIFT, wheelSet } from "@iso-engine/generator/voxelBuilding/kits/trainParts.ts";
import { bogieFrame, cargoHeap, wagonBody, wagonFor, type WagonKind } from "@iso-engine/generator/voxelBuilding/kits/trainWagons.ts";
import { pool, startSteam } from "./trainLights.ts";
import { kitGeometry, kitMesh } from "./trainMesh.ts";

export interface Car {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  rods: THREE.Object3D[];
  load: THREE.Group;
  /** The front and rear bogies of a wagon. */
  bogies: THREE.Object3D[];
}

const CYLINDER_AT: [number, number, number] = [CYLINDER[0], CYLINDER[2], CYLINDER[1]];

/** Distance from the middle of a wagon to each of its bogies. */
export const PIVOT = CAR_PIVOT;

const empty = (): Car => {
  const car: Car = { group: new THREE.Group(), wheels: [], rods: [], load: new THREE.Group(), bogies: [] };
  car.group.add(car.load);
  return car;
};

/** A rolling axle at (z ahead) under `on`, its own drawing shared by every car. */
function axle(car: Car, key: string, draw: () => Primitive[], r: number, z: number, on: THREE.Object3D = car.group): void {
  const w = kitMesh(kitGeometry(key, draw, LIFT));
  w.position.set(0, r, z);
  on.add(w);
  car.wheels.push(w);
}

export function engine(): Car {
  const car = empty(), g = car.group, body = kitMesh(kitGeometry("engine", engineBody));
  g.add(body);
  for (const z of DRIVERS) axle(car, "driver", driverAxle, DRIVER_R, z);
  for (const z of LEADERS) axle(car, "leader", () => wheelSet(LEADER_R, "wRed", 4), LEADER_R, z);
  // the view moves a rod to y = 0.21 + sin(a) * CRANK: in a mirrored holder it goes round with the pins
  for (const s of [-1, 1]) {
    const holder = new THREE.Group(), rod = kitMesh(kitGeometry(`rod${s}`, () => sideRod(s), LIFT));
    holder.position.y = DRIVER_R * 2;
    holder.scale.y = -1;
    rod.position.set(s * 0.335, DRIVER_R, -0.05);
    holder.add(rod);
    g.add(holder);
    car.rods.push(rod);
  }
  g.add(pool(0, 2.3, 0.85, 1.5), pool(0, -0.7, 0.95, 0.75));
  startSteam(g, body, CYLINDER_AT);
  return car;
}

export function tender(): Car {
  const car = empty();
  car.group.add(kitMesh(kitGeometry("tender", tenderBody)));
  for (const end of [1, -1]) {
    const bogie = new THREE.Group();
    bogie.position.z = end * 0.45;
    car.group.add(bogie);
    car.bogies.push(bogie);
    for (const z of [-0.15, 0.15]) axle(car, "small", () => wheelSet(0.13), 0.13, z, bogie);
  }
  return car;
}

export const locomotiveCar = engine;

/** One half of the electric locomotive (`rear`: turned round, no pantograph), on the bogies of a wagon. */
export function electricCar(rear: boolean): Car {
  const car = empty(), g = car.group, holder = new THREE.Group();
  holder.add(kitMesh(kitGeometry(`electric-${rear}`, () => electricBody(!rear))));
  if (rear) holder.rotation.y = Math.PI;
  g.add(holder);
  for (const end of [1, -1]) {
    const bogie = new THREE.Group();
    bogie.position.z = end * PIVOT;
    bogie.add(kitMesh(kitGeometry("bogie", bogieFrame, LIFT)));
    g.add(bogie);
    car.bogies.push(bogie);
    for (const z of [-0.15, 0.15]) axle(car, "small", () => wheelSet(0.13), 0.13, z, bogie);
  }
  g.add(pool(0, rear ? -2.3 : 2.3, 0.85, 1.5));
  return car;
}

/** A wagon of a kind; `n`, its place in the train, gives its wear and its number. */
export function wagon(kind: WagonKind = "open", n = 0): Car {
  const car = empty(), g = car.group, v = n % 3, body = kitMesh(kitGeometry(`wagon-${kind}-${v}`, () => wagonBody(kind, v)));
  g.add(body);
  g.userData = { kind, v, body };
  for (const end of [1, -1]) {
    const bogie = new THREE.Group();
    bogie.position.z = end * PIVOT;
    bogie.add(kitMesh(kitGeometry("bogie", bogieFrame, LIFT)));
    g.add(bogie);
    car.bogies.push(bogie);
    for (const z of [-0.15, 0.15]) axle(car, "small", () => wheelSet(0.13), 0.13, z, bogie);
  }
  if (kind === "coach") g.add(pool(0, 0, 1.0, 1.25));
  return car;
}

/** As the view calls it: `Array.from` gives the place in the train. */
export const wagonCar = (_?: unknown, n = 0): Car => wagon("open", n);

/**
 * The cargo of a wagon: the wagon takes the shape that carries the item (open, log car, tank,
 * van) and its heap grows in four steps.
 */
export function fill(car: Car, id: string | undefined, share: number): void {
  const data = car.group.userData as { kind: WagonKind; v: number; body: THREE.Mesh };
  const kind = id ? wagonFor(id) : data.kind, level = id && (kind === "open" || kind === "log") ? Math.ceil(Math.min(1, share) * 4) : 0;
  if (kind !== data.kind) {
    data.kind = kind;
    data.body.geometry = kitGeometry(`wagon-${kind}-${data.v}`, () => wagonBody(kind, data.v));
  }
  if (car.load.userData.key === `${id}:${level}`) return;
  car.load.userData.key = `${id}:${level}`;
  car.load.clear();
  if (level > 0) car.load.add(kitMesh(kitGeometry(`load-${id}-${level}`, () => cargoHeap(id!, level))));
}
