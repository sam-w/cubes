import { LINK_CYCLE } from "../src/links";
import { SAMPLE_JOINS } from "../src/themes/samples";
import type { ThemeName } from "../src/themes/themes";
import { expect } from "./matchers";
import { test } from "./theme-preview";

/**
 * Snapshots of each theme on every sample: every set of links, meeting the faces around it
 * every way at every end. After changing how a theme looks on purpose, check the diffs in the
 * report, then accept the new look with `pnpm test:e2e --update-snapshots`.
 */
const THEMES: ThemeName[] = ["rails"];

for (const theme of THEMES) {
  for (const links of LINK_CYCLE) {
    test.describe(`the ${theme} theme drawing ${links}`, () => {
      for (const join of SAMPLE_JOINS) {
        test(`${join} at every end`, async ({ openPreview }) => {
          const preview = await openPreview({ theme, links, join });
          await expect(preview).toHaveScreenshot([theme, links, `${join}.png`]);
        });
      }
    });
  }
}
