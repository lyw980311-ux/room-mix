// CRITERION 4 — "Each orb pulses with its sound and shows its name when aimed at."
// Aim/hover OrbDrums -> orbNameLabel becomes visible and its DynamicText == "Drums".
// Aim away -> label hides. Pulse: the orb visual's local scale is beat-driven
// (RoomMixOrbController.onUpdate: s = 1 + pulseAmount*pulse*nearness), so it only
// oscillates when the camera is near (nearness>0). We stage the orb close and
// sample OrbDrumsMesh local scale across frames to detect the oscillation.

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep, findSceneObjectByName} from "Leaf.lspkg/Utils/common/Utils"
import {findInteractablesByName} from "Leaf.lspkg/Interactors/InteractableUtils"
import {RoomMixLeafInteractor} from "./RoomMixLeafInteractor"
import {cameraWorldPos, setWorldPos, orbPulsedVisual} from "./RoomMixTestHelpers"

@component
export class RoomMixC4AimAndPulseScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)

    const interactor = new RoomMixLeafInteractor()

    const label = findSceneObjectByName("orbNameLabel")
    if (!label) throw new Error("orbNameLabel not found")
    const dynTextSO = findSceneObjectByName("DynamicText")
    if (!dynTextSO) throw new Error("DynamicText (orb name) not found")
    const dynText = dynTextSO.getComponent("Component.Text") as Text

    // Starts hidden.
    expect(label.enabled).toBe(false)

    // ---- Aim ON: hover OrbDrums -> label shows "Drums" --------------------------
    // Sample the label WHILE the hover is held. hover() enters, waits, then exits
    // before returning — so by the time it returns, onHoverExit has already fired
    // and the Lens has hidden the label again. Use beginHover/releaseHover so we
    // can observe the aimed state before releasing.
    const orb = findInteractablesByName("OrbDrums", undefined, true)[0]
    if (!orb) throw new Error("OrbDrums Interactable not found")
    await interactor.beginHover(orb)
    await sleep(300)

    const labelShownWhileAimed = label.enabled
    const nameWhileAimed = dynText.text
    expect(labelShownWhileAimed).toBe(true)
    expect(nameWhileAimed).toBe("Drums")

    // ---- Aim OFF: release hover -> label hides ---------------------------------
    await interactor.releaseHover()
    await sleep(400)
    const labelHiddenAfter = label.enabled
    expect(labelHiddenAfter).toBe(false)

    // ---- Pulse: sample the orb visual's local scale while near -----------------
    // Pulse is gated by nearness, so bring the orb close to the camera first.
    const cam = cameraWorldPos()
    setWorldPos("OrbDrums", new vec3(cam.x, cam.y, cam.z - 25))
    await sleep(400)

    // The Lens pulses the SceneObject that OWNS the orb's RenderMeshVisual
    // (OrbDrums > OrbDrumsMesh > Scene0 > geometry_0), NOT the OrbDrumsMesh
    // wrapper — that wrapper's scale stays constant. Sample the visual the
    // controller actually mutates.
    const visual = orbPulsedVisual("OrbDrums")
    const meshT = visual.getTransform()

    const samples: number[] = []
    for (let i = 0; i < 40; i++) {
      samples.push(meshT.getLocalScale().x)
      await sleep(40) // ~1.6s total — spans multiple beats (16 beats / 12s)
    }
    const minS = Math.min(...samples)
    const maxS = Math.max(...samples)
    const amplitude = maxS - minS

    // Scale oscillates (non-constant) when near — the beat pulse is observable.
    const pulseObserved = amplitude > 1e-4

    print(
      `[C4] aimName="${nameWhileAimed}" shownWhileAimed=${labelShownWhileAimed} ` +
        `hiddenAfter=${labelHiddenAfter} | ` +
        `scale min=${minS.toFixed(4)} max=${maxS.toFixed(4)} amp=${amplitude.toFixed(4)} ` +
        `pulseObserved=${pulseObserved}`,
    )

    expect(pulseObserved).toBe(true)
  }
}
