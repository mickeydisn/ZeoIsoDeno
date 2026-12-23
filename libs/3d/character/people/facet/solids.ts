/**
 * The low-poly solids of the faceted people: rings of few points lofted into large flat planes, each plane one plain
 * colour that shifts a little from its neighbour (the cut-paper look). No texture, no outline.
 */

/** Which joints a point follows, and by how much. */
export type Skin = [string, number][];
export type Point = [number, number, number];

/** A ring of a loft: its middle, its half sizes across the axis, the joints it follows. */
export interface Ring {
  at: Point;
  a: number;
  b: number;
  skin: Skin;
  colour?: number;
}

export interface Mesh {
  position: number[];
  color: number[];
  joint: number[];
  weight: number[];
  kind: number[];
}

export class Sculpt {
  readonly mesh: Mesh = { position: [], color: [], joint: [], weight: [], kind: [] };
  private faces = 0;

  constructor(private joint: (name: string) => number) {}

  /** One triangle, or one flat quad (a, b, c, d in order), of one colour. */
  face(points: Point[], skins: Skin[], colour: number, kind = 0): void {
    // the same small dice every time: a shade lighter or darker, warmer or cooler
    const roll = (n: number) => ((Math.sin((this.faces + 1) * n) * 43758.5453) % 1 + 1) % 1;
    const value = 0.84 + 0.3 * roll(12.9898), warm = 0.035 * (roll(78.233) - 0.5);
    this.faces++;
    const rgb = [((colour >> 16) & 255) / 255 * (value + warm), ((colour >> 8) & 255) / 255 * value, (colour & 255) / 255 * (value - warm)];
    for (const i of points.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]) {
      this.mesh.position.push(...points[i]);
      this.mesh.color.push(...rgb);
      const four = [...skins[i], ["", 0], ["", 0], ["", 0], ["", 0]].slice(0, 4) as Skin;
      this.mesh.joint.push(...four.map(([n]) => n ? this.joint(n) : 0));
      this.mesh.weight.push(...four.map(([, w]) => w));
      this.mesh.kind.push(kind);
    }
  }

  /**
   * Rings joined into planes. `axis`: the way the loft runs (a and b are the half sizes across it: x and z along y,
   * y and z along x, x and y along z). `from`..`to`: the arc in turns (0 = front), for shells open on a side.
   */
  loft(rings: Ring[], sides: number, colour: number, o: { axis?: "x" | "y" | "z"; from?: number; to?: number; cap?: boolean; kind?: number; rough?: number; skin?: (p: Point, ring: number) => Skin } = {}): void {
    const { axis = "y", from = 0, to = 1, cap = true, kind = 0, rough = 0, skin } = o;
    const full = to - from >= 1, n = full ? sides : sides + 1;
    const points = rings.map((r, j) => Array.from({ length: n }, (_, i): Point => {
      // half a side of phase: a flat plane faces the front, not an edge
      const t = (from + (to - from) * (full ? (i + 0.5) / sides : i / sides)) * Math.PI * 2, k = 1 + rough * Math.sin(i * 5.3 + j * 2.9), s = Math.sin(t) * r.a * k, c = Math.cos(t) * r.b * k;
      const [x, y, z] = r.at;
      return axis === "y" ? [x + s, y, z + c] : axis === "x" ? [x, y + c, z + s] : [x + s, y + c, z];
    }));
    for (let j = 0; j + 1 < rings.length; j++) {
      for (let i = 0; i < sides; i++) {
        const k = (i + 1) % n;
        const of = (row: number, at: number) => skin?.(points[row][at], row) ?? rings[row].skin;
        this.face([points[j][i], points[j][k], points[j + 1][k], points[j + 1][i]], [of(j, i), of(j, k), of(j + 1, k), of(j + 1, i)], rings[j].colour ?? colour, kind);
      }
    }
    if (!cap || !full) return;
    for (const j of [0, rings.length - 1]) {
      const r = rings[j];
      for (let i = 0; i < sides; i++) this.face([r.at, points[j][i], points[j][(i + 1) % n]], [r.skin, r.skin, r.skin], r.colour ?? colour, kind);
    }
  }

  /** A box of half sizes (w, h, d), leaning by `lean` radians in the plane seen from the front. */
  box(at: Point, w: number, h: number, d: number, skin: Skin, colour: number, lean = 0, kind = 0): void {
    const p = (x: number, y: number, z: number): Point => [at[0] + x * w * Math.cos(lean) - y * h * Math.sin(lean), at[1] + x * w * Math.sin(lean) + y * h * Math.cos(lean), at[2] + z * d];
    for (const [a, b, c, e] of [[[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]], [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]],
      [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]], [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]]]) {
      this.face([p(a[0], a[1], a[2]), p(b[0], b[1], b[2]), p(c[0], c[1], c[2]), p(e[0], e[1], e[2])], [skin, skin, skin, skin], colour, kind);
    }
  }

  /** A flat strap along points, `half` wide across `side`. */
  strap(line: Point[], skins: Skin[], half: number, colour: number, side: Point = [1, 0, 0]): void {
    const move = (p: Point, k: number): Point => [p[0] + side[0] * half * k, p[1] + side[1] * half * k, p[2] + side[2] * half * k];
    for (let i = 0; i + 1 < line.length; i++) this.face([move(line[i], -1), move(line[i], 1), move(line[i + 1], 1), move(line[i + 1], -1)], [skins[i], skins[i], skins[i + 1], skins[i + 1]], colour);
  }
}
