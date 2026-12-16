// State the ToolService keeps for every tool: the last clicked tiles and
// the brush size. A feature keeps its own state in
// `features/<id>/<id>.state.ts` (reached with `ctx.tools.state(id)`).

export class ToolStateSelectTile {
  current = { x: 0, y: 0 };
  last = { x: 0, y: 0 };

  click(x: number, y: number) {
    this.last = this.current;
    this.current = { x: x, y: y };
  }
}

export class ToolStateBrush {
  private brushSize: number = 1;

  setBrushSize(size: number): void {
    this.brushSize = size;
  }

  resetBrushSize(): void {
    this.brushSize = 1;
  }

  getBrushSize(): number {
    return this.brushSize;
  }
}
