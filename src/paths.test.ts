import { describe, expect, it } from "vitest";
import { backLeftOf, editSession, leftOf, rightOf, topOf } from "./test/helpers";

// Frames: on a top face, right is +X and bottom is +Z. On side faces, top is up.
const origin = [0, 0, 0] as const;
const top = topOf(origin);

describe("the first click on a face where paths end", () => {
  it("joins a path ending on the next top face along", () => {
    const session = editSession(origin, [1, 0, 0]).withLinks(topOf([1, 0, 0]), "left-right");
    expect(session.cycleLinks(top).world).toLink(top, "left-right");
  });

  it("joins a path coming over an outside corner", () => {
    const session = editSession(origin).withLinks(rightOf(origin), "bottom-top");
    expect(session.cycleLinks(top).world).toLink(top, "left-right");
  });

  it("joins a path coming down an inside corner", () => {
    const wall = backLeftOf([1, 1, 0]);
    const session = editSession(origin, [1, 1, 0]).withLinks(wall, "bottom-top");
    expect(session.cycleLinks(top).world).toLink(top, "left-right");
  });

  it("carries a path on down a side face below it", () => {
    const session = editSession(origin).withLinks(top, "bottom-top");
    expect(session.cycleLinks(leftOf(origin)).world).toLink(leftOf(origin), "bottom-top");
  });

  it("turns to join paths ending at two neighbouring edges", () => {
    const session = editSession(origin, [1, 0, 0], [0, 0, 1])
      .withLinks(topOf([1, 0, 0]), "left-right")
      .withLinks(topOf([0, 0, 1]), "bottom-top");
    expect(session.cycleLinks(top).world).toLink(top, "right-bottom");
  });

  it("runs straight between paths ending at opposite edges", () => {
    const session = editSession(origin, [1, 0, 0], [-1, 0, 0])
      .withLinks(topOf([1, 0, 0]), "left-right")
      .withLinks(topOf([-1, 0, 0]), "left-right");
    expect(session.cycleLinks(top).world).toLink(top, "left-right");
  });

  it("makes a T junction for paths ending at three edges", () => {
    const session = editSession(origin, [1, 0, 0], [-1, 0, 0], [0, 0, 1])
      .withLinks(topOf([1, 0, 0]), "left-right")
      .withLinks(topOf([-1, 0, 0]), "left-right")
      .withLinks(topOf([0, 0, 1]), "bottom-top");
    expect(session.cycleLinks(top).world).toLink(top, "left-right+bottom");
  });

  it("crosses paths ending at all four edges", () => {
    const session = editSession(origin, [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1])
      .withLinks(topOf([1, 0, 0]), "left-right")
      .withLinks(topOf([-1, 0, 0]), "left-right")
      .withLinks(topOf([0, 0, 1]), "bottom-top")
      .withLinks(topOf([0, 0, -1]), "bottom-top");
    expect(session.cycleLinks(top).world).toLink(top, "bottom-top+left-right");
  });

  it("joins the spur of a T junction", () => {
    const session = editSession(origin, [1, 0, 0]).withLinks(topOf([1, 0, 0]), "bottom-top+left");
    expect(session.cycleLinks(top).world).toLink(top, "left-right");
  });

  it("joins a double turn", () => {
    const double = "bottom-left+top-right" as const;
    const session = editSession(origin, [1, 0, 0]).withLinks(topOf([1, 0, 0]), double);
    expect(session.cycleLinks(top).world).toLink(top, "left-right");
  });

  it("ignores the side of a T junction its spur doesn't reach", () => {
    const tee = "bottom-top+right" as const;
    const session = editSession(origin, [1, 0, 0]).withLinks(topOf([1, 0, 0]), tee);
    expect(session.cycleLinks(top).world).toLink(top, "bottom-top");
  });

  it("ignores a path that runs past the shared edge", () => {
    const session = editSession(origin, [1, 0, 0]).withLinks(topOf([1, 0, 0]), "bottom-top");
    expect(session.cycleLinks(top).world).toLink(top, "bottom-top");
  });

  it("ignores links behind a cube in the way", () => {
    const session = editSession(origin, [1, 0, 0], [1, 1, 0]).withLinks(
      rightOf(origin),
      "bottom-top",
    );
    expect(session.cycleLinks(top).world).toLink(top, "bottom-top");
  });
});

describe("later clicks where paths end", () => {
  it("carry on through the normal cycle", () => {
    const session = editSession(origin, [1, 0, 0]).withLinks(topOf([1, 0, 0]), "left-right");
    expect(session.cycleLinks(top, 2).world).toLink(top, "bottom-left");
  });

  it("reach every set of links, wrapping round from the last to the first", () => {
    const session = editSession(origin, [1, 0, 0]).withLinks(topOf([1, 0, 0]), "left-right");
    expect(session.cycleLinks(top, 13).world).toLink(top, "bottom-top");
  });

  it("reach straights and single turns after starting from a T junction", () => {
    const session = editSession(origin, [1, 0, 0], [-1, 0, 0], [0, 0, 1])
      .withLinks(topOf([1, 0, 0]), "left-right")
      .withLinks(topOf([-1, 0, 0]), "left-right")
      .withLinks(topOf([0, 0, 1]), "bottom-top");
    expect(session.cycleLinks(top, 7).world).toLink(top, "bottom-top");
  });
});

describe("a path across an edge", () => {
  const rightEdge = { face: top, edge: "right" } as const;

  it("joins flat onto the next top face along", () => {
    const { world } = editSession(origin, [1, 0, 0])
      .withLinks(top, "left-right")
      .withLinks(topOf([1, 0, 0]), "left-right");
    expect(world).toJoinAcross(rightEdge, "flat");
  });

  it("joins over the cube's own edge, folding outside", () => {
    const { world } = editSession(origin)
      .withLinks(top, "left-right")
      .withLinks(rightOf(origin), "bottom-top");
    expect(world).toJoinAcross(rightEdge, "outside");
  });

  it("joins up a wall, folding inside", () => {
    const { world } = editSession(origin, [1, 1, 0])
      .withLinks(top, "left-right")
      .withLinks(backLeftOf([1, 1, 0]), "bottom-top");
    expect(world).toJoinAcross(rightEdge, "inside");
  });

  it("stops where the links on the face across don't reach the edge", () => {
    const { world } = editSession(origin)
      .withLinks(top, "left-right")
      .withLinks(rightOf(origin), "left-right");
    expect(world).not.toJoinAcross(rightEdge);
  });

  it("stops where this face's links don't reach the edge", () => {
    const { world } = editSession(origin)
      .withLinks(top, "bottom-top")
      .withLinks(rightOf(origin), "bottom-top");
    expect(world).not.toJoinAcross(rightEdge);
  });

  it("stops where nothing is linked across", () => {
    const { world } = editSession(origin).withLinks(top, "left-right");
    expect(world).not.toJoinAcross(rightEdge);
  });
});
