import type { KeyInput } from "../../input";

/** A key press as the browser reports it: `key` is the letter typed, `code` the physical key. */
export type KeyPress = KeyInput & { key: string };

/** Physical keys (`KeyboardEvent.code`) of the letters that sit elsewhere than on US QWERTY. */
const MOVED_LETTERS = {
  qwerty: {},
  qwertz: { y: "KeyZ", z: "KeyY" },
  azerty: { a: "KeyQ", q: "KeyA", w: "KeyZ", z: "KeyW" },
};

export type Layout = keyof typeof MOVED_LETTERS;

/** Ctrl plus the key labelled `letter` on a `layout` keyboard. */
export function ctrlKeyOn(layout: Layout, letter: string): KeyPress {
  const moved: Record<string, string | undefined> = MOVED_LETTERS[layout];
  return {
    key: letter,
    code: moved[letter] ?? `Key${letter.toUpperCase()}`,
    ctrlKey: true,
    metaKey: false,
    shiftKey: false,
    altKey: false,
  };
}
