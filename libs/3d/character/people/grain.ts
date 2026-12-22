/** Small textures painted in a canvas for the objects the pack does not have: bark, cut wood, rough cloth, fur, stone. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";

/** The same speckles every time. */
function dice(seed: number): () => number {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

type Paint = (ctx: CanvasRenderingContext2D, random: () => number) => void;

function texture(base: string, paint: Paint): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d")!, random = dice(11);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 128, 128);
  paint(ctx, random);
  for (let i = 0; i < 700; i++) {
    ctx.fillStyle = random() < 0.65 ? "rgba(0,0,0,0.22)" : "rgba(255,235,200,0.10)";
    ctx.fillRect(random() * 128, random() * 128, 2, 2);
  }
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Lines along `v` (the length of a bar), of random widths. */
const streaks = (colours: string[], count: number, wide: number): Paint => (ctx, random) => {
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = colours[Math.floor(random() * colours.length)];
    ctx.fillRect(random() * 128, random() * 128 - 30, 1 + random() * wide, 20 + random() * 90);
  }
};

const rings: Paint = (ctx) => {
  for (let r = 10; r < 56; r += 10) {
    ctx.strokeStyle = "rgba(95,60,30,0.6)";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(64, 64, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = "#35230f";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(64, 64, 61, 0, Math.PI * 2);
  ctx.stroke();
};

/** Long thin fibres and wandering dark cracks running the length of the trunk. */
const bark: Paint = (ctx, random) => {
  for (const [colour, count, wide] of [["#3a2819", 110, 2], ["#271b11", 110, 2], ["#47321f", 40, 1]] as const) {
    ctx.fillStyle = colour;
    for (let i = 0; i < count; i++) ctx.fillRect(random() * 128, random() * 128 - 40, wide, 25 + random() * 70);
  }
  ctx.fillStyle = "#0e0804";
  for (let i = 0; i < 11; i++) {
    let x = i * 12 + random() * 6;
    for (let y = -4; y < 128; y += 6) ctx.fillRect(x += random() * 4 - 2, y, 2, random() < 0.85 ? 7 : 2);
  }
};

export function makeGrains() {
  const mat = (map: THREE.Texture) => new THREE.MeshPhongMaterial({ map, shininess: 4, specular: 0x050505, side: THREE.DoubleSide });
  return {
    bark: mat(texture("#302115", bark)),
    cut: mat(texture("#d2ac76", rings)),
    wood: mat(texture("#5c4024", streaks(["#3f2b15", "#75542f"], 70, 3))),
    leather: mat(texture("#4a3728", streaks(["#3a2a1d", "#5a4431"], 50, 6))),
    tunic: mat(texture("#4a3c30", streaks(["#40342a", "#54453a"], 40, 8))),
    sleeve: mat(texture("#30241b", streaks(["#271d15", "#3a2c21"], 40, 8))),
    rope: mat(texture("#7a6443", streaks(["#574529", "#94794f"], 90, 2))),
    red: mat(texture("#3c1d17", streaks(["#341912", "#44221b"], 24, 8))),
    wrap: mat(texture("#54452f", streaks(["#3e3224", "#68583e"], 90, 5))),
    fur: mat(texture("#6a5642", streaks(["#3e3023", "#8a7258", "#4e3e2e"], 500, 2))),
    steel: new THREE.MeshPhongMaterial({ color: 0x3c4148, shininess: 40, specular: 0x333333 }),
    edge: new THREE.MeshPhongMaterial({ color: 0xaab0b8, shininess: 60, specular: 0x444444 }),
  };
}
export type Grains = ReturnType<typeof makeGrains>;
