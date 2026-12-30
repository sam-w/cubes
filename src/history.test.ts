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

describe("undoing track", () => {
  const top = topOf([0, 0, 0]);

  it("takes back one click at a time", () => {
    expect(editSession([0, 0, 0]).cycleTrack(top, 3).undo().world).toHaveTrack(top, "left-right");
  });

  it("puts back lifted track", () => {
    expect(editSession([0, 0, 0]).cycleTrack(top).liftTrack(top).undo().world).toHaveTrack(
      top,
      "bottom-top",
    );
  });

  it("puts back the track on a removed cube", () => {
    const { world } = editSession([0, 0, 0]).cycleTrack(top).remove([0, 0, 0]).undo();
    expect(world).toHaveTrack(top, "bottom-top");
  });

  it("puts back all track after delete all", () => {
    expect(editSession([0, 0, 0]).cycleTrack(top, 7).clear().undo().world).toHaveTrack(
      top,
      "cross",
    );
  });

  it("redoes a click", () => {
    expect(editSession([0, 0, 0]).cycleTrack(top).undo().redo().world).toHaveTrack(
      top,
      "bottom-top",
    );
  });

  it("skips lifting track from a bare face", () => {
    expect(editSession([0, 0, 0]).liftTrack(top).editor).not.toBeUndoable();
  });
});

describe("deleting all track", () => {
  const top = topOf([0, 0, 0]);

  it("takes the track off every face", () => {
    expect(editSession([0, 0, 0]).cycleTrack(top).clearTrack().world).toHaveNoTrack(top);
  });

  it("leaves the cubes", () => {
    expect(editSession([0, 0, 0]).cycleTrack(top).clearTrack().world).toHaveCubes([0, 0, 0]);
  });

  it("is undone in one step", () => {
    const { world } = editSession([0, 0, 0], [2, 0, 0])
      .cycleTrack(top)
      .cycleTrack(topOf([2, 0, 0]), 7)
      .clearTrack()
      .undo();
    expect(world).toHaveTrack(topOf([2, 0, 0]), "cross");
  });

  it("is skipped when there's no track", () => {
    expect(editSession([0, 0, 0]).clearTrack().editor).not.toBeUndoable();
  });
});
