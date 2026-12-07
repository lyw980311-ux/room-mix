// RoomMixLeafInteractor.ts
// Shared LEAF interactor helpers for the Room Mix scenarios.
// Additive test code — does NOT modify the Lens's own scripts.

import {DefaultLeafInteractor} from "Leaf.lspkg/Interactors/interactor/DefaultLeafInteractor"
import {findInteractablesByName} from "Leaf.lspkg/Interactors/InteractableUtils"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {Interactable} from "InteractionKit.lspkg/Components/Interaction/Interactable/Interactable"

export class RoomMixLeafInteractor extends DefaultLeafInteractor {
  /**
   * Begin hovering a target and HOLD it (no auto-exit). Use with releaseHover()
   * to sample state WHILE the hover is active — unlike hover(), which enters,
   * waits, then exits before returning (so the hovered state is gone by the time
   * the caller samples it).
   */
  async beginHover(target: Interactable): Promise<void> {
    await this.enterHover(target)
  }

  /** Release a hover started with beginHover(), firing onHoverExit. */
  async releaseHover(): Promise<void> {
    await this.exitHover()
  }

  /** Pinch/trigger a named Interactable (e.g. the Gather button). */
  async tapButton(buttonName: string): Promise<void> {
    const button = findInteractablesByName(buttonName, undefined, true)[0]
    if (!button) {
      throw new Error(`Interactable "${buttonName}" not found or not enabled`)
    }
    await this.trigger(button)
    await sleep(300)
  }

  /** Grab a named draggable Interactable, move it by a world-space delta, release. */
  async dragElement(
    elementName: string,
    worldDelta: vec3,
    durationMs: number,
  ): Promise<void> {
    const element = findInteractablesByName(elementName, undefined, true)[0]
    if (!element) {
      throw new Error(`Interactable "${elementName}" not found or not enabled`)
    }
    await this.drag(element, worldDelta, durationMs)
    await sleep(300)
  }
}
