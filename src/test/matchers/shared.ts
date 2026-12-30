/** The parts of Vitest's matcher context the matchers use. */
export interface MatcherContext {
  equals: (a: unknown, b: unknown) => boolean;
  isNot: boolean;
}

interface Check<T> {
  pass: boolean;
  isNot: boolean;
  actual: T;
  expected: T;
  describe: (value: T) => string;
  /** What's being checked, e.g. "click" or "ray": "expected click to …". */
  subject: string;
}

/** A matcher result whose failure message reads like the test: "expected X to …, but it would …". */
export function result<T>({ pass, isNot, actual, expected, describe, subject }: Check<T>) {
  const not = isNot ? "not " : "";
  const message = () =>
    `expected ${subject} ${not}to ${describe(expected)}, but it would ${describe(actual)}`;
  return { pass, message, actual, expected };
}

export const formatCell = (cell: readonly number[]): string => `[${cell.join(", ")}]`;

/** E.g. "the +y face of [1, 0, 2]". */
export const formatFace = ({ cell, side }: { cell: readonly number[]; side: string }): string =>
  `the ${side} face of ${formatCell(cell)}`;
