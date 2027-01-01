# Cubes

A browser game: an infinite isometric grid where players place and remove cubes, and link the
edges of cube faces into paths.
Stack: Three.js, Vite, TypeScript (strict), pnpm.

## Commands

- `pnpm dev`: run the dev server
- `pnpm check`: format check, lint, typecheck and tests. **Run it before every commit.**
- `pnpm fmt`: format in place (oxfmt)
- `pnpm lint`: oxlint
- `pnpm test` / `pnpm test:watch`: Vitest
- `pnpm test:e2e`: browser tests (Playwright, installed Chrome, production build on port 4321).
  Run them after changing input, camera or UI behaviour.

## Code rules

- **Files under 300 lines.** Going over needs a written reason in a comment at the top of the file.
  Enforced by oxlint `max-lines`.
- **Functions under 50 lines.** Enforced by oxlint `max-lines-per-function`; test files are exempt
  because `describe` blocks count as functions.
- **No pyramids of doom.** Use early returns and guard clauses, and extract nested branches into
  named functions. Keep nesting to 3 levels at most (oxlint `max-depth`).
- **Keep game logic pure.** The world store and picking rules must not import Three.js or touch the
  DOM, so they can be unit-tested in Node. Three.js and DOM code goes in thin adapter modules.
- **Path rules say nothing about looks.** `surface.ts`, `links.ts` and `paths.ts` speak only of
  faces, edges, links, joins and folds. How paths look (rails, bends, slots) belongs to a theme in
  `src/themes/<name>/`, behind `PathTheme` in `src/themes/theme.ts`. A face holds a set of links
  written like `"left-right+bottom"`: no noun for the set (not "piece" or "tile").

## Tests

- Tests read as specs: each test body should be 1–3 lines.
- Put repeated setup and assertion plumbing into well-named helpers in `src/test/helpers/`
  (e.g. `topFaceOf(cell)`, `leftClick(hit)`, `aimAt(topCentreOf(cell))`), not inline in tests.
- **Prefer a well-named custom matcher over a generic assertion.** Write
  `expect(click).toPlaceAt([2, 1, 3])`, not `expect(click).toEqual({ kind: "place", cell: [2, 1, 3] })`;
  `toDoNothing()`, not `toBeNull()`. When a test asserts a domain concept, add a matcher for it in
  the right `src/test/matchers/<area>.ts`: register it with `expect.extend`, add it to that file's
  matcher interface, and give it a failure message that reads like the test ("expected click to place at …, but it
  would do nothing").
- Test files sit next to the code they test: `foo.ts` → `foo.test.ts`.
- Helpers and matchers live in `src/test/helpers/` and `src/test/matchers/`, one file per area.
  Register a new matcher file in `vite.config.ts` `setupFiles`.
- Browser tests in `e2e/` drive the game through `CubesGame` (`e2e/game.ts`), aiming at world
  points (`topCentreOf(cell)` etc.), never hard-coded pixels. Game state is read through the
  `?e2e` test hook (`src/test-hook.ts`); assert with the retrying matchers in `e2e/matchers.ts`.
- Theme snapshots (`e2e/themes.spec.ts`) screenshot every theme on every sample in
  `src/themes/samples.ts` (each set of links × unjoined/flat/outside/inside at every end), via
  `theme-preview.html`. Run them after changing a theme. If a look changed on purpose, check the
  diffs in `test-results/`, then accept them with `pnpm test:e2e --update-snapshots`. A new theme
  goes in `src/themes/themes.ts` and in the spec's `THEMES` list.
