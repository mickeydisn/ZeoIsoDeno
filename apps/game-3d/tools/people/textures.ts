/**
 * The textures of the pack made ours with ffmpeg: reduced, desaturated to earth tones, darkened, the occlusion of the
 * pack multiplied in, edges sharpened (wear) and a grain of dirt and weave. Normal maps are only reduced.
 */
export interface Texture {
  source: string;
  size: number;
  /** ffmpeg colour filters, after the reduction. */
  look: string;
  /** Occlusion / roughness / metal map: its red channel is multiplied into the colour. */
  orm?: string;
}

export async function writeTexture(t: Texture, out: string): Promise<void> {
  const scale = `scale=${t.size}:${t.size}:flags=area,format=gbrp`;
  const graph = t.orm
    ? `[0:v]${scale}[c];[1:v]${scale},extractplanes=r,lutyuv=y='96+val*0.625',format=gbrp[o];[c][o]blend=all_mode=multiply,${t.look},format=rgb24`
    : `[0:v]${scale},${t.look},format=rgb24`;
  const inputs = [t.source, ...t.orm ? [t.orm] : []].flatMap((f) => ["-i", f]);
  const done = await new Deno.Command("ffmpeg", {
    args: ["-y", "-loglevel", "error", ...inputs, "-filter_complex", graph, "-frames:v", "1", "-quality", "85", out],
  }).output();
  if (!done.success) throw new Error(`ffmpeg ${out}: ${new TextDecoder().decode(done.stderr)}`);
}
