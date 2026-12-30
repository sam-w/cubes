import { describe, expect, it } from "vitest";
import { leftOf, railCorner, railPoint, rightOf, topOf } from "./test/helpers";
import { BEND_RUN, TURN_RADIUS, railsOf } from "./track-geometry";

// Frames: on a top face, right is +X and bottom is +Z. On side faces, top is up.
const origin = [0, 0, 0] as const;
const top = topOf(origin);
const turn = "right-bottom" as const;

describe("a turn on a face", () => {
  it("curves round its corner with a radius of a third of a cube", () => {
    const centre = railCorner(top, "right", "bottom", TURN_RADIUS);
    expect(railsOf(top, turn)).toCurveRound(centre, TURN_RADIUS);
  });

  it("runs straight for the last sixth of a cube before each edge", () => {
    const [from, to] = [railPoint(top, "right", TURN_RADIUS), railPoint(top, "right", 0.5)];
    expect(railsOf(top, turn)).toRunStraight(from, to);
  });

  it("keeps the straight run where track carries on across a flat join", () => {
    const [from, to] = [railPoint(top, "right", TURN_RADIUS), railPoint(top, "right", 0.5)];
    expect(railsOf(top, turn, { right: "flat" })).toRunStraight(from, to);
  });

  it("gives up the straight run to a bend where track changes faces", () => {
    const [from, to] = [railPoint(top, "right", TURN_RADIUS), railPoint(top, "right", 0.5)];
    expect(railsOf(top, turn, { right: "outside" })).not.toRunStraight(from, to);
  });
});

describe("a straight", () => {
  it("runs from the centre to the edge across a flat join", () => {
    const [from, to] = [railPoint(top, "right", 0), railPoint(top, "right", 0.5)];
    expect(railsOf(top, "left-right", { right: "flat" })).toRunStraight(from, to);
  });

  it("stops short of an edge it bends over by the straight run", () => {
    const [from, to] = [railPoint(top, "right", 0), railPoint(top, "right", 0.5 - BEND_RUN)];
    expect(railsOf(top, "left-right", { right: "outside" })).toRunStraight(from, to);
  });
});

describe("a bend onto a face lying another way", () => {
  it("dips into the cube's edge round an outside corner", () => {
    expect(railsOf(top, "left-right", { right: "outside" })).toDipInto(origin);
  });

  it("dips into the edge from the side face too", () => {
    expect(railsOf(rightOf(origin), "bottom-top", { top: "outside" })).toDipInto(origin);
  });

  it("lifts off the face up an inside corner", () => {
    expect(railsOf(top, "left-right", { right: "inside" })).toRiseOff(top);
  });

  it("stays out of the wall up an inside corner", () => {
    expect(railsOf(top, "left-right", { right: "inside" })).not.toDipInto([1, 1, 0]);
  });

  it("lifts off a wall coming down an inside corner", () => {
    const wall = leftOf([0, 0, -1]);
    expect(railsOf(wall, "bottom-top", { bottom: "inside" })).toRiseOff(wall);
  });
});
