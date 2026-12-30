import { describe, expect, it } from "vitest";
import { Tween } from "./tween";

/** A tween from 0 to 100 over 200ms, started at time 0. */
function movingTo100() {
  const tween = new Tween(0);
  tween.to(100, 0, 200);
  return tween;
}

describe("Tween", () => {
  it("holds its starting value until told to move", () => {
    expect(new Tween(5).sample(1000)).toBe(5);
  });

  it("starts from where it was", () => {
    expect(movingTo100().sample(0)).toBe(0);
  });

  it("arrives at the target when the duration is up", () => {
    expect(movingTo100().sample(200)).toBe(100);
  });

  it("stays at the target afterwards", () => {
    expect(movingTo100().sample(10_000)).toBe(100);
  });

  it("eases out: more than halfway there at the halfway point", () => {
    expect(movingTo100().sample(100)).toBeGreaterThan(50);
  });

  it("is active while moving and inactive once arrived", () => {
    expect([movingTo100().isActive(100), movingTo100().isActive(200)]).toEqual([true, false]);
  });

  it("retargets from its current value without jumping", () => {
    const tween = movingTo100();
    const midway = tween.sample(100);
    tween.to(200, 100, 200);
    expect(tween.sample(100)).toBe(midway);
  });

  it("jumps instantly when told to", () => {
    const tween = movingTo100();
    tween.jump(42);
    expect([tween.sample(0), tween.isActive(0)]).toEqual([42, false]);
  });
});
