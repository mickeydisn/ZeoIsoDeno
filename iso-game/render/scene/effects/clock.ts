/** The time the card takes, when it says it (EXT_disjoint_timer_query_webgl2): one picture measured at a time. */
export class Clock {
  cost: number | null = null;
  private ext: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null;
  private asked: WebGLQuery | null = null;
  private running = false;

  constructor(private gl: WebGL2RenderingContext) {
    this.ext = gl.getExtension("EXT_disjoint_timer_query_webgl2");
  }
  start(): void {
    const { gl, ext, asked } = this;
    if (!ext) return;
    if (asked) {
      if (!gl.getQueryParameter(asked, gl.QUERY_RESULT_AVAILABLE)) return;
      if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) this.cost = gl.getQueryParameter(asked, gl.QUERY_RESULT) / 1e6;
      gl.deleteQuery(asked);
    }
    this.asked = gl.createQuery();
    gl.beginQuery(ext.TIME_ELAPSED_EXT, this.asked!);
    this.running = true;
  }
  stop(): void {
    if (this.running) this.gl.endQuery(this.ext!.TIME_ELAPSED_EXT);
    this.running = false;
  }
}
