import { expect } from "vitest";
import type { InstanceSlots } from "../../instance-slots";
import { formatCell } from "./shared";

interface SlotMatchers<R = unknown> {
  /** Every cube has its own slot, and the slots are exactly 0..count-1 with no gaps. */
  toBePacked(): R;
}

declare module "vitest" {
  interface Matchers<
    R extends void | Promise<void> = void | Promise<void>,
    T = unknown,
  > extends SlotMatchers<R> {}
}

/** Returns a description of the first problem with the layout, or null if it's packed. */
function packingProblem(slots: InstanceSlots): string | null {
  const entries = slots.entries();
  if (entries.length !== slots.count)
    return `holds ${entries.length} cubes but counts ${slots.count}`;
  const owners = new Map<number, string>();
  for (const [cell, slot] of entries) {
    if (slot < 0 || slot >= slots.count)
      return `puts ${formatCell(cell)} in slot ${slot}, out of range`;
    const owner = owners.get(slot);
    if (owner) return `puts both ${owner} and ${formatCell(cell)} in slot ${slot}`;
    owners.set(slot, formatCell(cell));
  }
  return null;
}

expect.extend({
  toBePacked(received: InstanceSlots) {
    const problem = packingProblem(received);
    return {
      pass: problem === null,
      message: () =>
        this.isNot
          ? "expected slots not to be packed, but they are"
          : `expected slots to be packed, but it ${problem}`,
    };
  },
});
