import { expect } from "vitest";
import { type Command, shortcutFor } from "../../input";
import type { KeyPress } from "../helpers/keys";
import { result } from "./shared";

interface InputMatchers<R = unknown> {
  /** The key press runs `command` as a keyboard shortcut. */
  toTrigger(command: Command): R;
}

declare module "vitest" {
  interface Matchers<
    R extends void | Promise<void> = void | Promise<void>,
    T = unknown,
  > extends InputMatchers<R> {}
}

const describeShortcut = (command: Command | null): string =>
  command ? `trigger ${command}` : "do nothing";

/** E.g. "Ctrl+Z (code KeyY)". */
const describePress = ({ key, code, ctrlKey, metaKey, shiftKey, altKey }: KeyPress): string => {
  const held = [ctrlKey && "Ctrl", metaKey && "Cmd", shiftKey && "Shift", altKey && "Alt"];
  return [...held.filter(Boolean), key.toUpperCase()].join("+") + ` (code ${code})`;
};

expect.extend({
  toTrigger(received: KeyPress, command: Command) {
    const actual = shortcutFor(received);
    return result({
      pass: actual === command,
      isNot: this.isNot,
      actual,
      expected: command,
      describe: describeShortcut,
      subject: describePress(received),
    });
  },
});
