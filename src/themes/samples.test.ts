import { describe, expect, it } from "vitest";
import { LINK_CYCLE } from "../links";
import { SAMPLE_FACE, SAMPLE_JOINS, sampleOf, sampleWorld } from "./samples";

describe.each(LINK_CYCLE)("the %s sample", (links) => {
  it.each(SAMPLE_JOINS)("is %s at every end", (join) => {
    expect(sampleWorld(sampleOf(links, join))).toJoinAtEveryEnd(SAMPLE_FACE, join);
  });
});
