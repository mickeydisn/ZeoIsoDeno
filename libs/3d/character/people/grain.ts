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
  for (let i = 0; i < 2600; i++) {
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
  for (let r = 8; r < 60; r += 9) {
    ctx.strokeStyle = "rgba(70,40,18,0.55)";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(64, 64, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = "#2b1c10";
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.arc(64, 64, 61, 0, Math.PI * 2);
  ctx.stroke();
};

export function makeGrains() {
  const mat = (map: THREE.Texture) => new THREE.MeshPhongMaterial({ map, color: 0x8c8480, shininess: 4, specular: 0x050505, side: THREE.DoubleSide });
  return {
    bark: mat(texture("#4a3522", streaks(["#2a1c11", "#1d130b", "#64492e"], 260, 4))),
    cut: mat(texture("#8a6a44", rings)),
    wood: mat(texture("#54391f", streaks(["#33220f", "#6e4d2a"], 90, 3))),
    leather: mat(texture("#35261a", streaks(["#22170e", "#4a3624"], 120, 6))),
    rope: mat(texture("#6b5737", streaks(["#3f3120", "#8a744c"], 200, 2))),
    red: mat(texture("#5a1f18", streaks(["#3b120e", "#6f2c1f"], 130, 5))),
    wrap: mat(texture("#4d4231", streaks(["#2f281d", "#665940"], 150, 5))),
    fur: mat(texture("#45362a", streaks(["#1f1710", "#6d5842", "#2c2118"], 500, 2))),
    stone: mat(texture("#6d6c68", streaks(["#4c4b48", "#8d8b85"], 80, 10))),
  };
}
export type Grains = ReturnType<typeof makeGrains>;
