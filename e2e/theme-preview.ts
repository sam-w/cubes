import { type Locator, test as base } from "@playwright/test";
import type { Links } from "../src/links";
import type { SampleJoin } from "../src/themes/samples";
import type { ThemeName } from "../src/themes/themes";

interface Preview {
  theme: ThemeName;
  links: Links;
  join: SampleJoin;
}

/**
 * `test` with an `openPreview` fixture: opens the theme preview page on one sample and returns
 * its canvas once drawn. See `src/theme-preview.ts`.
 */
export const test = base.extend<{ openPreview: (preview: Preview) => Promise<Locator> }>({
  openPreview: async ({ page }, use) => {
    await use(async ({ theme, links, join }) => {
      await page.goto(`/theme-preview.html?${new URLSearchParams({ theme, links, join })}`);
      const canvas = page.locator("canvas[data-rendered]");
      await canvas.waitFor();
      return canvas;
    });
  },
});
