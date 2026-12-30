import { describe, expect, it } from "vitest";
import { edgeOf, editSession, leftOf, rightOf, topOf } from "./test/helpers";

const top = topOf([0, 0, 0]);
const clicks = (times: number) => editSession([0, 0, 0]).cycleTrack(top, times).world;

describe("clicking a face with the track tool", () => {
  it("first lays straight track from bottom to top", () => {
    expect(clicks(1)).toHaveTrack(top, "bottom-top");
  });

  it("then turns the straight track across, left to right", () => {
    expect(clicks(2)).toHaveTrack(top, "left-right");
  });

  it("then curves from bottom to left", () => {
    expect(clicks(3)).toHaveTrack(top, "bottom-left");
  });

  it("then curves from left to top", () => {
    expect(clicks(4)).toHaveTrack(top, "left-top");
  });

  it("then curves from top to right", () => {
    expect(clicks(5)).toHaveTrack(top, "top-right");
  });

  it("then curves from right to bottom", () => {
    expect(clicks(6)).toHaveTrack(top, "right-bottom");
  });

  it("then makes a crossroads, last", () => {
    expect(clicks(7)).toHaveTrack(top, "cross");
  });

  it("then makes a T junction with its stem to the bottom", () => {
    expect(clicks(8)).toHaveTrack(top, "left-right+bottom");
  });

  it("then turns the T junction's stem to the left", () => {
    expect(clicks(9)).toHaveTrack(top, "bottom-top+left");
  });

  it("then turns the T junction's stem to the top", () => {
    expect(clicks(10)).toHaveTrack(top, "left-right+top");
  });

  it("then turns the T junction's stem to the right", () => {
    expect(clicks(11)).toHaveTrack(top, "bottom-top+right");
  });

  it("then curves round the bottom-left and top-right corners together", () => {
    expect(clicks(12)).toHaveTrack(top, "bottom-left+top-right");
  });

  it("then curves round the left-top and right-bottom corners together", () => {
    expect(clicks(13)).toHaveTrack(top, "left-top+right-bottom");
  });

  it("then clears the face", () => {
    expect(clicks(14)).toHaveNoTrack(top);
  });

  it("then starts the cycle again", () => {
    expect(clicks(15)).toHaveTrack(top, "bottom-top");
  });
});

describe("face frames", () => {
  it("puts the top of a side face upwards", () => {
    expect(edgeOf(rightOf([0, 0, 0]), "top")).toPointAlong([0, 1, 0]);
  });

  it("puts the right of the left-facing (+Z) face towards +X", () => {
    expect(edgeOf(leftOf([0, 0, 0]), "right")).toPointAlong([1, 0, 0]);
  });

  it("puts the right of the right-facing (+X) face towards -Z", () => {
    expect(edgeOf(rightOf([0, 0, 0]), "right")).toPointAlong([0, 0, -1]);
  });

  it("puts the top of a cube's top face towards -Z", () => {
    expect(edgeOf(top, "top")).toPointAlong([0, 0, -1]);
  });

  it("puts the right of a cube's top face towards +X", () => {
    expect(edgeOf(top, "right")).toPointAlong([1, 0, 0]);
  });
});
