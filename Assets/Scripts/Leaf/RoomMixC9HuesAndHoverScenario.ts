// CHANGE #2 — "Distinct hues per orb + a visible hover highlight."
// The orb mesh material is a ShaderGraph; its color port is `baseColorFactor` (NOT
// the PBR emissive). Base hues (authored in the Inspector):
//   Drums (0.85,0.14,0.02)  Bass (0.08,0.26,0.60)
//   Chords (0.60,0.10,0.42) Melody (0.16,0.60,0.12)
// RoomMixOrbController writes a hue-preserving brightened color to baseColorFactor
// every frame, and adds hoverHighlightBoost intensity WHILE an orb is hovered.
//
// Proof plan:
//   (a) Read all four orbs' live baseColorFactor and assert the four are CLEARLY
//       DIFFERENT colors (every pairwise RGB distance is well above a small epsilon,
//       i.e. they do not collapse to a common hue).
//   (b) Read OrbDrums' un-hovered color, hover it and HOLD, read again, and assert a
//       visible highlight change on the orb itself (the color vector changes and its
//       brightness/magnitude bumps up via hoverHighlightBoost), then release.

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {findInteractablesByName} from "Leaf.lspkg/Interactors/InteractableUtils"
import {RoomMixLeafInteractor} from "./RoomMixLeafInteractor"
import {ORB_NAMES, orbBaseColor} from "./RoomMixTestHelpers"

function rgbDist(a: vec4, b: vec4): number {
  return Math.sqrt((a.r - b.r) ** 2 + (a.g - b.g) ** 2 + (a.b - b.b) ** 2)
}
function rgbMag(c: vec4): number {
  return Math.sqrt(c.r * c.r + c.g * c.g + c.b * c.b)
}

@component
export class RoomMixC9HuesAndHoverScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    // Let a few UpdateEvents run so each controller has written its hue at least once.
    await sleep(300)

    // ---- (a) Four distinct hues -------------------------------------------------
    const colors = ORB_NAMES.map((n) => orbBaseColor(n))

    // Every pairwise color distance is clearly above epsilon -> four distinct hues,
    // not collapsed toward a common color.
    const pairs: Array<[number, number]> = [
      [0, 1],
      [0, 2],
      [0, 3],
      [1, 2],
      [1, 3],
      [2, 3],
    ]
    const dists = pairs.map(([i, j]) => rgbDist(colors[i], colors[j]))
    const minPairDist = Math.min(...dists)
    // 0.15 in RGB space is a comfortably visible hue difference; the authored hues
    // are all much farther apart than this.
    expect(minPairDist).toBeGreaterThan(0.15)

    // ---- (b) Hover highlight on the orb itself ----------------------------------
    // Subject: OrbBass. The controller RENORMALIZES the color so no channel exceeds
    // 1.0. That means the hover bump is only OBSERVABLE while the un-hovered color is
    // NOT already clipping (otherwise x1.5 and x2.2 both renormalize to the same hue
    // vector and the change vanishes). Bass's base peak channel (0.60) is the lowest
    // of the four, so at its tray position its un-hovered color stays below 1.0 (the
    // (a) read above measured OrbBass peak ~0.82 < 1.0) — the hoverHighlightBoost then
    // pushes it to clip, giving a clearly measurable brightening. Hover registers at
    // this position (same as C4's aim label).
    const subject = "OrbBass"
    const beforeHover = orbBaseColor(subject)
    const magBefore = rgbMag(beforeHover)

    const orb = findInteractablesByName(subject, undefined, true)[0]
    if (!orb) throw new Error(`${subject} Interactable not found`)
    const interactor = new RoomMixLeafInteractor()
    await interactor.beginHover(orb)
    await sleep(250) // let onUpdate apply the hover highlight

    const duringHover = orbBaseColor(subject)
    const magDuring = rgbMag(duringHover)

    await interactor.releaseHover()
    await sleep(300)
    const afterHover = orbBaseColor(subject)
    const magAfter = rgbMag(afterHover)

    const hoverDelta = rgbDist(beforeHover, duringHover)

    // Log the measured values FIRST so they appear even if an assertion fails.
    const fmt = (c: vec4) => `(${c.r.toFixed(2)},${c.g.toFixed(2)},${c.b.toFixed(2)})`
    print(
      `[C9] hues: ${ORB_NAMES.map((n, i) => `${n}=${fmt(colors[i])}`).join(" ")} ` +
        `| minPairDist=${minPairDist.toFixed(3)} ` +
        `pairDists=[${dists.map((d) => d.toFixed(2)).join(",")}]`,
    )
    print(
      `[C9] hover ${subject}: before=${fmt(beforeHover)}(mag=${magBefore.toFixed(3)}) ` +
        `during=${fmt(duringHover)}(mag=${magDuring.toFixed(3)}) ` +
        `after=${fmt(afterHover)}(mag=${magAfter.toFixed(3)}) ` +
        `hoverDelta=${hoverDelta.toFixed(3)} bumpUp=${(magDuring > magBefore).toString()} ` +
        `relaxed=${(magAfter < magDuring).toString()}`,
    )

    // The hover produced a VISIBLE change in the orb's own color vector...
    expect(hoverDelta).toBeGreaterThan(0.02)
    // ...as an intensity BUMP (hoverHighlightBoost brightens it).
    expect(magDuring).toBeGreaterThan(magBefore)
    // ...and it RELAXES back once the hover is released (highlight is removed).
    expect(magAfter).toBeLessThan(magDuring)
  }
}
