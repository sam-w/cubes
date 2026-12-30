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

  it("then makes a crossroads", () => {
    expect(clicks(3)).toHaveTrack(top, "cross");
  });

  it("then turns from bottom to left", () => {
    expect(clicks(4)).toHaveTrack(top, "bottom-left");
  });

  it("then turns from left to top", () => {
    expect(clicks(5)).toHaveTrack(top, "left-top");
  });

  it("then turns from top to right", () => {
    expect(clicks(6)).toHaveTrack(top, "top-right");
  });

  it("then turns from right to bottom", () => {
    expect(clicks(7)).toHaveTrack(top, "right-bottom");
  });

  it("then clears the face", () => {
    expect(clicks(8)).toHaveNoTrack(top);
  });

  it("then starts the cycle again", () => {
    expect(clicks(9)).toHaveTrack(top, "bottom-top");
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
