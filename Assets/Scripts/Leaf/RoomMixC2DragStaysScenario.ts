// CRITERION 2 — "Pinch an orb, move it, release, it stays and keeps playing in time."
// Grabs OrbDrums with a simulated hand, drags it a clear distance, releases.
// Asserts its world position moved from launch, STAYS there after release (read
// again a few frames later), and its stem is still playing.

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {RoomMixLeafInteractor} from "./RoomMixLeafInteractor"
import {orbAudio, worldPos} from "./RoomMixTestHelpers"

@component
export class RoomMixC2DragStaysScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)

    const interactor = new RoomMixLeafInteractor()

    const before = worldPos("OrbDrums")

    // Grab OrbDrums and move it clearly up-and-right in world space, then release.
    await interactor.dragElement("OrbDrums", new vec3(20, 15, 10), 1500)

    // Position right after release.
    const afterRelease = worldPos("OrbDrums")

    // 1) It moved from its launch position (manipulation translated it).
    const moved = before.distance(afterRelease)
    expect(moved).toBeGreaterThan(5)

    // 2) It STAYS where released — re-read a few frames later (no surface snap-back).
    await sleep(800)
    const afterSettle = worldPos("OrbDrums")
    const drift = afterRelease.distance(afterSettle)
    expect(drift).toBeCloseTo(0, 0) // stays put (sub-cm)

    // 3) Its stem is still playing after the drag.
    const audio = orbAudio("OrbDrums")
    expect(audio.isPlaying()).toBe(true)

    print(
      `[C2] moved=${moved.toFixed(1)}cm drift=${drift.toFixed(2)}cm ` +
        `before=(${before.x.toFixed(1)},${before.y.toFixed(1)},${before.z.toFixed(1)}) ` +
        `after=(${afterSettle.x.toFixed(1)},${afterSettle.y.toFixed(1)},${afterSettle.z.toFixed(1)}) ` +
        `playing=${audio.isPlaying()}`,
    )
  }
}
