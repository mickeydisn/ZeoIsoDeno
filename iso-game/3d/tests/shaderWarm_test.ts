// A slow shader is linked aside: the material stays plain until the driver has finished (no browser: a false card).
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { paintWhenReady } from "../shaderWarm.ts";

function check(ok: boolean, what: string): void {
  if (!ok) throw new Error(what);
}

/** A renderer whose `compile` links a program then asks about it, as three does. `parallel`: the extension is there. */
function falseRenderer(parallel: boolean) {
  const card = {
    linked: [] as unknown[],
    done: false,
    askedTooSoon: false,
    getExtension: () => parallel ? { COMPLETION_STATUS_KHR: 1 } : null,
    linkProgram(p: unknown) {
      card.linked.push(p);
    },
    getProgramParameter: () => card.done,
    isContextLost: () => false,
  };
  const renderer = {
    getContext: () => card,
    compile() {
      card.linkProgram({});
      card.askedTooSoon = true;
    },
  };
  return { card, renderer: renderer as unknown as THREE.WebGLRenderer };
}

function scene(): THREE.Scene {
  const s = new THREE.Scene();
  s.add(new THREE.DirectionalLight());
  return s;
}

Deno.test("shader warm-up: plain and matte until the program is linked, painted after", () => {
  const { card, renderer } = falseRenderer(true), world = scene();
  const material = new THREE.MeshPhongMaterial({ specular: 0xffffff });
  const painted: THREE.Material[] = [], clock: (() => void)[] = [];
  const link = card.linkProgram;
  paintWhenReady(renderer, world, new THREE.PerspectiveCamera(), material, (m) => painted.push(m), (run) => clock.push(run));
  check(material.specular.getHex() === 0 && !painted.length, "plain and matte while waiting");
  clock.shift()!();
  check(card.linked.length === 1 && !card.askedTooSoon, "the link starts, three is stopped before it waits for it");
  check(card.linkProgram === link, "the card is left as it was");
  check(world.children.length === 1, "the lights stay in the game's scene");
  check(painted.length === 1 && painted[0] !== material, "only the twin is painted while the driver works");
  card.done = true;
  clock.shift()!();
  check(painted[1] === material && material.specular.getHex() === 0xffffff && !clock.length, "painted when ready, with its shine");
});

Deno.test("shader warm-up: without the extension the material is painted at once", () => {
  const { renderer } = falseRenderer(false);
  const material = new THREE.MeshPhongMaterial(), painted: THREE.Material[] = [];
  paintWhenReady(renderer, scene(), new THREE.PerspectiveCamera(), material, (m) => painted.push(m), () => check(false, "no wait"));
  check(painted[0] === material, "painted at once");
});
