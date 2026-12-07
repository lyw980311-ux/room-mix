// CHANGE #7 — "Each orb pulses with ITS OWN part's loudness (not a shared beat),
// and keeps a small pulse at any distance."
// Proof plan:
//   1. Stage THREE orbs NEAR the camera (Drums/Bass/Chords) and ONE orb FAR
//      (Melody, >200 cm away).
//   2. Sample the pulsed visual's local-scale X for all four orbs across ~2 s
//      (the object the controller actually scales: first RenderMeshVisual host).
//   3. Assert: (a) ALL four oscillate (amplitude > tiny epsilon),
//              (b) the four per-frame scale series DIFFER from each other
//                  (not identical frames) AND their peak timing differs — proving
//                  each orb follows its OWN part envelope, not a shared beat,
//              (c) the FAR orb still oscillates clearly ( > 0 ).
// Reports measured min/max/amplitude per orb and the pairwise frame correlation.

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {
  ORB_NAMES,
  cameraWorldPos,
  cameraDistanceTo,
  orbPulsedVisual,
  setWorldPos,
} from "./RoomMixTestHelpers"

function amp(xs: number[]): {min: number; max: number; amp: number} {
  const min = Math.min(...xs)
  const max = Math.max(...xs)
  return {min, max, amp: max - min}
}

// Pearson correlation of two equal-length series.
function corr(a: number[], b: number[]): number {
  const n = Math.min(a.length, b.length)
  let ma = 0
  let mb = 0
  for (let i = 0; i < n; i++) {
    ma += a[i]
    mb += b[i]
  }
  ma /= n
  mb /= n
  let num = 0
  let da = 0
  let db = 0
  for (let i = 0; i < n; i++) {
    const xa = a[i] - ma
    const xb = b[i] - mb
    num += xa * xb
    da += xa * xa
    db += xb * xb
  }
  const den = Math.sqrt(da * db)
  return den > 1e-12 ? num / den : 0
}

function argmax(xs: number[]): number {
  let bi = 0
  for (let i = 1; i < xs.length; i++) if (xs[i] > xs[bi]) bi = i
  return bi
}

@component
export class RoomMixC7PerPartPulseScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)

    const cam = cameraWorldPos()

    // Stage: three orbs NEAR (~30 cm), Melody FAR (~230 cm) — spread on X so
    // they don't overlap. FAR orb proves the distance floor keeps it pulsing.
    setWorldPos("OrbDrums", new vec3(cam.x - 20, cam.y, cam.z - 30))
    setWorldPos("OrbBass", new vec3(cam.x, cam.y, cam.z - 30))
    setWorldPos("OrbChords", new vec3(cam.x + 20, cam.y, cam.z - 30))
    setWorldPos("OrbMelody", new vec3(cam.x, cam.y, cam.z - 230)) // FAR (>200cm)
    await sleep(400)

    const distMelody = cameraDistanceTo("OrbMelody")
    expect(distMelody).toBeGreaterThan(200) // genuinely far

    const visuals = ORB_NAMES.map((n) => orbPulsedVisual(n).getTransform())
    const series: number[][] = ORB_NAMES.map(() => [])

    // ~2.4 s of samples at ~40 ms -> 60 frames. The 12 s loop advances ~0.2 of
    // its length in that window, so each part's envelope moves through distinct
    // loudness values and the peaks land at different frames per part.
    for (let f = 0; f < 60; f++) {
      for (let i = 0; i < visuals.length; i++) {
        series[i].push(visuals[i].getLocalScale().x)
      }
      await sleep(40)
    }

    const stats = series.map(amp)
    const peaks = series.map(argmax)

    // (a) ALL four oscillate.
    for (let i = 0; i < ORB_NAMES.length; i++) {
      expect(stats[i].amp).toBeGreaterThan(1e-4)
    }

    // (c) The FAR orb (Melody, index 3) still oscillates clearly.
    expect(stats[3].amp).toBeGreaterThan(1e-4)

    // (b) The four series are NOT identical — compare frame-by-frame. Any two
    // orbs on a shared beat would be ~perfectly correlated (corr ~1). Different
    // part envelopes give lower correlation and different peak frames.
    const cDB = corr(series[0], series[1])
    const cDC = corr(series[0], series[2])
    const cDM = corr(series[0], series[3])
    const cBC = corr(series[1], series[2])
    const cBM = corr(series[1], series[3])
    const cCM = corr(series[2], series[3])
    const maxCorr = Math.max(cDB, cDC, cDM, cBC, cBM, cCM)

    // A shared single beat would force correlation ~1.0 for every pair. Require
    // the tightest pair to be clearly below 1 -> the orbs are independent parts.
    expect(maxCorr).toBeLessThan(0.95)

    // Peaks of at least two parts land on different frames (independent timing).
    const distinctPeaks = new Set(peaks).size
    expect(distinctPeaks).toBeGreaterThan(1)

    const line = (i: number) =>
      `${ORB_NAMES[i]}: min=${stats[i].min.toFixed(4)} max=${stats[i].max.toFixed(
        4,
      )} amp=${stats[i].amp.toFixed(4)} peakFrame=${peaks[i]}`

    print(`[C7] ${line(0)}`)
    print(`[C7] ${line(1)}`)
    print(`[C7] ${line(2)}`)
    print(`[C7] ${line(3)} (FAR d=${distMelody.toFixed(0)}cm)`)
    print(
      `[C7] pairwise corr: D-B=${cDB.toFixed(2)} D-C=${cDC.toFixed(
        2,
      )} D-M=${cDM.toFixed(2)} B-C=${cBC.toFixed(2)} B-M=${cBM.toFixed(
        2,
      )} C-M=${cCM.toFixed(2)} | maxCorr=${maxCorr.toFixed(2)}`,
    )
    print(
      `[C7] RESULT allOscillate=true farOscillates=${(stats[3].amp > 1e-4).toString()} ` +
        `independent(maxCorr<0.95)=${(maxCorr < 0.95).toString()} distinctPeaks=${distinctPeaks}`,
    )
  }
}
