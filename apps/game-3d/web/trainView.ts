/** The rails, stations and trains of the state, in 3D. The rules move the trains; here they glide between two steps. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { CAR } from "@iso-engine/game/trains.ts";
import { COAL_TANK, WAGON_CAP } from "@iso-engine/game/trainCargo.ts";
import type { GameState } from "@iso-engine/game/types.ts";
import type { Train } from "@iso-engine/game/trainTypes.ts";
import { along } from "./trainCurve.ts";
import { type Car, fill, locomotiveCar, PIVOT, wagonCar } from "./trainModels.ts";
import * as models from "./trainModels.ts";
import { stationModel } from "./trainStation.ts";
import { trackGroup } from "./trainTrack.ts";

const PUFFS = 90, LIFE = 2.4;
type Height = (x: number, z: number) => number;

function sign(name: string): THREE.Sprite {
  const c = document.createElement("canvas"), g = c.getContext("2d")!;
  c.width = 256;
  c.height = 64;
  g.fillStyle = "#26231e";
  g.fillRect(0, 0, 256, 64);
  g.strokeStyle = "#9a7a32";
  g.lineWidth = 6;
  g.strokeRect(3, 3, 250, 58);
  g.fillStyle = "#e8dfc8";
  g.font = "bold 30px sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(name, 128, 34, 236);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c) }));
  s.scale.set(1.7, 0.42, 1);
  return s;
}

export /** The tender of the drawings once they have one; until then, a plain wagon. */
const tenderCar = (): Car => (models as { tender?: () => Car }).tender?.() ?? wagonCar();

export class TrainView {
  readonly group = new THREE.Group();
  /** Where the train followed by the camera is. */
  readonly heads = new Map<number, THREE.Vector3>();
  private track: THREE.Group | null = null;
  private drawn = "";
  private stations = new THREE.Group();
  private stationsSig = "";
  private waits = new Map<number, THREE.Sprite>();
  private cars = new Map<number, { cars: Car[]; at: number; key: string; way: number }>();
  private smoke: THREE.InstancedMesh;
  private puffs: { x: number; y: number; z: number; born: number }[] = [];
  private time = 0;
  private due = 0;

  constructor(private y: Height) {
    this.smoke = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ color: 0x6f6a63, transparent: true, opacity: 0.45, depthWrite: false }), PUFFS);
    this.smoke.frustumCulled = false;
    this.smoke.count = 0;
    this.group.name = "trains";
    this.group.add(this.stations, this.smoke);
  }

  update(dt: number, s: GameState): void {
    this.time += dt;
    this.due -= dt;
    if (this.due <= 0) {
      this.due = 0.5;
      this.lines(s);
    }
    const live = new Set<number>();
    for (const t of s.rail?.trains ?? []) {
      live.add(t.id);
      this.train(t, dt);
    }
    for (const [id, v] of this.cars) if (!live.has(id)) (this.group.remove(...v.cars.map((c) => c.group)), this.cars.delete(id), this.heads.delete(id));
    for (const [id, w] of this.waits) if (!live.has(id)) (this.group.remove(w), this.waits.delete(id));
    this.puffs = this.puffs.filter((p) => this.time - p.born < LIFE);
    const m = new THREE.Matrix4();
    this.puffs.forEach((p, i) => {
      const age = this.time - p.born, r = 0.09 + age * 0.14;
      m.makeScale(r, r, r).setPosition(p.x + age * 0.18, p.y + age * 0.55, p.z);
      this.smoke.setMatrixAt(i, m);
    });
    this.smoke.count = this.puffs.length;
    this.smoke.instanceMatrix.needsUpdate = true;
  }

  private lines(s: GameState): void {
    const sig = Object.keys(s.paths).filter((k) => s.paths[k]).map((k) => `${k}${s.paths[k]}`).join(";");
    if (sig !== this.drawn) {
      this.drawn = sig;
      if (this.track) this.group.remove(this.track);
      this.group.add(this.track = trackGroup(s.paths, this.y));
    }
    const names = JSON.stringify(s.rail?.stations ?? []);
    if (names === this.stationsSig) return;
    this.stationsSig = names;
    this.stations.clear();
    for (const st of s.rail?.stations ?? []) {
      const x = st.x + 0.5, z = st.y + 0.5, g = new THREE.Group();
      // the platform behind the track, so it hides no train
      const flat = s.paths[`${st.x + 1},${st.y}`] || s.paths[`${st.x - 1},${st.y}`];
      g.position.set(x, this.y(x, z), z);
      const model = stationModel();
      model.rotation.y = flat ? Math.PI / 2 : Math.PI;
      g.add(model);
      const name = sign(st.name);
      name.position.set(flat ? 0 : -0.95, 1.65, flat ? -0.95 : 0);
      g.add(name);
      this.stations.add(g);
    }
  }

  private train(t: Train, dt: number): void {
    const key = `${t.wagons}`;
    let v = this.cars.get(t.id);
    if (!v || v.key !== key) {
      if (v) this.group.remove(...v.cars.map((c) => c.group));
      v = { cars: [locomotiveCar(), tenderCar(), ...Array.from({ length: t.wagons }, wagonCar)], at: t.at, key, way: 0 };
      this.cars.set(t.id, v);
      this.group.add(...v.cars.map((c) => c.group));
    }
    const before = v.at;
    v.at += t.speed * dt;
    v.at += (t.at - v.at) * Math.min(1, dt * 5);
    if (Math.abs(t.at - v.at) > 1.2) v.at = t.at;
    else v.way += Math.max(0, v.at - before);
    v.cars.forEach((car, i) => {
      // the two bogies of the car, then the car between them
      const pivot = i ? PIVOT : 0.7, mid = v!.at - i * CAR - CAR / 2;
      const front = along(t.tiles, mid + pivot), back = along(t.tiles, mid - pivot);
      const x = (front.x + back.x) / 2, z = (front.z + back.z) / 2;
      const fy = this.y(front.x, front.z), by = this.y(back.x, back.z);
      car.group.position.set(x, (fy + by) / 2 + 0.115, z);
      const yaw = Math.atan2(front.x - back.x, front.z - back.z);
      car.group.rotation.set(-Math.atan2(fy - by, 2 * pivot), yaw, 0, "YXZ");
      // each bogie turns with its own piece of track
      car.bogies.forEach((b, j) => (b.rotation.y = (j ? back : front).yaw - yaw));
      for (const w of car.wheels) w.rotation.x = v!.way / (w.position.y || 0.2);
      car.rods.forEach((r, j) => {
        const a = v!.way / 0.21 + (j % 2) * Math.PI / 2;
        r.position.y = 0.21 + Math.sin(a) * 0.07;
        r.position.z = -0.05 + Math.cos(a) * 0.07;
      });
      // the tender shows its coal, the wagons their cargo
      if (i === 1) fill(car, "coal", t.coal / COAL_TANK);
      else if (i) fill(car, t.cargo[i - 2]?.id, (t.cargo[i - 2]?.n ?? 0) / WAGON_CAP);
    });
    const loco = v.cars[0].group;
    loco.updateMatrixWorld();
    this.heads.set(t.id, loco.position);
    // it says where it waits for the track
    let w = this.waits.get(t.id);
    if (!w && t.why === "blocked") this.group.add((this.waits.set(t.id, w = sign("Voie occupée")), w));
    if (w) (w.visible = t.why === "blocked", w.position.copy(loco.position).setY(loco.position.y + 1.9));
    // more puffs when it pulls
    if (Math.floor(this.time * (2 + t.speed * 2)) !== Math.floor((this.time - dt) * (2 + t.speed * 2)) && this.puffs.length < PUFFS) {
      const p = loco.localToWorld(new THREE.Vector3(0, 1.3, 0.72));
      this.puffs.push({ x: p.x, y: p.y, z: p.z, born: this.time });
    }
  }
}
