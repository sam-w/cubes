import { Group } from "three";
import type { LinkWorld } from "../../paths";
import type { PathTheme } from "../theme";
import { RailMeshes } from "./rail-meshes";
import { SlotMeshes } from "./slot-meshes";
import { cutSlots } from "./slot-shader";
import { slotMask } from "./slots";

/**
 * Paths as rail track: thin dark rails that curve round turns, dip into the cube's edge over
 * an outside fold (through a slot cut in the cube) and lift off the corner of an inside one.
 */
export function createRailTheme(world: LinkWorld): PathTheme {
  const rails = new RailMeshes(world);
  const slots = new SlotMeshes(world);
  return {
    object: new Group().add(rails.group, slots.group),
    apply(edit) {
      rails.apply(edit);
      slots.apply(edit);
    },
    cubeStyle: { maskOf: (cell) => slotMask(world, cell), patchShader: cutSlots },
  };
}
