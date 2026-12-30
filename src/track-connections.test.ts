import { describe, expect, it } from "vitest";
import { backLeftOf, editSession, leftOf, rightOf, topOf } from "./test/helpers";

// Frames: on a top face, right is +X and bottom is +Z. On side faces, top is up.
const origin = [0, 0, 0] as const;
const top = topOf(origin);

describe("the first click on a face next to waiting track", () => {
  it("lays a straight that meets track on the next top face along", () => {
    const session = editSession(origin, [1, 0, 0]).withTrack(topOf([1, 0, 0]), "left-right");
    expect(session.cycleTrack(top).world).toHaveTrack(top, "left-right");
  });

  it("lays a straight that meets track coming over an outside corner", () => {
    const session = editSession(origin).withTrack(rightOf(origin), "bottom-top");
    expect(session.cycleTrack(top).world).toHaveTrack(top, "left-right");
  });

  it("lays a straight that meets track coming down an inside corner", () => {
    const wall = backLeftOf([1, 1, 0]);
    const session = editSession(origin, [1, 1, 0]).withTrack(wall, "bottom-top");
    expect(session.cycleTrack(top).world).toHaveTrack(top, "left-right");
  });

  it("lays a straight down a side face below waiting track", () => {
    const session = editSession(origin).withTrack(top, "bottom-top");
    expect(session.cycleTrack(leftOf(origin)).world).toHaveTrack(leftOf(origin), "bottom-top");
  });

  it("lays a turn that joins track waiting at two neighbouring edges", () => {
    const session = editSession(origin, [1, 0, 0], [0, 0, 1])
      .withTrack(topOf([1, 0, 0]), "left-right")
      .withTrack(topOf([0, 0, 1]), "bottom-top");
    expect(session.cycleTrack(top).world).toHaveTrack(top, "right-bottom");
  });

  it("lays a straight between track waiting at opposite edges", () => {
    const session = editSession(origin, [1, 0, 0], [-1, 0, 0])
      .withTrack(topOf([1, 0, 0]), "left-right")
      .withTrack(topOf([-1, 0, 0]), "left-right");
    expect(session.cycleTrack(top).world).toHaveTrack(top, "left-right");
  });

  it("lays a T junction when track waits at three edges", () => {
    const session = editSession(origin, [1, 0, 0], [-1, 0, 0], [0, 0, 1])
      .withTrack(topOf([1, 0, 0]), "left-right")
      .withTrack(topOf([-1, 0, 0]), "left-right")
      .withTrack(topOf([0, 0, 1]), "bottom-top");
    expect(session.cycleTrack(top).world).toHaveTrack(top, "left-right+bottom");
  });

  it("lays a crossroads when track waits at all four edges", () => {
    const session = editSession(origin, [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1])
      .withTrack(topOf([1, 0, 0]), "left-right")
      .withTrack(topOf([-1, 0, 0]), "left-right")
      .withTrack(topOf([0, 0, 1]), "bottom-top")
      .withTrack(topOf([0, 0, -1]), "bottom-top");
    expect(session.cycleTrack(top).world).toHaveTrack(top, "cross");
  });

  it("meets the stem of a T junction", () => {
    const session = editSession(origin, [1, 0, 0]).withTrack(topOf([1, 0, 0]), "bottom-top+left");
    expect(session.cycleTrack(top).world).toHaveTrack(top, "left-right");
  });

  it("meets a double turn", () => {
    const double = "bottom-left+top-right" as const;
    const session = editSession(origin, [1, 0, 0]).withTrack(topOf([1, 0, 0]), double);
    expect(session.cycleTrack(top).world).toHaveTrack(top, "left-right");
  });

  it("ignores the side of a T junction its stem doesn't reach", () => {
    const tee = "bottom-top+right" as const;
    const session = editSession(origin, [1, 0, 0]).withTrack(topOf([1, 0, 0]), tee);
    expect(session.cycleTrack(top).world).toHaveTrack(top, "bottom-top");
  });

  it("ignores track that runs past the shared edge", () => {
    const session = editSession(origin, [1, 0, 0]).withTrack(topOf([1, 0, 0]), "bottom-top");
    expect(session.cycleTrack(top).world).toHaveTrack(top, "bottom-top");
  });

  it("ignores track behind a cube in the way", () => {
    const session = editSession(origin, [1, 0, 0], [1, 1, 0]).withTrack(
      rightOf(origin),
      "bottom-top",
    );
    expect(session.cycleTrack(top).world).toHaveTrack(top, "bottom-top");
  });
});

describe("later clicks next to waiting track", () => {
  it("carry on through the normal cycle", () => {
    const session = editSession(origin, [1, 0, 0]).withTrack(topOf([1, 0, 0]), "left-right");
    expect(session.cycleTrack(top, 2).world).toHaveTrack(top, "bottom-left");
  });

  it("reach every piece, wrapping round from the last to the first", () => {
    const session = editSession(origin, [1, 0, 0]).withTrack(topOf([1, 0, 0]), "left-right");
    expect(session.cycleTrack(top, 13).world).toHaveTrack(top, "bottom-top");
  });

  it("reach straights and single curves after starting from a T junction", () => {
    const session = editSession(origin, [1, 0, 0], [-1, 0, 0], [0, 0, 1])
      .withTrack(topOf([1, 0, 0]), "left-right")
      .withTrack(topOf([-1, 0, 0]), "left-right")
      .withTrack(topOf([0, 0, 1]), "bottom-top");
    expect(session.cycleTrack(top, 7).world).toHaveTrack(top, "bottom-top");
  });
});

describe("how track carries on across an edge", () => {
  const rightEdge = { face: top, edge: "right" } as const;

  it("runs flat onto the next top face along", () => {
    const session = editSession(origin, [1, 0, 0]).withTrack(topOf([1, 0, 0]), "left-right");
    expect(session.world).toBendAt(rightEdge, "flat");
  });

  it("bends outside, over the cube's own edge, onto its side", () => {
    const session = editSession(origin).withTrack(rightOf(origin), "bottom-top");
    expect(session.world).toBendAt(rightEdge, "outside");
  });

  it("bends inside, up onto a wall", () => {
    const session = editSession(origin, [1, 1, 0]).withTrack(backLeftOf([1, 1, 0]), "bottom-top");
    expect(session.world).toBendAt(rightEdge, "inside");
  });

  it("doesn't join up where the face across has no track to the edge", () => {
    const session = editSession(origin).withTrack(rightOf(origin), "left-right");
    expect(session.world).toBendAt(rightEdge, "none");
  });
});
