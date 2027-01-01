import type { Edge } from "./surface";

/**
 * Links across one face: which of its edges a path joins. Pure: no Three.js, no DOM.
 *
 * A link joins two edges, straight across or turning round the corner between them, or runs
 * from one edge to the middle: a spur, meeting the links that cross the middle there. A face's
 * links are written joined with "+", e.g. "left-right+bottom" for a T junction.
 */

/**
 * Every set of links a face can have, in the order clicking steps through them. After the
 * last it wraps round to the first: clicking never unlinks a face, only lifting its links does.
 */
export const LINK_CYCLE = [
  "bottom-top",
  "left-right",
  "bottom-left",
  "left-top",
  "top-right",
  "right-bottom",
  "bottom-top+left-right",
  "left-right+bottom",
  "bottom-top+left",
  "left-right+top",
  "bottom-top+right",
  "bottom-left+top-right",
  "left-top+right-bottom",
] as const;

/** The links on one face, joined with "+": one of `LINK_CYCLE`. */
export type Links = (typeof LINK_CYCLE)[number];

/** One link: between two edges, or from an edge to the middle. */
export type Link = readonly [from: Edge, to?: Edge];

export const isLinks = (value: unknown): value is Links => LINK_CYCLE.includes(value as Links);

/** The links after `links` in the click cycle, wrapping round after the last. */
export const nextLinks = (links: Links): Links =>
  LINK_CYCLE[(LINK_CYCLE.indexOf(links) + 1) % LINK_CYCLE.length] ?? links;

/** Each link in `links`. */
export const splitLinks = (links: Links): Link[] =>
  links.split("+").map((link) => link.split("-") as unknown as Link);

/** The edges `links` reach. */
export const endsOf = (links: Links): Edge[] => [
  ...new Set(splitLinks(links).flatMap((link) => link.filter((edge) => edge !== undefined))),
];

/**
 * Links that meet every one of `edges`: the first in the cycle reaching exactly those edges
 * (a turn, a straight, a T junction, a crossing), or for a single edge the first that reaches
 * it (a straight through it).
 */
export function linksJoining(edges: readonly Edge[]): Links {
  const reaches = (links: Links) => edges.every((edge) => endsOf(links).includes(edge));
  const exact = LINK_CYCLE.find((l) => reaches(l) && endsOf(l).length === edges.length);
  return exact ?? LINK_CYCLE.find(reaches) ?? "bottom-top+left-right";
}
