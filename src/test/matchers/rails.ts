import { expect } from "vitest";
import type { Cell } from "../../cell";
import type { Vec3 } from "../../picking";
import { type Face, type Side, normalOf } from "../../surface";
import { type Bar, LIFT } from "../../themes/rails/rails";
import { slotsOf } from "../../themes/rails/slots";
import type { World } from "../../world";
import { formatCell, formatFace } from "./shared";

interface RailMatchers<R = unknown> {
  /** One straight bar runs from `from` to `to`. */
  toRunStraight(from: Vec3, to: Vec3): R;
  /** The rails curve round `centre` at `radius`. */
  toCurveRound(centre: Vec3, radius: number): R;
  /** Some of the rails sink below the surface of the cube in `cell`. */
  toDipInto(cell: Cell): R;
  /** Some of the rails rise off `face`, well past the lift rails sit at. */
  toRiseOff(face: Face): R;
  /** The world has a slot cut in `cell`'s edge between faces `sides`. */
  toHaveSlotAt(cell: Cell, sides: [Side, Side]): R;
}

declare module "vitest" {
  interface Matchers<
    R extends void | Promise<void> = void | Promise<void>,
    T = unknown,
  > extends RailMatchers<R> {}
}

const TOLERANCE = 1e-6;
const near = (a: Vec3, b: Vec3, tolerance = TOLERANCE) =>
  Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < tolerance;
const midpoint = ({ from, to }: Bar): Vec3 => [
  (from[0] + to[0]) / 2,
  (from[1] + to[1]) / 2,
  (from[2] + to[2]) / 2,
];
const ends = (rails: Bar[]) => rails.flatMap(({ from, to }) => [from, to]);
const fmt = (p: Vec3) => formatCell(p.map((v) => Number(v.toFixed(3))));

function verdict(pass: boolean, isNot: boolean, claim: string, otherwise: string) {
  const not = isNot ? "not " : "";
  return {
    pass,
    message: () => `expected rails ${not}to ${claim}, but ${pass ? "they do" : otherwise}`,
  };
}

/** Curve bars' midpoints sit just inside the circle: chords of a 90° turn in 8 bars. */
const CHORD_SAG = 0.01;

expect.extend({
  toRunStraight(rails: Bar[], from: Vec3, to: Vec3) {
    const pass = rails.some((bar) => near(bar.from, from) && near(bar.to, to));
    return verdict(pass, this.isNot, `run straight from ${fmt(from)} to ${fmt(to)}`, "no bar does");
  },
  toCurveRound(rails: Bar[], centre: Vec3, radius: number) {
    const onCircle = rails.filter((bar) => {
      const d = Math.hypot(...midpoint(bar).map((v, i) => v - centre[i]!));
      return Math.abs(d - radius) < radius * CHORD_SAG;
    });
    const pass = onCircle.length >= 4;
    const claim = `curve round ${fmt(centre)} at radius ${radius.toFixed(3)}`;
    return verdict(pass, this.isNot, claim, `only ${onCircle.length} bars lie on that circle`);
  },
  toDipInto(rails: Bar[], cell: Cell) {
    const inside = (p: Vec3) => p.every((v, i) => v > cell[i]! + 0.01 && v < cell[i]! + 0.99);
    const pass = ends(rails).some(inside);
    return verdict(pass, this.isNot, `dip into the cube at ${formatCell(cell)}`, "none does");
  },
  toRiseOff(rails: Bar[], face: Face) {
    const normal = normalOf(face.side);
    const surface = face.cell.reduce(
      (sum, c, i) => sum + (c + 0.5 + normal[i]! / 2) * normal[i]!,
      0,
    );
    const heightOf = (p: Vec3) => p.reduce((sum, v, i) => sum + v * normal[i]!, 0) - surface;
    const highest = Math.max(...ends(rails).map(heightOf));
    const pass = highest > 3 * LIFT;
    const claim = `rise off ${formatFace(face)}`;
    return verdict(pass, this.isNot, claim, `they reach only ${highest.toFixed(3)} off it`);
  },
  toHaveSlotAt(received: World, cell: Cell, [a, b]: [Side, Side]) {
    const slots = slotsOf(received, cell);
    const pass = slots.some((s) => s.includes(a) && s.includes(b));
    const not = this.isNot ? "not " : "";
    const found = slots.map((s) => s.join("/")).join(", ") || "none";
    return {
      pass,
      message: () =>
        `expected world ${not}to have a slot in the ${a}/${b} edge of ${formatCell(cell)}, but its slots are: ${found}`,
    };
  },
});
