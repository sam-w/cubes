import type { Cell } from "../../cell";
import { InstanceSlots } from "../../instance-slots";

/** Slots holding these cubes, added in order (so the first is in slot 0). */
export function slotsWith(...cells: Cell[]): InstanceSlots {
  const slots = new InstanceSlots();
  for (const cell of cells) slots.add(cell);
  return slots;
}

/** A row of `n` cubes along x: [0,0,0], [1,0,0], … */
export const row = (n: number): Cell[] => Array.from({ length: n }, (_, x) => [x, 0, 0] as Cell);

/** Removes these cubes in order and returns the slots, for chaining into an assertion. */
export function afterRemoving(slots: InstanceSlots, ...cells: Cell[]): InstanceSlots {
  for (const cell of cells) slots.remove(cell);
  return slots;
}

/** Adds these cubes in order and returns the slots, for chaining into an assertion. */
export function afterAdding(slots: InstanceSlots, ...cells: Cell[]): InstanceSlots {
  for (const cell of cells) slots.add(cell);
  return slots;
}
