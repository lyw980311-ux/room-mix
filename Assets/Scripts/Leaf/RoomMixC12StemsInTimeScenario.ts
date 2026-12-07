// NEW CHECK A — "STEMS IN TIME."
// The four stems are 12.0s loops started together in one tick (RoomMixAudioSync.
// startTransport -> play(-1) on all four in the same frame), so they are phase-locked.
// After the lens has run ~20s, read the FOUR stem AudioComponents' playback positions
// in the SAME frame and report the largest pairwise difference — it should be tiny.
//
// AudioComponent.position (StudioLib: "The current playback time in seconds") is the
// per-component playback-position getter. Positions are compared CIRCULARLY modulo the
// 12.0s loop length so a wrap boundary (e.g. 11.99 vs 0.01) reads as ~0.02s apart, not
// ~11.98s. We also confirm all four are playing and share the same ~12.0s duration.

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {ORB_NAMES, orbAudio} from "./RoomMixTestHelpers"

const LOOP_SECONDS = 12.0

// Shortest distance between two positions on a circular loop of length L.
function circularDist(a: number, b: number, L: number): number {
  let d = Math.abs(a - b) % L
  if (d > L / 2) d = L - d
  return d
}

@component
export class RoomMixC12StemsInTimeScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)

    const audios = ORB_NAMES.map((n) => orbAudio(n))

    // All four are playing and share the same loop length — the in-time precondition.
    for (let i = 0; i < audios.length; i++) {
      expect(audios[i].isPlaying()).toBe(true)
      expect(audios[i].duration).toBeCloseTo(LOOP_SECONDS, 0)
    }

    // Let the lens run ~20s so the loops have advanced well past t0 (and wrapped once).
    await sleep(20000)

    // Read ALL FOUR positions in the SAME frame (one synchronous burst, no await
    // between reads) so the measurement is simultaneous.
    const positions = [
      audios[0].position,
      audios[1].position,
      audios[2].position,
      audios[3].position,
    ]

    // Largest pairwise circular difference across the four.
    let maxPairDiff = 0
    let worst = ""
    for (let i = 0; i < positions.length; i++) {
      for (let j = i + 1; j < positions.length; j++) {
        const d = circularDist(positions[i], positions[j], LOOP_SECONDS)
        if (d > maxPairDiff) {
          maxPairDiff = d
          worst = `${ORB_NAMES[i]}-${ORB_NAMES[j]}`
        }
      }
    }

    print(
      `[C12] positions(s)=[${positions.map((p) => p.toFixed(4)).join(", ")}] ` +
        `durations=[${audios.map((a) => a.duration.toFixed(2)).join(", ")}] ` +
        `playing=[${audios.map((a) => a.isPlaying()).join(",")}]`,
    )
    print(
      `[C12] largestPairwiseDiff=${(maxPairDiff * 1000).toFixed(1)}ms (pair ${worst}) ` +
        `after ~20s of playback`,
    )

    // Phase-locked loops started in one tick should differ by only a few frames of
    // jitter — well under a tenth of the loop. (12.0s loop -> 1.2s is a generous bound;
    // the real figure is reported above in ms.)
    expect(maxPairDiff).toBeLessThan(1.2)
  }
}
