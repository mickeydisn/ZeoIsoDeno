/** A number from 0 to 1 drawn from two numbers, the same every time. */
export const chance = (a: number, b: number) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
