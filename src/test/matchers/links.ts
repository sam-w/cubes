import { expect } from "vitest";
import type { Cell } from "../../cell";
import { type Links, endsOf } from "../../links";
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
  /** The path joins with `join` at every edge the links on `face` reach ("unjoined": at none). */
  toJoinAtEveryEnd(face: Face, join: Fold | "unjoined"): R;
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

/** "join at <place>, folding outside", "join flat at <place>" or "stop at <place>". */
function describeJoin(place: string, fold: Fold | undefined): string {
  if (!fold) return `stop at ${place}`;
  return fold === "flat" ? `join flat at ${place}` : `join at ${place}, folding ${fold}`;
}

/** Why `face`'s path doesn't join with `expected` at every end, or "it does". */
function firstWrongEnd(world: World, face: Face, expected: Fold | undefined): string {
  const links = world.linksAt(face);
  if (!links) return `${formatFace(face)} has no links`;
  const edge = endsOf(links).find((end) => joinAt(world, { face, edge: end }) !== expected);
  if (!edge) return "it does";
  return `it would ${describeJoin(formatEdge({ face, edge }), joinAt(world, { face, edge }))}`;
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
    const place = formatEdge(faceEdge);
    const claim = fold ? describeJoin(place, fold) : `join at ${place}`;
    const not = this.isNot ? "not " : "";
    return {
      pass,
      message: () =>
        `expected the path ${not}to ${claim}, but it would ${describeJoin(place, actual)}`,
    };
  },
  toJoinAtEveryEnd(received: World, face: Face, join: Fold | "unjoined") {
    const expected = join === "unjoined" ? undefined : join;
    const reason = firstWrongEnd(received, face, expected);
    const claim = describeJoin(`every end of ${formatFace(face)}`, expected);
    const not = this.isNot ? "not " : "";
    return {
      pass: reason === "it does",
      message: () => `expected the path ${not}to ${claim}, but ${reason}`,
    };
  },
});
