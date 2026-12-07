// CRITERION 1 — "Four orbs on the tray, all four parts play together in time."
// At start the four orbs sit in a tray row (equal Y, same forward depth, evenly
// spaced in X), all four stem AudioComponents are playing, and every stem shares
// the same loop length (~12.0s). Asserts all four play simultaneously.
//
// CHANGE #3 (RoomMixRoot local z -> -30, orbs now at world z ~= -100): this
// criterion no longer hardcodes a z of -70 or a 12cm spacing — it READS the actual
// authored positions and asserts the ROW invariants (equal depth/height, evenly
// spaced, clearly in front of the user). It also asserts the row fits within the
// horizontal half-extent that stays inside ~33deg FOV at the measured depth.

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {ORB_NAMES, orbAudio, worldPos} from "./RoomMixTestHelpers"

// Orb mesh radius (cm). Orbs are authored ~10cm meshes grounded at the root, so the
// visible half-width out from the root center is ~5cm. Used only for the FOV extent.
const ORB_RADIUS_CM = 5
// Half of the ~33deg horizontal comfort cone the row must fit inside.
const HALF_FOV_DEG = 16.5

@component
export class RoomMixC1AllPlayScenario extends Scenario {
  async run(): Promise<void> {
    // Lens defers all wiring + transport start to OnStartEvent.
    await sleep(1500)

    // 1) All four orb SceneObjects exist and sit in the tray row — READ actual poses.
    const positions = ORB_NAMES.map((n) => worldPos(n))

    // Same forward depth and same height across the row (read, don't assume -70).
    const z0 = positions[0].z
    const y0 = positions[0].y
    for (let i = 0; i < positions.length; i++) {
      expect(positions[i].z).toBeCloseTo(z0, 0) // same row depth
      expect(positions[i].y).toBeCloseTo(y0, 0) // same row height
    }
    // The row is clearly IN FRONT of the user (camera looks down -Z). We don't fix
    // the number — just that it is well ahead (change #3 moved it deeper, to ~-100).
    expect(Math.abs(z0)).toBeGreaterThan(50)

    // 2) Row spacing is EVEN (read the actual gap; assert the gaps match each other
    //    rather than a hardcoded 12cm). Four orbs -> three equal neighbour gaps.
    const xs = positions.map((p) => p.x).sort((a, b) => a - b)
    const gaps: number[] = []
    for (let i = 1; i < xs.length; i++) gaps.push(xs[i] - xs[i - 1])
    const gap0 = gaps[0]
    expect(gap0).toBeGreaterThan(1) // genuinely spread, not stacked
    for (let i = 1; i < gaps.length; i++) {
      expect(gaps[i]).toBeCloseTo(gap0, 0) // evenly spaced
    }

    // 3) ROW FITS IN VIEW (change #3): the farthest orb edge stays inside the
    //    horizontal half-extent of the ~33deg comfort cone at the measured depth.
    //    halfExtent = |z| * tan(16.5deg). Assert max(|x|)+radius <= halfExtent.
    const depth = Math.abs(z0)
    const halfExtent = depth * Math.tan((HALF_FOV_DEG * Math.PI) / 180)
    const maxAbsX = Math.max(...positions.map((p) => Math.abs(p.x)))
    const rowEdge = maxAbsX + ORB_RADIUS_CM
    expect(rowEdge).toBeLessThan(halfExtent)

    // 4) All four stem AudioComponents are playing simultaneously.
    const audios = ORB_NAMES.map((n) => orbAudio(n))
    for (let i = 0; i < audios.length; i++) {
      expect(audios[i].isPlaying()).toBe(true)
    }

    // 5) Every stem shares the same loop length (~12.0s), i.e. phase-lockable.
    const durations = audios.map((a) => a.duration)
    for (let i = 0; i < durations.length; i++) {
      expect(durations[i]).toBeCloseTo(12.0, 0)
      expect(durations[i]).toBeCloseTo(durations[0], 1)
    }

    print(
      `[C1] playing=[${audios.map((a) => a.isPlaying()).join(",")}] ` +
        `durations=[${durations.map((d) => d.toFixed(2)).join(",")}] ` +
        `xs=[${xs.map((x) => x.toFixed(1)).join(",")}] gaps=[${gaps
          .map((g) => g.toFixed(1))
          .join(",")}] z0=${z0.toFixed(1)} y0=${y0.toFixed(1)} ` +
        `depth=${depth.toFixed(1)} rowEdge=${rowEdge.toFixed(1)} halfExtent=${halfExtent.toFixed(1)}`,
    )
  }
}
