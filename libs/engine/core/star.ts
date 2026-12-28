/** The points of a star: `arms` directions evenly spread round a place, the first one at `alpha`. Pure. */
export function starPoints(x: number, y: number, alpha: number, radius: number, arms: number): { x: number; y: number; alpha: number }[] {
  return Array.from({ length: arms }, (_, i) => {
    const a = (2 * Math.PI / arms) * i + alpha;
    return { x: Math.round(x + radius * Math.cos(a)), y: Math.round(y + radius * Math.sin(a)), alpha: a };
  });
}
