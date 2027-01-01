import { describe, expect, it } from "vitest";
import { editSession, topOf } from "./test/helpers";

describe("undo", () => {
  it("takes back a placed cube", () => {
    expect(editSession().place([1, 0, 0]).undo().world).toHaveCubes();
  });

  it("puts back a removed cube", () => {
    expect(editSession([1, 0, 0]).remove([1, 0, 0]).undo().world).toHaveCubes([1, 0, 0]);
  });

  it("restores every cube after delete all, in one step", () => {
    const { world } = editSession([0, 0, 0], [0, 1, 0], [5, 0, 5]).clear().undo();
    expect(world).toHaveCubes([0, 0, 0], [0, 1, 0], [5, 0, 5]);
  });

  it("steps back one edit at a time", () => {
    expect(editSession().place([0, 0, 0]).place([0, 1, 0]).undo().world).toHaveCubes([0, 0, 0]);
  });

  it("skips clicks that changed nothing", () => {
    const { world } = editSession([0, 0, 0]).place([1, 0, 0]).place([1, 0, 0]).undo();
    expect(world).toHaveCubes([0, 0, 0]);
  });

  it("is unavailable before any edit", () => {
    expect(editSession([0, 0, 0]).editor).not.toBeUndoable();
  });

  it("is unavailable after delete all on an empty world", () => {
    expect(editSession().clear().editor).not.toBeUndoable();
  });
});

describe("redo", () => {
  it("re-applies an undone placement", () => {
    expect(editSession().place([1, 0, 0]).undo().redo().world).toHaveCubes([1, 0, 0]);
  });

  it("re-applies an undone delete all", () => {
    expect(editSession([0, 0, 0], [1, 0, 0]).clear().undo().redo().world).toHaveCubes();
  });

  it("is available after an undo", () => {
    expect(editSession().place([1, 0, 0]).undo().editor).toBeRedoable();
  });

  it("is discarded by a new edit", () => {
    expect(editSession().place([1, 0, 0]).undo().place([2, 0, 0]).editor).not.toBeRedoable();
  });
});

describe("undoing links", () => {
  const top = topOf([0, 0, 0]);

  it("takes back one click at a time", () => {
    expect(editSession([0, 0, 0]).cycleLinks(top, 3).undo().world).toLink(top, "left-right");
  });

  it("puts back links taken off a face", () => {
    expect(editSession([0, 0, 0]).cycleLinks(top).unlink(top).undo().world).toLink(
      top,
      "bottom-top",
    );
  });

  it("puts back the links on a removed cube", () => {
    const { world } = editSession([0, 0, 0]).cycleLinks(top).remove([0, 0, 0]).undo();
    expect(world).toLink(top, "bottom-top");
  });

  it("puts back every link after delete all", () => {
    expect(editSession([0, 0, 0]).cycleLinks(top, 7).clear().undo().world).toLink(
      top,
      "bottom-top+left-right",
    );
  });

  it("redoes a click", () => {
    expect(editSession([0, 0, 0]).cycleLinks(top).undo().redo().world).toLink(top, "bottom-top");
  });

  it("skips unlinking a bare face", () => {
    expect(editSession([0, 0, 0]).unlink(top).editor).not.toBeUndoable();
  });
});

describe("deleting all links", () => {
  const top = topOf([0, 0, 0]);

  it("takes the links off every face", () => {
    expect(editSession([0, 0, 0]).cycleLinks(top).unlinkAll().world).toHaveNoLinks(top);
  });

  it("leaves the cubes", () => {
    expect(editSession([0, 0, 0]).cycleLinks(top).unlinkAll().world).toHaveCubes([0, 0, 0]);
  });

  it("is undone in one step", () => {
    const { world } = editSession([0, 0, 0], [2, 0, 0])
      .cycleLinks(top)
      .cycleLinks(topOf([2, 0, 0]), 7)
      .unlinkAll()
      .undo();
    expect(world).toLink(topOf([2, 0, 0]), "bottom-top+left-right");
  });

  it("is skipped when nothing is linked", () => {
    expect(editSession([0, 0, 0]).unlinkAll().editor).not.toBeUndoable();
  });
});
