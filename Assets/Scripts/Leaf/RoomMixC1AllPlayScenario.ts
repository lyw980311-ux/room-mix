// CRITERION 1 — "Four orbs on the tray, all four parts play together in time."
// At start the four orbs sit in a tray row (equal Y, ~70cm forward, ~12cm apart),
// all four stem AudioComponents are playing, and every stem shares the same loop
// length (~12.0s). Asserts all four play simultaneously.

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {ORB_NAMES, orbAudio, worldPos} from "./RoomMixTestHelpers"

@component
export class RoomMixC1AllPlayScenario extends Scenario {
  async run(): Promise<void> {
    // Lens defers all wiring + transport start to OnStartEvent.
    await sleep(1500)

    // 1) All four orb SceneObjects exist and sit in the tray row.
    const positions = ORB_NAMES.map((n) => worldPos(n))

    // Same forward depth (~70cm ahead, i.e. z around -70) and same height.
    const z0 = positions[0].z
    const y0 = positions[0].y
    for (let i = 0; i < positions.length; i++) {
      expect(positions[i].z).toBeCloseTo(z0, 0) // same row depth
      expect(positions[i].y).toBeCloseTo(y0, 0) // same row height
    }
    // Forward depth is roughly 70cm in front of the user.
    expect(Math.abs(z0)).toBeGreaterThan(50)

    // Sorted X spacing ~12cm between neighbours.
    const xs = positions.map((p) => p.x).sort((a, b) => a - b)
    for (let i = 1; i < xs.length; i++) {
      expect(xs[i] - xs[i - 1]).toBeCloseTo(12, 0)
    }

    // 2) All four stem AudioComponents are playing simultaneously.
    const audios = ORB_NAMES.map((n) => orbAudio(n))
    for (let i = 0; i < audios.length; i++) {
      expect(audios[i].isPlaying()).toBe(true)
    }

    // 3) Every stem shares the same loop length (~12.0s), i.e. phase-lockable.
    const durations = audios.map((a) => a.duration)
    for (let i = 0; i < durations.length; i++) {
      expect(durations[i]).toBeCloseTo(12.0, 0)
      expect(durations[i]).toBeCloseTo(durations[0], 1)
    }

    print(
      `[C1] playing=[${audios.map((a) => a.isPlaying()).join(",")}] ` +
        `durations=[${durations.map((d) => d.toFixed(2)).join(",")}] ` +
        `xs=[${xs.join(",")}] z0=${z0.toFixed(1)} y0=${y0.toFixed(1)}`,
    )
  }
}
