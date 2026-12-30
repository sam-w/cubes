import { expect } from "vitest";
import type { Command } from "../../input";
import type { Effect } from "../../interaction";
import type { Button } from "../../picking";
import type { Gesture } from "../helpers/interaction";

interface InteractionMatchers<R = unknown> {
  /** The gesture clicked with `button`, or with any button when none is given. */
  toClick(button?: Button): R;
  /** The gesture moved the camera: a drag, scroll or zoom. */
  toMoveCamera(): R;
  /** The preview shows what a `button` click would do, and is up to date with the pointer. */
  toPreview(button: Button): R;
  /** Keys are still held down for panning. */
  toKeepKeyPanning(): R;
  /** The gesture ran exactly these commands, in order. */
  toRunCommands(...commands: Command[]): R;
}

declare module "vitest" {
  interface Matchers<
    R extends void | Promise<void> = void | Promise<void>,
    T = unknown,
  > extends InteractionMatchers<R> {}
}

const CAMERA_MOVES = new Set<Effect["kind"]>(["dragPan", "panPixels", "zoomAt"]);

const clicksIn = (effects: Effect[]): Button[] =>
  effects.flatMap((e) => (e.kind === "click" ? [e.button] : []));

function outcome(isNot: boolean, pass: boolean, expectation: string, actual: string) {
  const not = isNot ? "not " : "";
  return { pass, message: () => `expected gesture ${not}to ${expectation}, but ${actual}` };
}

/** The current preview, or why there isn't an up-to-date one. */
function currentPreview(effects: Effect[]): Button | string {
  const last = effects.findLastIndex((e) => e.kind === "preview" || e.kind === "leave");
  const preview = effects[last];
  if (preview?.kind !== "preview") return "it shows no preview";
  const moved = effects.slice(last).some((e) => e.kind === "pointer");
  return moved ? `its ${preview.button}-click preview is out of date` : preview.button;
}

expect.extend({
  toClick({ effects }: Gesture, button?: Button) {
    const clicks = clicksIn(effects);
    const pass = button ? clicks.includes(button) : clicks.length > 0;
    const actual = clicks.length ? `it clicked ${clicks.join(", ")}` : "it didn't click";
    return outcome(this.isNot, pass, `click ${button ?? "at all"}`, actual);
  },
  toMoveCamera({ effects }: Gesture) {
    const moves = effects.filter((e) => CAMERA_MOVES.has(e.kind)).map((e) => e.kind);
    const actual = moves.length ? `it did ${moves.join(", ")}` : "the camera stayed put";
    return outcome(this.isNot, moves.length > 0, "move the camera", actual);
  },
  toPreview({ effects }: Gesture, button: Button) {
    const preview = currentPreview(effects);
    const actual = preview === "left" || preview === "right" ? `it previews ${preview}` : preview;
    return outcome(this.isNot, preview === button, `preview a ${button} click`, actual);
  },
  toRunCommands({ effects }: Gesture, ...commands: Command[]) {
    const ran = effects.flatMap((e) => (e.kind === "command" ? [e.command] : []));
    const actual = ran.length ? `it ran ${ran.join(", ")}` : "it ran no commands";
    const expected = commands.length ? `run ${commands.join(", ")}` : "run no commands";
    return outcome(this.isNot, this.equals(ran, commands), expected, actual);
  },
  toKeepKeyPanning({ interaction }: Gesture) {
    const [x, y] = interaction.keyPanDirection;
    const panning = x !== 0 || y !== 0;
    const actual = panning ? `it pans towards (${x}, ${y})` : "no pan keys are held";
    return outcome(this.isNot, panning, "keep panning with the keys", actual);
  },
});
