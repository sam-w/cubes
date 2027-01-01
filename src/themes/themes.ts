import type { LinkWorld } from "../paths";
import { createRailTheme } from "./rails/rail-theme";
import type { PathTheme } from "./theme";

/** Every path theme, by name. The theme preview and its snapshot tests go through these. */
export const THEMES = {
  rails: createRailTheme,
} satisfies Record<string, (world: LinkWorld) => PathTheme>;

export type ThemeName = keyof typeof THEMES;

export const isThemeName = (value: unknown): value is ThemeName =>
  typeof value === "string" && Object.hasOwn(THEMES, value);
