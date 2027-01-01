import type { GameStatus } from "./game";
import type { Command } from "./input";

const IS_MAC = /Mac|iPhone|iPad/.test(navigator.userAgent);
const MOD = IS_MAC ? "⌘" : "Ctrl+";

const ROTATE_LEFT =
  '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>';
const ROTATE_RIGHT =
  '<path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/>';
/** Lucide "flip-vertical-2": two triangles mirrored across a dashed line. */
const FLIP =
  '<path d="m17 3-5 5-5-5h10"/><path d="m17 21-5-5-5 5h10"/>' +
  '<path d="M4 12H2"/><path d="M10 12H8"/><path d="M16 12h-2"/><path d="M22 12h-2"/>';

/** Icon paths on a 24×24 grid, drawn as 2px strokes (from Lucide, ISC licence). */
const ICONS: Record<Command, string> = {
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>',
  rotateLeft: ROTATE_LEFT,
  rotateRight: ROTATE_RIGHT,
  flipUp: FLIP,
  flipDown: FLIP,
  clear:
    '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/>' +
    '<path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  toggleLinkTool:
    '<path d="M2 17 17 2"/><path d="m2 14 8 8"/><path d="m5 11 8 8"/><path d="m8 8 8 8"/>' +
    '<path d="m11 5 8 8"/><path d="m14 2 8 8"/><path d="M7 22 22 7"/>',
};

interface ButtonSpec {
  command: Command;
  label: string;
  shortcut?: string;
  /** The shortcut for assistive tech, as `aria-keyshortcuts` spells it. */
  keys?: string;
  danger?: boolean;
  /** An on/off tool rather than a one-off action: shown pressed while on. */
  toggle?: boolean;
}

/** Buttons top to bottom; `null` draws a divider. */
const LAYOUT: (ButtonSpec | null)[] = [
  { command: "toggleLinkTool", label: "Lay track", shortcut: "T", keys: "T", toggle: true },
  null,
  { command: "undo", label: "Undo", shortcut: `${MOD}Z`, keys: "Meta+Z Control+Z" },
  {
    command: "redo",
    label: "Redo",
    shortcut: IS_MAC ? "⇧⌘Z" : "Ctrl+Y",
    keys: "Meta+Shift+Z Control+Shift+Z Control+Y",
  },
  null,
  { command: "rotateLeft", label: "Rotate left", shortcut: "←", keys: "ArrowLeft" },
  { command: "rotateRight", label: "Rotate right", shortcut: "→", keys: "ArrowRight" },
  { command: "flipUp", label: "Flip", shortcut: "↑ ↓", keys: "ArrowUp ArrowDown" },
  null,
  { command: "clear", label: "Delete all", danger: true },
];

function createButton(spec: ButtonSpec, onCommand: (command: Command) => void): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = spec.danger ? "panel-button danger" : "panel-button";
  button.setAttribute("aria-label", spec.label);
  if (spec.keys) button.setAttribute("aria-keyshortcuts", spec.keys);
  if (spec.toggle) button.setAttribute("aria-pressed", "false");
  button.dataset.tooltip = spec.shortcut ? `${spec.label}  ${spec.shortcut}` : spec.label;
  button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[spec.command]}</svg>`;
  // A mouse press doesn't focus the button, so a later Space or Enter can't repeat the action
  // (a press that slides off never clicks, so it can't drop focus afterwards). Keyboard
  // users still Tab to a button and keep their focus on it.
  button.addEventListener("mousedown", (e) => e.preventDefault());
  button.addEventListener("click", () => onCommand(spec.command));
  return button;
}

/** Floating toolbar on the right edge of the screen. */
export class Panel {
  readonly #buttons = new Map<Command, HTMLButtonElement>();

  constructor(parent: HTMLElement, onCommand: (command: Command) => void) {
    const root = document.createElement("div");
    root.className = "panel";
    root.setAttribute("role", "toolbar");
    root.setAttribute("aria-label", "Controls");
    for (const spec of LAYOUT) {
      if (!spec) {
        root.append(Object.assign(document.createElement("div"), { className: "panel-divider" }));
        continue;
      }
      const button = createButton(spec, onCommand);
      this.#buttons.set(spec.command, button);
      root.append(button);
    }
    // A trackpad pinch over the toolbar would otherwise zoom the whole page.
    root.addEventListener("wheel", (e) => e.ctrlKey && e.preventDefault(), { passive: false });
    parent.append(root);
  }

  update({ canUndo, canRedo, hasCubes, hasLinks, linking }: GameStatus): void {
    this.#buttons.get("toggleLinkTool")?.setAttribute("aria-pressed", String(linking));
    this.#setEnabled("undo", canUndo);
    this.#setEnabled("redo", canRedo);
    this.#setEnabled("clear", linking ? hasLinks : hasCubes);
    this.#showClearFor(linking);
  }

  /** With the link tool the bin deletes only links: it turns yellow and says so. */
  #showClearFor(linking: boolean): void {
    const button = this.#buttons.get("clear");
    if (!button) return;
    const label = linking ? "Delete all track" : "Delete all";
    button.classList.toggle("link-mode", linking);
    button.setAttribute("aria-label", label);
    button.dataset.tooltip = label;
  }

  #setEnabled(command: Command, enabled: boolean): void {
    const button = this.#buttons.get(command);
    if (button) button.disabled = !enabled;
  }
}
