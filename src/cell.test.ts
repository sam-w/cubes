import { describe, expect, it } from "vitest";
import { cellKey, parseCellKey } from "./cell";

describe("cell keys", () => {
  it("round-trip, including negative coordinates", () => {
    expect(parseCellKey(cellKey([-3, 0, 12]))).toEqual([-3, 0, 12]);
  });
});
