import { expect } from "vitest";
import { type KeyValueStore, type SavedView, loadView } from "../../persistence";
import { type MatcherContext, result } from "./shared";

interface StorageMatchers<R = unknown> {
  /** Loading from this storage restores exactly this camera view. */
  toRestoreView(view: SavedView): R;
  /** Loading from this storage restores no camera view (the default view is used). */
  toRestoreNoView(): R;
}

declare module "vitest" {
  interface Matchers<
    R extends void | Promise<void> = void | Promise<void>,
    T = unknown,
  > extends StorageMatchers<R> {}
}

const describeView = (view: SavedView | null): string =>
  view ? `restore view ${JSON.stringify(view)}` : "restore no view";

function viewResult(ctx: MatcherContext, storage: KeyValueStore, expected: SavedView | null) {
  const actual = loadView(storage);
  const pass = ctx.equals(actual, expected);
  return result({
    pass,
    isNot: ctx.isNot,
    actual,
    expected,
    describe: describeView,
    subject: "storage",
  });
}

expect.extend({
  toRestoreView(received: KeyValueStore, view: SavedView) {
    return viewResult(this, received, view);
  },
  toRestoreNoView(received: KeyValueStore) {
    return viewResult(this, received, null);
  },
});
