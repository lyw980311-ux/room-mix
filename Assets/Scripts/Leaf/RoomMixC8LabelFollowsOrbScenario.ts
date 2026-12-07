// CHANGE #1 — "The name label FOLLOWS the orb wherever it is."
// RoomMixUI gained showOrbNameAt / positionOrbNameAt / billboardOrbName /
// isOrbNameVisible; RoomMixMain repositions + billboards the orbNameLabel above the
// AIMED orb every LateUpdate (at orb.getLabelAnchorWorld() = orb pos + 18cm up).
//
// Proof plan:
//   1. MOVE OrbDrums far from its tray home (across the room, near the camera so the
//      hover is reachable) and record its world position + its home world position.
//   2. Hover it and HOLD the hover (beginHover) so the aimed state persists and the
//      LateUpdate follower runs; wait a few frames for the follow to settle.
//   3. Assert the orbNameLabel is visible, and its WORLD position is:
//        (a) horizontally ON the moved orb (x/z within a small tolerance), and
//        (b) ~8-18cm ABOVE it (a positive Y offset in that band), and
//        (c) NOT back at the tray home (clearly far from the home anchor).
//   4. Release the hover and assert the label hides.

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {findInteractablesByName} from "Leaf.lspkg/Interactors/InteractableUtils"
import {RoomMixLeafInteractor} from "./RoomMixLeafInteractor"
import {
  cameraWorldPos,
  setWorldPos,
  worldPos,
  orbNameLabelWorldPos,
  orbNameLabelEnabled,
} from "./RoomMixTestHelpers"

@component
export class RoomMixC8LabelFollowsOrbScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)

    const interactor = new RoomMixLeafInteractor()

    // Record where HOME is, so we can prove the label did NOT stay at the tray.
    const home = worldPos("TrayHomeDrums")

    // MOVE OrbDrums well away from home, across the room but close to the camera so
    // the hover reach converges. Offset it clearly on X and bring it near in Z.
    const cam = cameraWorldPos()
    const moved = new vec3(cam.x + 45, cam.y - 5, cam.z - 40)
    setWorldPos("OrbDrums", moved)
    await sleep(300)
    const orbNow = worldPos("OrbDrums")

    // Sanity: the orb really is far from its tray home now.
    const orbFromHome = orbNow.distance(home)
    expect(orbFromHome).toBeGreaterThan(40)

    // Hover and HOLD so RoomMixMain's LateUpdate follower keeps repositioning the
    // label at orb + 18cm up. hover() would exit before we can sample.
    const orb = findInteractablesByName("OrbDrums", undefined, true)[0]
    if (!orb) throw new Error("OrbDrums Interactable not found")
    await interactor.beginHover(orb)
    await sleep(400) // several LateUpdates to settle the follow

    const labelVisible = orbNameLabelEnabled()
    expect(labelVisible).toBe(true)

    const labelPos = orbNameLabelWorldPos()

    // (a) Horizontally ON the moved orb (follows in X/Z).
    const horizOffset = Math.sqrt(
      (labelPos.x - orbNow.x) ** 2 + (labelPos.z - orbNow.z) ** 2,
    )
    expect(horizOffset).toBeLessThan(5) // sits over the orb, not drifted away

    // (b) ~8-18cm ABOVE the orb (positive Y band; anchor is +18cm up).
    const upOffset = labelPos.y - orbNow.y
    expect(upOffset).toBeGreaterThan(8)
    expect(upOffset).toBeLessThan(20)

    // (c) NOT at the tray home — the whole point of "follows the orb".
    const labelFromHome = labelPos.distance(home)
    expect(labelFromHome).toBeGreaterThan(40)
    // And the label is right next to the MOVED orb (not the home).
    const labelFromOrb = labelPos.distance(orbNow)
    expect(labelFromOrb).toBeLessThan(20)

    // Release -> label hides.
    await interactor.releaseHover()
    await sleep(400)
    const labelHiddenAfter = orbNameLabelEnabled()
    expect(labelHiddenAfter).toBe(false)

    print(
      `[C8] orbNow=(${orbNow.x.toFixed(1)},${orbNow.y.toFixed(1)},${orbNow.z.toFixed(1)}) ` +
        `home=(${home.x.toFixed(1)},${home.y.toFixed(1)},${home.z.toFixed(1)}) ` +
        `label=(${labelPos.x.toFixed(1)},${labelPos.y.toFixed(1)},${labelPos.z.toFixed(1)}) | ` +
        `horizOffset=${horizOffset.toFixed(2)}cm upOffset=${upOffset.toFixed(2)}cm ` +
        `labelFromHome=${labelFromHome.toFixed(1)}cm labelFromOrb=${labelFromOrb.toFixed(2)}cm ` +
        `visibleWhileAimed=${labelVisible} hiddenAfter=${labelHiddenAfter}`,
    )
  }
}
