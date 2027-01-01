import type { Vec3 } from "../../picking";
import { type Edge, type Face, SIDES, edgeDirection, normalOf } from "../../surface";
import { LIFT } from "../../themes/rails/rails";
import { slotBit } from "../../themes/rails/slots";

/** The point on `face`'s rails `distance` from its centre towards `edge`, lifted as rails are. */
export function railPoint(face: Face, edge: Edge, distance: number): Vec3 {
  const normal = normalOf(face.side);
  const out = edgeDirection(face.side, edge);
  return face.cell.map((c, i) => c + 0.5 + normal[i]! * (0.5 + LIFT) + out[i]! * distance) as [
    number,
    number,
    number,
  ];
}

/** The corner of `face` between two edges, lifted as rails are: where a turn's curve centres. */
export const railCorner = (face: Face, a: Edge, b: Edge, inset: number): Vec3 =>
  railPoint(face, a, inset).map((v, i) => v + edgeDirection(face.side, b)[i]! * inset) as [
    number,
    number,
    number,
  ];

// Slots

const perpendicular = (a: readonly number[], b: readonly number[]) =>
  a.every((v, i) => v * (b[i] ?? 0) === 0);

/** `slotBit` for every pair of neighbouring faces of a cube: each of its 12 edges, twice. */
export const slotBitsOfEveryEdge = (): number[] =>
  SIDES.flatMap((a) =>
    SIDES.filter((b) => a !== b && perpendicular(normalOf(a), normalOf(b))).map((b) =>
      slotBit(normalOf(a), normalOf(b)),
    ),
  );
