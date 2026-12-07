// CHANGE #6 — "L/R spatial audio: each stem spatialized + position (L/R panning)
// effect ON, engine distance attenuation OFF (script volume is the only distance
// fade), and an AudioListener added to the Camera."
//
// RoomMixOrbController.configureSpatialAudio sets, per stem AudioComponent:
//   spatialAudio.enabled = true
//   spatialAudio.positionEffect.enabled = true
//   spatialAudio.distanceEffect.enabled = false
// and the bootstrap added an AudioListenerComponent to the Camera.
//
// NOTE ON OBSERVABILITY: audible L/R panning itself is not script-observable from a
// LEAF scenario (no API returns a rendered stereo field). So this check verifies the
// SETTINGS that produce the panning — spatial ON, position ON, distance OFF on all
// four stems — plus the presence of the AudioListener the spatial mix requires.

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {ORB_NAMES, orbAudio, sceneHasAudioListener} from "./RoomMixTestHelpers"

@component
export class RoomMixC11SpatialAudioScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    // configureSpatialAudio runs in OnStartEvent via bindStem; give it a moment.
    await sleep(300)

    const lines: string[] = []
    for (const name of ORB_NAMES) {
      const audio = orbAudio(name)
      const sa = (audio as any).spatialAudio
      if (!sa) throw new Error(`${name}: AudioComponent.spatialAudio unavailable`)

      const spatialOn = sa.enabled as boolean
      const posOn = sa.positionEffect ? (sa.positionEffect.enabled as boolean) : false
      const distOff = sa.distanceEffect ? (sa.distanceEffect.enabled as boolean) : true

      // Spatial audio ON.
      expect(spatialOn).toBe(true)
      // Position (L/R panning) effect ON.
      expect(posOn).toBe(true)
      // Engine distance attenuation OFF (script volume is the only distance fade).
      expect(distOff).toBe(false)

      lines.push(`${name}: spatial=${spatialOn} position=${posOn} distanceEffect=${distOff}`)
    }

    // The AudioListener the spatial mix mixes against exists (added to the Camera).
    const hasListener = sceneHasAudioListener()
    expect(hasListener).toBe(true)

    for (const l of lines) print(`[C11] ${l}`)
    print(`[C11] audioListenerPresent=${hasListener}`)
  }
}
