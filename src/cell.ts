/** Integer grid coordinates of one cube: [x, y, z], with y pointing up. */
export type Cell = readonly [x: number, y: number, z: number];

export type CellKey = `${number},${number},${number}`;

export const cellKey = ([x, y, z]: Cell): CellKey => `${x},${y},${z}`;

export function parseCellKey(key: CellKey): Cell {
  const [x = 0, y = 0, z = 0] = key.split(",").map(Number);
  return [x, y, z];
}

export const cellAbove = ([x, y, z]: Cell): Cell => [x, y + 1, z];
