/** Small textures painted in a canvas for the objects the pack does not have: bark, cut wood, rough cloth, fur, stone. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";

/** The same speckles every time. */
function dice(seed: number): () => number {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

type Paint = (ctx: CanvasRenderingContext2D, random: () => number) => void;

/** Painted on 512 pixels; the paints below are written for a square of 128. */
function texture(base: string, paint: Paint): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext("2d")!, random = dice(11);
  ctx.scale(4, 4);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 128, 128);
  paint(ctx, random);
  for (let i = 0; i < 5000; i++) {
    ctx.fillStyle = random() < 0.65 ? "rgba(0,0,0,0.14)" : "rgba(255,235,200,0.07)";
    ctx.fillRect(random() * 128, random() * 128, 0.7, 0.7);
  }
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

/** Soft stains and worn patches, then creases: leather and rough cloth. */
const worn = (dark: string, light: string, creases: number): Paint => (ctx, random) => {
  for (let i = 0; i < 90; i++) {
    const x = random() * 128, y = random() * 128, r = 3 + random() * 16;
    const fade = ctx.createRadialGradient(x, y, 0, x, y, r);
    fade.addColorStop(0, random() < 0.6 ? dark : light);
    fade.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = fade;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  ctx.lineWidth = 0.6;
  for (let i = 0; i < creases; i++) {
    const x = random() * 128, y = random() * 128;
    ctx.strokeStyle = random() < 0.65 ? "rgba(12,7,3,0.5)" : "rgba(220,190,150,0.22)";
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + random() * 10 - 5, y + 6, x + random() * 8 - 4, y + 8 + random() * 14);
    ctx.stroke();
  }
};

/** Leather straps wound round, one over the other. */
const wound: Paint = (ctx, random) => {
  for (let y = -40; y < 160; y += 13) {
    ctx.strokeStyle = "rgba(10,6,2,0.8)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, y + random() * 3);
    ctx.lineTo(128, y + 26 + random() * 3);
    ctx.stroke();
    ctx.strokeStyle = "rgba(215,175,125,0.28)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, y + 3);
    ctx.lineTo(128, y + 29);
    ctx.stroke();
  }
};

const rings: Paint = (ctx, random) => {
  for (let r = 6; r < 56; r += 5 + random() * 3) {
    ctx.strokeStyle = "rgba(110,72,36,0.6)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(64, 64, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.lineWidth = 1;
  for (let i = 0; i < 5; i++) {
    const a = random() * 6.3;
    ctx.beginPath();
    ctx.moveTo(64, 64);
    ctx.lineTo(64 + Math.cos(a) * 55, 64 + Math.sin(a) * 55);
    ctx.stroke();
  }
  ctx.strokeStyle = "#35230f";
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.arc(64, 64, 61, 0, Math.PI * 2);
  ctx.stroke();
};

/** Deep wandering cracks and fine fibres along the trunk. */
const bark: Paint = (ctx, random) => {
  ctx.lineWidth = 0.8;
  for (let i = 0; i < 260; i++) {
    const x = random() * 128, y = random() * 148 - 20;
    ctx.strokeStyle = ["#2a1f16", "#453628", "#1e150e", "#564434"][Math.floor(random() * 4)];
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + random() * 4 - 2, y + 8 + random() * 26);
    ctx.stroke();
  }
  for (let i = 0; i < 16; i++) {
    let x = i * 8 + random() * 5;
    ctx.beginPath();
    ctx.moveTo(x, -4);
    for (let y = 6; y < 140; y += 10) ctx.lineTo(x += random() * 5 - 2.5, y);
    ctx.strokeStyle = "#120b06";
    ctx.lineWidth = 0.8 + random() * 2;
    ctx.stroke();
  }
};

export function makeGrains() {
  const mat = (map: THREE.Texture) => new THREE.MeshPhongMaterial({ map, shininess: 4, specular: 0x050505, side: THREE.DoubleSide });
  const dark = "rgba(15,9,4,0.45)", light = "rgba(170,140,105,0.28)";
  return {
    bark: mat(texture("#31251c", bark)),
    cut: mat(texture("#e2be88", rings)),
    wood: mat(texture("#3e2c1b", worn(dark, light, 90))),
    leather: mat(texture("#3c2b1e", worn(dark, light, 90))),
    tunic: mat(texture("#4c3b2b", worn(dark, light, 130))),
    trousers: mat(texture("#382c22", worn(dark, light, 90))),
    rope: mat(texture("#816a46", worn(dark, light, 160))),
    red: mat(texture("#763428", worn("rgba(25,6,3,0.4)", "rgba(160,95,70,0.2)", 45))),
    wrap: mat(texture("#a08863", wound)),
    straps: mat(texture("#4b3524", wound)),
    fur: mat(texture("#8c7456", worn("rgba(20,12,6,0.6)", "rgba(190,165,130,0.4)", 420))),
    steel: new THREE.MeshPhongMaterial({ color: 0x3c4148, shininess: 40, specular: 0x333333 }),
    edge: new THREE.MeshPhongMaterial({ color: 0xc4cad2, emissive: 0x22262a, shininess: 60, specular: 0x555555 }),
  };
}
export type Grains = ReturnType<typeof makeGrains>;
