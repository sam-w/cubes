import { describe, expect, it } from "vitest";
import { backLeftOf, editSession, rightOf, slotBitsOfEveryEdge, topOf } from "../../test/helpers";

const origin = [0, 0, 0] as const;
const top = topOf(origin);

describe("slots cut in cube edges", () => {
  it("are cut where rails bend over an outside fold", () => {
    const session = editSession(origin)
      .withLinks(top, "left-right")
      .withLinks(rightOf(origin), "bottom-top");
    expect(session.world).toHaveSlotAt(origin, ["+y", "+x"]);
  });

  it("aren't cut where the path stops at the edge", () => {
    const session = editSession(origin).withLinks(top, "left-right");
    expect(session.world).not.toHaveSlotAt(origin, ["+y", "+x"]);
  });

  it("aren't cut where links on the next face don't reach the edge", () => {
    const session = editSession(origin)
      .withLinks(top, "left-right")
      .withLinks(rightOf(origin), "left-right");
    expect(session.world).not.toHaveSlotAt(origin, ["+y", "+x"]);
  });

  it("aren't cut where rails bend up an inside fold", () => {
    const wall = backLeftOf([1, 1, 0]);
    const session = editSession(origin, [1, 1, 0])
      .withLinks(top, "left-right")
      .withLinks(wall, "bottom-top");
    expect(session.world).not.toHaveSlotAt([1, 1, 0], ["-x", "-y"]);
  });

  it("each have their own bit in the cube's mask", () => {
    expect(new Set(slotBitsOfEveryEdge())).toEqual(new Set([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]));
  });
});
