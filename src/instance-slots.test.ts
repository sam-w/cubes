import { describe, expect, it } from "vitest";
import { afterAdding, afterRemoving, row, slotsWith } from "./test/helpers";

describe("InstanceSlots — adding", () => {
  it("gives each new cube the next slot", () => {
    expect(slotsWith(...row(3)).slotOf([2, 0, 0])).toBe(2);
  });

  it("doesn't give a cube a second slot", () => {
    expect(slotsWith([0, 0, 0]).add([0, 0, 0])).toBeNull();
  });
});

describe("InstanceSlots — removing", () => {
  it("fills the gap with the last cube", () => {
    expect(slotsWith(...row(3)).remove([0, 0, 0])).toEqual({
      slot: 0,
      moved: { cell: [2, 0, 0], from: 2 },
    });
  });

  it("moves nothing when the last cube is removed", () => {
    expect(slotsWith(...row(3)).remove([2, 0, 0])).toEqual({ slot: 2 });
  });

  it("ignores a cube it doesn't hold", () => {
    expect(slotsWith(...row(3)).remove([9, 9, 9])).toBeNull();
  });

  it("forgets the removed cube", () => {
    expect(afterRemoving(slotsWith(...row(3)), [1, 0, 0]).slotOf([1, 0, 0])).toBeUndefined();
  });
});

describe("InstanceSlots — staying packed", () => {
  it("is packed after adding", () => {
    expect(slotsWith(...row(5))).toBePacked();
  });

  it("is packed after removing from the middle, start and end", () => {
    expect(afterRemoving(slotsWith(...row(5)), [2, 0, 0], [0, 0, 0], [4, 0, 0])).toBePacked();
  });

  it("is packed after removing everything", () => {
    expect(afterRemoving(slotsWith(...row(3)), ...row(3))).toBePacked();
  });

  it("is packed after re-adding removed cubes", () => {
    const slots = afterRemoving(slotsWith(...row(4)), [1, 0, 0], [3, 0, 0]);
    expect(afterAdding(slots, [1, 0, 0], [3, 0, 0])).toBePacked();
  });
});
