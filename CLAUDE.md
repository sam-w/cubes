# Cubes

A browser game: an infinite isometric grid where players place and remove cubes.
Stack: Three.js, Vite, TypeScript (strict), pnpm.

## Commands

- `pnpm dev`: run the dev server
- `pnpm check`: format check, lint, typecheck and tests. **Run it before every commit.**
- `pnpm fmt`: format in place (oxfmt)
- `pnpm lint`: oxlint
- `pnpm test` / `pnpm test:watch`: Vitest

## Code rules

- **Files under 300 lines.** Going over needs a written reason in a comment at the top of the file.
  Enforced by oxlint `max-lines`.
- **Functions under 50 lines.** Enforced by oxlint `max-lines-per-function`; test files are exempt
  because `describe` blocks count as functions.
- **No pyramids of doom.** Use early returns and guard clauses, and extract nested branches into
  named functions. Keep nesting to 3 levels at most (oxlint `max-depth`).
- **Keep game logic pure.** The world store and picking rules must not import Three.js or touch the
  DOM, so they can be unit-tested in Node. Three.js and DOM code goes in thin adapter modules.

## Tests

- Tests read as specs: each test body should be 1–3 lines.
- Put repeated setup and assertion plumbing into well-named helpers in `src/test/helpers.ts`
  (e.g. `topFaceOf(cell)`, `leftClick(hit)`, `placeAt(cell)`), not inline in tests.
- Test files sit next to the code they test: `foo.ts` → `foo.test.ts`.
