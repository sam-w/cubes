import { describe, expect, it } from "vitest";
import { editSession, topOf } from "./test/helpers";

const top = topOf([0, 0, 0]);
const clicks = (times: number) => editSession([0, 0, 0]).cycleLinks(top, times).world;

describe("clicking a face with the link tool", () => {
  it("first links bottom to top", () => {
    expect(clicks(1)).toLink(top, "bottom-top");
  });

  it("then links left to right", () => {
    expect(clicks(2)).toLink(top, "left-right");
  });

  it("then turns from bottom to left", () => {
    expect(clicks(3)).toLink(top, "bottom-left");
  });

  it("then turns from left to top", () => {
    expect(clicks(4)).toLink(top, "left-top");
  });

  it("then turns from top to right", () => {
    expect(clicks(5)).toLink(top, "top-right");
  });

  it("then turns from right to bottom", () => {
    expect(clicks(6)).toLink(top, "right-bottom");
  });

  it("then crosses bottom-top over left-right", () => {
    expect(clicks(7)).toLink(top, "bottom-top+left-right");
  });

  it("then makes a T junction, with a spur to the bottom", () => {
    expect(clicks(8)).toLink(top, "left-right+bottom");
  });

  it("then turns the spur to the left", () => {
    expect(clicks(9)).toLink(top, "bottom-top+left");
  });

  it("then turns the spur to the top", () => {
    expect(clicks(10)).toLink(top, "left-right+top");
  });

  it("then turns the spur to the right", () => {
    expect(clicks(11)).toLink(top, "bottom-top+right");
  });

  it("then turns bottom to left and top to right together", () => {
    expect(clicks(12)).toLink(top, "bottom-left+top-right");
  });

  it("then turns left to top and right to bottom together", () => {
    expect(clicks(13)).toLink(top, "left-top+right-bottom");
  });

  it("then wraps round to the first, never unlinking the face", () => {
    expect(clicks(14)).toLink(top, "bottom-top");
  });
});
