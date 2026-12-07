// CHANGE #4 — "Only MOVE orbs: translation ON (X/Y/Z), rotation OFF, scale OFF."
// Each orb's InteractableManipulation now has enableTranslation=true,
// enableRotation=false, enableScale=false.
//
// Runtime-observable surface (what a LEAF scenario can read):
//   - canTranslate() returns enableTranslation directly -> a CLEAN positive read
//     that translation is ON.
//   - enableXTranslation / enableYTranslation / enableZTranslation public getters
//     expose the per-axis translation flags -> assert all three ON.
//   - canRotate() / canScale() AND the authored flag with live interactor state, so
//     at REST (no active interactors) they return false regardless. We record them
//     (they must be false at rest, which is CONSISTENT with rotation/scale OFF) but
//     the definitive proof of the authored enableRotation=false / enableScale=false
//     is the author-time serialized read reported alongside this scenario.
//
// This scenario asserts: translation ON on all four (canTranslate + all 3 axes),
// and rotation/scale not active at rest on all four.

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {ORB_NAMES, orbManipulation} from "./RoomMixTestHelpers"

@component
export class RoomMixC10ManipFlagsScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)

    const lines: string[] = []
    for (const name of ORB_NAMES) {
      const m = orbManipulation(name)

      const canTranslate = m.canTranslate() as boolean
      const canRotate = m.canRotate() as boolean
      const canScale = m.canScale() as boolean
      const xT = m.enableXTranslation as boolean
      const yT = m.enableYTranslation as boolean
      const zT = m.enableZTranslation as boolean

      // Translation is ON (clean read of enableTranslation).
      expect(canTranslate).toBe(true)
      // All three translation axes are ON.
      expect(xT).toBe(true)
      expect(yT).toBe(true)
      expect(zT).toBe(true)
      // Rotation/scale are NOT active at rest (consistent with OFF authoring).
      expect(canRotate).toBe(false)
      expect(canScale).toBe(false)

      lines.push(
        `${name}: canTranslate=${canTranslate} xyzT=[${xT},${yT},${zT}] ` +
          `canRotate@rest=${canRotate} canScale@rest=${canScale}`,
      )
    }

    for (const l of lines) print(`[C10] ${l}`)
  }
}
