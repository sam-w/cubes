import { type Page, test as base } from "@playwright/test";
import type { Cell } from "../src/cell";
import type { Links } from "../src/links";
import type { SavedView } from "../src/persistence";
import type { Vec3 } from "../src/picking";
import type { Face } from "../src/surface";

interface Setup {
  /** Cubes already built when the page loads. */
  cubes?: Cell[];
  /** Faces already linked when the page loads. */
  links?: [Face, Links][];
  /** Camera view when the page loads. */
  view?: Partial<SavedView>;
}

/** Drives the game through real mouse and keyboard input, aiming at world points. */
export class CubesGame {
  /** Last place the mouse was moved to, in CSS pixels. */
  mouse = { x: 0, y: 0 };

  constructor(readonly page: Page) {}

  // Game state, read through the `?e2e` test hook.
  cubes = () => this.page.evaluate(() => window.cubesTestHook!.cubes());
  linkedFaces = () => this.page.evaluate(() => window.cubesTestHook!.linkedFaces());
  mode = () => this.page.evaluate(() => window.cubesTestHook!.mode());
  view = () => this.page.evaluate(() => window.cubesTestHook!.view());
  hoverTarget = () => this.page.evaluate(() => window.cubesTestHook!.hoverTarget());

  async screenPointOf(point: Vec3) {
    return this.page.evaluate((p) => window.cubesTestHook!.screenPointOf(p), point);
  }

  async hover(point: Vec3): Promise<void> {
    const { x, y } = await this.screenPointOf(point);
    this.mouse = { x, y };
    await this.page.mouse.move(x, y);
  }

  async click(point: Vec3): Promise<void> {
    await this.hover(point);
    await this.page.mouse.click(this.mouse.x, this.mouse.y);
  }

  async rightClick(point: Vec3): Promise<void> {
    await this.hover(point);
    await this.page.mouse.click(this.mouse.x, this.mouse.y, { button: "right" });
  }

  async ctrlClick(point: Vec3): Promise<void> {
    await this.hover(point);
    await this.page.keyboard.down("Control");
    await this.page.mouse.click(this.mouse.x, this.mouse.y);
    await this.page.keyboard.up("Control");
  }

  /** Drags with the right button from `point` by (dx, dy) pixels. */
  async rightDrag(point: Vec3, dx: number, dy: number): Promise<void> {
    await this.hover(point);
    await this.page.mouse.down({ button: "right" });
    await this.page.mouse.move(this.mouse.x + dx, this.mouse.y + dy, { steps: 8 });
    await this.page.mouse.up({ button: "right" });
  }

  /** Ctrl-drags from `point` by (dx, dy) pixels, letting go of Ctrl halfway, before the button. */
  async ctrlDragReleasingCtrlHalfway(point: Vec3, dx: number, dy: number): Promise<void> {
    await this.page.keyboard.down("Control");
    await this.hover(point);
    await this.page.mouse.down();
    await this.page.mouse.move(this.mouse.x + dx / 2, this.mouse.y + dy / 2, { steps: 4 });
    await this.page.keyboard.up("Control");
    await this.page.mouse.move(this.mouse.x + dx, this.mouse.y + dy, { steps: 4 });
    await this.page.mouse.up();
  }

  /** At `point`, presses right then left, then lets go of right then left. */
  async pressBothButtons(point: Vec3): Promise<void> {
    await this.hover(point);
    await this.page.mouse.down({ button: "right" });
    await this.page.mouse.down({ button: "left" });
    await this.page.mouse.up({ button: "right" });
    await this.page.mouse.up({ button: "left" });
  }

  /** Moves the mouse by (dx, dy) pixels with no button held. */
  async moveMouseBy(dx: number, dy: number): Promise<void> {
    this.mouse = { x: this.mouse.x + dx, y: this.mouse.y + dy };
    await this.page.mouse.move(this.mouse.x, this.mouse.y, { steps: 8 });
  }

  /** Scrolls the mouse wheel over `point`: negative zooms in. */
  async wheelAt(point: Vec3, deltaY: number): Promise<void> {
    await this.hover(point);
    await this.page.mouse.wheel(0, deltaY);
  }

  /**
   * Holds `key` down until `whileHeld` settles, then lets go. Pass a retrying assertion, such
   * as `toHavePannedFrom`, rather than waiting a fixed time: a busy page may draw no frames
   * in a short wait.
   */
  async holdKeyDuring(key: string, whileHeld: () => Promise<unknown>): Promise<void> {
    await this.page.keyboard.down(key);
    try {
      await whileHeld();
    } finally {
      await this.page.keyboard.up(key);
    }
  }

  /**
   * Holds `key` until `whileHeld` settles, then presses `modifier`, lets go of `key`, and lets
   * go of `modifier`.
   */
  async releaseKeyWhileHolding(
    key: string,
    modifier: string,
    whileHeld: () => Promise<unknown>,
  ): Promise<void> {
    await this.holdKeyDuring(key, async () => {
      await whileHeld();
      await this.page.keyboard.down(modifier);
    });
    await this.page.keyboard.up(modifier);
  }

  /** Presses a key and waits for any camera animation it starts to finish. */
  async press(key: string): Promise<void> {
    await this.page.keyboard.press(key);
    await this.page.waitForFunction(() => window.cubesTestHook!.isSettled());
  }

  /** Presses the mouse on a toolbar button, slides off it, and lets go: no click. */
  async slideOffButton(label: string): Promise<void> {
    const box = await this.button(label).boundingBox();
    if (!box) throw new Error(`No "${label}" button on screen`);
    await this.page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await this.page.mouse.down();
    await this.page.mouse.move(box.x - 200, box.y, { steps: 4 });
    await this.page.mouse.up();
  }

  button(label: string) {
    return this.page.getByRole("button", { name: label, exact: true });
  }

  async reload(): Promise<void> {
    await this.page.reload();
    await this.page.waitForFunction(() => !!window.cubesTestHook);
  }
}

/** Seeds session storage once per tab, so a later reload keeps whatever the test built. */
function seed({ cubes, links, view }: { cubes: Cell[]; links: [Face, Links][]; view: SavedView }) {
  if (sessionStorage.getItem("e2e:seeded")) return;
  sessionStorage.setItem("e2e:seeded", "1");
  const saved = links.map(([{ cell, side }, faceLinks]) => [...cell, side, faceLinks]);
  sessionStorage.setItem("cubes:world", JSON.stringify({ version: 3, cubes, links: saved }));
  sessionStorage.setItem("cubes:view", JSON.stringify(view));
}

const DEFAULT_VIEW: SavedView = { x: 0, y: 0, z: 0, zoom: 1, turns: 0, flipped: false };

/** `test` with an `openGame` fixture: `const game = await openGame({ cubes: [[0, 0, 0]] })`. */
export const test = base.extend<{ openGame: (setup?: Setup) => Promise<CubesGame> }>({
  openGame: async ({ page }, use) => {
    await use(async ({ cubes = [], links = [], view = {} } = {}) => {
      await page.addInitScript(seed, { cubes, links, view: { ...DEFAULT_VIEW, ...view } });
      await page.goto("/?e2e");
      await page.waitForFunction(() => !!window.cubesTestHook);
      return new CubesGame(page);
    });
  },
});
