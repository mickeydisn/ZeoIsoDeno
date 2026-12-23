// A draw whose program is still linking is left out, and comes back once the driver has finished (no browser: a false card).
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { gateShaders } from "../shaderGate.ts";

function check(ok: boolean, what: string): void {
  if (!ok) throw new Error(what);
}

const UNIFORMS = 1, DONE = 2;

/** A renderer that draws as three does: it asks the program for its uniforms at the first draw. */
function falseRenderer(parallel: boolean) {
  const card = {
    ACTIVE_UNIFORMS: UNIFORMS,
    done: false,
    blocked: false,
    deleted: false,
    isProgram: () => !card.deleted,
    getExtension: () => parallel ? { COMPLETION_STATUS_KHR: DONE } : null,
    isContextLost: () => false,
    getProgramParameter(_p: unknown, what: number) {
      if (card.deleted) throw new Error("WebGL: attempt to use a deleted object");
      if (what === DONE) return card.done;
      if (!card.done) card.blocked = true;
      return 3;
    },
  };
  const program = {};
  const drawn: unknown[] = [];
  const renderer = {
    getContext: () => card,
    renderBufferDirect(_c: unknown, _s: unknown, _g: unknown, material: unknown) {
      card.getProgramParameter(program, UNIFORMS);
      drawn.push(material);
    },
  };
  const draw = (m: THREE.Material, object: unknown = {}) => (renderer.renderBufferDirect as (...a: unknown[]) => void)(null, null, null, m, object, null);
  return { card, renderer: renderer as unknown as THREE.WebGLRenderer, draw, drawn };
}

Deno.test("shader gate: a program still linking is not waited for, its draw comes later", () => {
  const { card, renderer, draw, drawn } = falseRenderer(true);
  const gate = gateShaders(renderer), material = new THREE.MeshPhongMaterial();
  const version = material.version;
  draw(material);
  draw(material);
  check(!drawn.length && !card.blocked, "left out without waiting");
  check(material.version > version, "three is told to look again");
  check(gate.pending() === 1 && gate.asked() === 1, "one program on the way, counted once");
  card.done = true;
  check(gate.pending() === 0, "linked");
  draw(material);
  check(drawn.length === 1 && !card.blocked, "drawn once linked");
});

Deno.test("shader gate: a program deleted while it links is forgotten, never asked about again", () => {
  const { card, renderer, draw } = falseRenderer(true);
  const gate = gateShaders(renderer);
  draw(new THREE.MeshPhongMaterial());
  check(gate.pending() === 1, "on the way");
  card.deleted = true;
  check(gate.pending() === 0, "forgotten without a question to the card");
});

Deno.test("shader gate: a screen pass is never left out, and without the extension nothing changes", () => {
  const a = falseRenderer(true);
  gateShaders(a.renderer);
  a.draw(new THREE.ShaderMaterial());
  check(a.drawn.length === 1, "the pass is drawn (it waits, as before)");
  const b = falseRenderer(false);
  check(gateShaders(b.renderer).pending() === 0, "no gate");
  b.draw(new THREE.MeshPhongMaterial());
  check(b.drawn.length === 1, "drawn as before");
});

Deno.test("shader gate: an empty set of instances asks for no program", () => {
  const { card, renderer, draw, drawn } = falseRenderer(true);
  const gate = gateShaders(renderer);
  card.done = true;
  draw(new THREE.MeshPhongMaterial(), { isInstancedMesh: true, count: 0 });
  check(!drawn.length && gate.asked() === 0, "nothing drawn, nothing linked");
  draw(new THREE.MeshPhongMaterial(), { isInstancedMesh: true, count: 2 });
  check(drawn.length === 1, "drawn as soon as there is one");
});
