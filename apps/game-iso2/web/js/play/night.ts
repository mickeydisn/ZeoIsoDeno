/** How dark it is at an hour of the 2D game, 0 full day to 1 deep night. Dawn from 5 h to 7 h, dusk from 18 h to 21 h. */
export function nightAt(hour: number): number {
  const h = ((hour % 24) + 24) % 24;
  if (h < 5 || h >= 21) return 1;
  if (h < 7) return (7 - h) / 2;
  if (h < 18) return 0;
  return (h - 18) / 3;
}
