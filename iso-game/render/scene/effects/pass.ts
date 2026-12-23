/** The drawing of the effects on the graphics card: from the scene drawn in 2D to the finished picture. */
import { Program, texture } from "./glKit.ts";
import { FINAL } from "./shaders.ts";

/** What one picture is made from. */
export interface PassInput {
  scene: OffscreenCanvas;
}

export class EffectsPass {
  readonly canvas = new OffscreenCanvas(1, 1);
  private gl: WebGL2RenderingContext;
  private final: Program;
  private scene: WebGLTexture;

  /** Throws when the card cannot do it. `lost`: the card took the drawing back. */
  constructor(lost: () => void) {
    const gl = this.canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, failIfMajorPerformanceCaveat: true });
    if (!gl) throw new Error("no WebGL2");
    this.gl = gl;
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const card = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
    if (isSoftware(card)) throw new Error(`drawn without a card: ${card}`);
    this.canvas.addEventListener("webglcontextlost", (e) => (e.preventDefault(), lost()));
    this.final = new Program(gl, FINAL);
    this.final.check();
    this.scene = texture(gl, gl.NEAREST, gl.CLAMP_TO_EDGE);
    gl.bindVertexArray(gl.createVertexArray());
  }

  get lost(): boolean {
    return this.gl.isContextLost();
  }

  draw({ scene }: PassInput): void {
    const { gl, canvas } = this, { width: w, height: h } = scene;
    if (canvas.width !== w || canvas.height !== h) canvas.width = w, canvas.height = h;
    this.upload(this.scene, scene);
    this.final.draw(null, { w, h }, { scene: this.scene }, {});
    gl.flush();
  }

  /** Gives the card its memory back at once: a browser keeps few contexts. */
  free(): void {
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
    this.canvas.width = this.canvas.height = 1;
  }

  private upload(to: WebGLTexture, from: OffscreenCanvas): void {
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, to);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, from);
  }
}

/** The processor drawing in place of a card: far too slow for this. */
export const isSoftware = (card: string): boolean => /swiftshader|llvmpipe|softpipe|basic render|software/i.test(card);
