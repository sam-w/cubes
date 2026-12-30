import { expect } from "vitest";
import type { FaceCorner } from "../helpers/occlusion";
import { formatCell } from "./shared";

interface OcclusionMatchers<R = unknown> {
  /** Ambient occlusion darkens this face corner by `level` steps (1–3). */
  toBeOccludedBy(level: number): R;
  /** Ambient occlusion leaves this face corner fully lit. */
  toBeUnoccluded(): R;
}

declare module "vitest" {
  interface Matchers<
    R extends void | Promise<void> = void | Promise<void>,
    T = unknown,
  > extends OcclusionMatchers<R> {}
}

const describeOcclusion = (level: number): string =>
  level === 0 ? "be unoccluded" : `be occluded by ${level}`;

function occlusionResult(isNot: boolean, received: FaceCorner, expected: number) {
  const { face, cell, corner, level } = received;
  const subject = `${face} corner ${formatCell(corner)} of ${formatCell(cell)}`;
  return {
    pass: level === expected,
    message: () =>
      `expected ${subject} ${isNot ? "not " : ""}to ${describeOcclusion(expected)}, ` +
      `but it would ${describeOcclusion(level)}`,
  };
}

expect.extend({
  toBeOccludedBy(received: FaceCorner, level: number) {
    return occlusionResult(this.isNot, received, level);
  },
  toBeUnoccluded(received: FaceCorner) {
    return occlusionResult(this.isNot, received, 0);
  },
});
