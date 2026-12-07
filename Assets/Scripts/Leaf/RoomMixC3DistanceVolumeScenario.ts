// CRITERION 3 — "Walking toward an orb makes its part louder; away fades it."
// Volume is script-driven each frame from camera-to-orb distance
// (RoomMixOrbController.onUpdate): full (~1.0) at <=50cm, ~0 by 250cm.
// We can't walk the simulated user, so we move the ORB relative to the live
// camera to produce the same distance changes, then read AudioComponent.volume.

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {
  cameraDistanceTo,
  cameraWorldPos,
  orbAudio,
  setWorldPos,
} from "./RoomMixTestHelpers"

@component
export class RoomMixC3DistanceVolumeScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)

    const audio = orbAudio("OrbDrums")
    const cam = cameraWorldPos()

    // Place the orb FAR (~200cm ahead of the camera along its look toward -Z).
    setWorldPos("OrbDrums", new vec3(cam.x, cam.y, cam.z - 200))
    await sleep(600) // let several UpdateEvents recompute volume
    const distFar1 = cameraDistanceTo("OrbDrums")
    const volFar1 = audio.volume

    // Place the orb NEAR (~30cm ahead — inside the full-volume radius of 50cm).
    setWorldPos("OrbDrums", new vec3(cam.x, cam.y, cam.z - 30))
    await sleep(600)
    const distNear = cameraDistanceTo("OrbDrums")
    const volNear = audio.volume

    // Place it FAR again to confirm the fade is reversible.
    setWorldPos("OrbDrums", new vec3(cam.x, cam.y, cam.z - 220))
    await sleep(600)
    const distFar2 = cameraDistanceTo("OrbDrums")
    const volFar2 = audio.volume

    // Sanity: the staged distances are what we intended.
    expect(distFar1).toBeGreaterThan(150)
    expect(distNear).toBeLessThan(50)
    expect(distFar2).toBeGreaterThan(150)

    // Near is clearly louder than far.
    expect(volNear).toBeGreaterThan(volFar1)
    // Near reaches (near) full volume.
    expect(volNear).toBeGreaterThan(0.9)
    // Far fades toward 0.
    expect(volFar2).toBeLessThan(0.4)
    // Moving away again drops volume back down (reversible).
    expect(volFar2).toBeLessThan(volNear)

    print(
      `[C3] far1 d=${distFar1.toFixed(0)}cm vol=${volFar1.toFixed(3)} | ` +
        `near d=${distNear.toFixed(0)}cm vol=${volNear.toFixed(3)} | ` +
        `far2 d=${distFar2.toFixed(0)}cm vol=${volFar2.toFixed(3)}`,
    )
  }
}
