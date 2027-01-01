import { expect } from "vitest";
import type { Cell } from "../../cell";
import type { Links } from "../../links";
import { joinAt } from "../../paths";
import type { Face, FaceEdge, Fold } from "../../surface";
import type { World } from "../../world";
import { type MatcherContext, formatCell, formatFace, result } from "./shared";

interface LinkMatchers<R = unknown> {
  /** The world has exactly `links` on `face`. */
  toLink(face: Face, links: Links): R;
  /** The world has no links on `face`. */
  toHaveNoLinks(face: Face): R;
  /** The world refuses a cube in `cell`, because it would hide links. */
  toBlockPlacingAt(cell: Cell): R;
  /** A path carries on across `edge` of `face`, over a `fold` in the surface if one is given. */
  toJoinAcross(faceEdge: FaceEdge, fold?: Fold): R;
}

declare module "vitest" {
  interface Matchers<
    R extends void | Promise<void> = void | Promise<void>,
    T = unknown,
  > extends LinkMatchers<R> {}
}

function linksResult(ctx: MatcherContext, world: World, face: Face, expected: Links | null) {
  const actual = world.linksAt(face) ?? null;
  return result({
    pass: actual === expected,
    isNot: ctx.isNot,
    actual,
    expected,
    describe: (links: Links | null) =>
      links ? `link ${links} across ${formatFace(face)}` : `leave ${formatFace(face)} unlinked`,
    subject: "world",
  });
}

const formatEdge = ({ face, edge }: FaceEdge) => `the ${edge} edge of ${formatFace(face)}`;

/** "join across …, folding outside", "join flat across …" or "stop at …". */
function describeJoin(faceEdge: FaceEdge, fold: Fold | undefined): string {
  const where = formatEdge(faceEdge);
  if (!fold) return `stop at ${where}`;
  return fold === "flat" ? `join flat across ${where}` : `join across ${where}, folding ${fold}`;
}

expect.extend({
  toLink(received: World, face: Face, links: Links) {
    return linksResult(this, received, face, links);
  },
  toHaveNoLinks(received: World, face: Face) {
    return linksResult(this, received, face, null);
  },
  toBlockPlacingAt(received: World, cell: Cell) {
    const blocked = !received.canPlace(cell);
    const not = this.isNot ? "not " : "";
    return {
      pass: blocked,
      message: () =>
        `expected world ${not}to block a cube at ${formatCell(cell)}, but it ${blocked ? "does" : "allows one"}`,
    };
  },
  toJoinAcross(received: World, faceEdge: FaceEdge, fold?: Fold) {
    const actual = joinAt(received, faceEdge);
    const pass = fold ? actual === fold : actual !== undefined;
    const claim = fold ? describeJoin(faceEdge, fold) : `join across ${formatEdge(faceEdge)}`;
    const not = this.isNot ? "not " : "";
    return {
      pass,
      message: () =>
        `expected the path ${not}to ${claim}, but it would ${describeJoin(faceEdge, actual)}`,
    };
  },
});
