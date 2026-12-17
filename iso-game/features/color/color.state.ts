/** The colour used by paint_color and random_shade, set by `setColor`. */
export class ColorState {
  private activeColor: [number, number, number] = [128, 128, 128]; // Default gray

  setActiveColor(r: number, g: number, b: number): void {
    this.activeColor = [r, g, b];
  }

  getActiveColor(): [number, number, number] {
    return this.activeColor;
  }
}
