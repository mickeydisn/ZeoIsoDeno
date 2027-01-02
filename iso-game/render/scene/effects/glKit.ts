/** The few things WebGL2 needs, made short: a context, a program with its uniforms by name, pictures to read and to draw into. */
import { piecesOf, type Tops, TOPS_PIECE } from "../light/tops.ts";

/** The processor drawing in place of a card: far too slow for this. */
export const isSoftware = (card: string): boolean => /swiftshader|llvmpipe|softpipe|basic render|software/i.test(card);

/** A context of the card on `canvas`. Throws when there is none, or when the processor draws in its place. */
export function context(canvas: OffscreenCanvas): WebGL2RenderingContext {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, failIfMajorPerformanceCaveat: true });
  if (!gl) throw new Error("no WebGL2");
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const card = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
  if (isSoftware(card)) throw new Error(`drawn without a card: ${card}`);
  return gl;
}

/** One triangle larger than the screen. `uv`: (0,0) is the top left corner; `flip` 1 when drawing on the canvas itself. */
const VERTEX = `#version 300 es
uniform float flip;
out vec2 uv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  uv = vec2(p.x, mix(p.y, 1. - p.y, flip));
  gl_Position = vec4(p * 2. - 1., 0., 1.);
}`;

export type Uniform = number | readonly number[];

export class Program {
  private program: WebGLProgram;
  private places = new Map<string, WebGLUniformLocation | null>();

  constructor(private gl: WebGL2RenderingContext, fragment: string) {
    const p = this.program = gl.createProgram()!;
    for (const [type, text] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, `#version 300 es\nprecision highp float;\n${fragment}`]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, text);
      gl.compileShader(s);
      gl.attachShader(p, s);
      gl.deleteShader(s);
    }
    gl.linkProgram(p);
  }
  /** Asked once, after all were started: it waits for the compiler. */
  check(): void {
    const { gl, program } = this;
    if (gl.getProgramParameter(program, gl.LINK_STATUS) || gl.isContextLost()) return;
    const logs = (gl.getAttachedShaders(program) ?? []).map((s) => gl.getShaderInfoLog(s));
    throw new Error(`effects: ${gl.getProgramInfoLog(program)} ${logs.join(" ")}`);
  }

  /** Draws on `to` (null: the canvas), with these textures and values. */
  draw(to: Target | null, size: { w: number; h: number }, textures: Record<string, WebGLTexture>, values: Record<string, Uniform>): void {
    const { gl } = this;
    gl.useProgram(this.program);
    gl.bindFramebuffer(gl.FRAMEBUFFER, to?.frame ?? null);
    gl.viewport(0, 0, size.w, size.h);
    let unit = 0;
    for (const [name, texture] of Object.entries(textures)) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.uniform1i(this.at(name), unit++);
    }
    gl.uniform1f(this.at("flip"), to ? 0 : 1);
    for (const [name, v] of Object.entries(values)) {
      const at = this.at(name);
      if (typeof v === "number") gl.uniform1f(at, v);
      else if (v.length === 2) gl.uniform2f(at, v[0], v[1]);
      else if (v.length === 3) gl.uniform3f(at, v[0], v[1], v[2]);
      else if (v.length === 4) gl.uniform4f(at, v[0], v[1], v[2], v[3]);
      else gl.uniform4fv(at, v);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  private at(name: string): WebGLUniformLocation | null {
    let at = this.places.get(name);
    if (at === undefined) this.places.set(name, at = this.gl.getUniformLocation(this.program, name));
    return at;
  }
}

export function texture(gl: WebGL2RenderingContext, filter: number, wrap: number): WebGLTexture {
  const t = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  return t;
}

/** A picture kept on the card, drawn into by a program and read by the next one. */
export class Target {
  readonly texture: WebGLTexture;
  readonly frame: WebGLFramebuffer;
  w = 0;
  h = 0;

  /** `fine`: ten bits a colour, for what is added to another picture. */
  constructor(private gl: WebGL2RenderingContext, filter: number, private fine = false) {
    this.texture = texture(gl, filter, gl.CLAMP_TO_EDGE);
    this.frame = gl.createFramebuffer()!;
  }
  /** True when its size changed: what it held is gone. */
  size(w: number, h: number): boolean {
    const { gl } = this;
    if (w === this.w && h === this.h) return false;
    this.w = w, this.h = h;
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    if (this.fine) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB10_A2, w, h, 0, gl.RGBA, gl.UNSIGNED_INT_2_10_10_10_REV, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.texture, 0);
    return true;
  }
}

/** A canvas into a texture. */
export function upload(gl: WebGL2RenderingContext, to: WebGLTexture, from: OffscreenCanvas): void {
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, to);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, from);
}

/** One clear px: read outside of its only px, a picture gives 0. */
export function uploadNothing(gl: WebGL2RenderingContext, to: WebGLTexture): void {
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, to);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
}

/** The runs of pieces to send, in parts of the map: x, y, w, h. */
export function* freshRuns({ n, fresh }: Pick<Tops, "n" | "fresh">): Generator<[x: number, y: number, w: number, h: number]> {
  const all = piecesOf(n), P = TOPS_PIECE;
  for (let j = 0; j < all; j++) {
    for (let i = 0; i < all; i++) {
      const from = i;
      while (i < all && fresh[j * all + i]) i++;
      if (i > from) yield [from * P, j * P, Math.min(n, i * P) - from * P, Math.min(n, (j + 1) * P) - j * P];
    }
  }
}

/** The heights and the feet of what stands, seen from above, on the card. */
export class TopsTexture {
  readonly heights: WebGLTexture;
  readonly feet: WebGLTexture;
  private n = 0;
  private turn = -1;

  constructor(private gl: WebGL2RenderingContext) {
    this.heights = texture(gl, gl.LINEAR, gl.CLAMP_TO_EDGE);
    this.feet = texture(gl, gl.LINEAR, gl.CLAMP_TO_EDGE);
  }

  /** Only the pieces that changed since the last picture: the whole map at each one made the card wait 10 ms. */
  send(tops: Tops): void {
    const { gl } = this, { n, turn } = tops;
    if (turn === this.turn) return;
    const runs = n === this.n && turn === this.turn + 1 ? [...freshRuns(tops)] : null;
    this.n = n, this.turn = turn;
    gl.activeTexture(gl.TEXTURE0);
    if (runs) gl.pixelStorei(gl.UNPACK_ROW_LENGTH, n);
    this.give(this.heights, gl.RG16F, gl.RG, 2, tops.heights, n, runs);
    this.give(this.feet, gl.R16F, gl.RED, 1, tops.feet, n, runs);
    if (runs) gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0);
  }

  private give(to: WebGLTexture, inner: number, format: number, each: number, from: Float32Array<ArrayBuffer>, n: number, runs: [number, number, number, number][] | null): void {
    const { gl } = this;
    gl.bindTexture(gl.TEXTURE_2D, to);
    if (!runs) return gl.texImage2D(gl.TEXTURE_2D, 0, inner, n, n, 0, format, gl.FLOAT, from);
    for (const [x, y, w, h] of runs) gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, w, h, format, gl.FLOAT, from, (y * n + x) * each);
  }
}
