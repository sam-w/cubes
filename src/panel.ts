import type { GameStatus } from "./game";
import type { Command } from "./input";

const IS_MAC = /Mac|iPhone|iPad/.test(navigator.userAgent);
const MOD = IS_MAC ? "⌘" : "Ctrl+";

/** Icon paths on a 24×24 grid, drawn as 2px strokes (from Lucide, ISC licence). */
const ICONS: Record<Command, string> = {
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>',
  rotateLeft: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  rotateRight:
    '<path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/>',
  clear:
    '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/>' +
    '<path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
};

interface ButtonSpec {
  command: Command;
  label: string;
  shortcut?: string;
  danger?: boolean;
}

/** Buttons top to bottom; `null` draws a divider. */
const LAYOUT: (ButtonSpec | null)[] = [
  { command: "undo", label: "Undo", shortcut: `${MOD}Z` },
  { command: "redo", label: "Redo", shortcut: IS_MAC ? "⇧⌘Z" : "Ctrl+Y" },
  null,
  { command: "rotateLeft", label: "Rotate left", shortcut: "←" },
  { command: "rotateRight", label: "Rotate right", shortcut: "→" },
  null,
  { command: "clear", label: "Delete all", danger: true },
];

function createButton(spec: ButtonSpec, onCommand: (command: Command) => void): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = spec.danger ? "panel-button danger" : "panel-button";
  button.setAttribute("aria-label", spec.label);
  button.dataset.tooltip = spec.shortcut ? `${spec.label}  ${spec.shortcut}` : spec.label;
  button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[spec.command]}</svg>`;
  button.addEventListener("click", () => {
    onCommand(spec.command);
    // Drop focus so Space/Enter can't repeat the action, e.g. a second Delete all.
    button.blur();
  });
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
    parent.append(root);
  }

  update({ canUndo, canRedo, hasCubes }: GameStatus): void {
    this.#setEnabled("undo", canUndo);
    this.#setEnabled("redo", canRedo);
    this.#setEnabled("clear", hasCubes);
  }

  #setEnabled(command: Command, enabled: boolean): void {
    const button = this.#buttons.get(command);
    if (button) button.disabled = !enabled;
  }
}
