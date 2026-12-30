type TypeDirection = "N" | "NE" | "E" | "SE" | "S" | "SW" | "W" | "NW";

export class directionVector {
  x: number;
  y: number;

  constructor(x: number, y: number) {
    this.x = x;
    this.y = y;
  }

  toDirection = (): TypeDirection | null => {
    const x = this.x;
    const y = this.y;
    return x == 0 && y == 0
      ? null
      : x > 0 && y > 0
      ? "N"
      : x > 0 && y == 0
      ? "NE"
      : x > 0 && y < 0
      ? "E"
      : x == 0 && y < 0
      ? "SE"
      : x < 0 && y < 0
      ? "S"
      : x < 0 && y == 0
      ? "SW"
      : x < 0 && y > 0
      ? "W"
      : x == 0 && y > 0
      ? "NW"
      : null;
  };

  toVecDistance = (speed: number) => {
    const x = this.x;
    const y = this.y;

    // IF MOUVE ON 2 DIRECTION on ISO => RSquare(2) * X == .70 * X
    return {
      x: y != 0 ? x * speed * .70 : x * speed,
      y: x != 0 ? y * speed * .70 : y * speed,
    };
  };
}
