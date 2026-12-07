// RoomMixTestHelpers.ts
// Shared read helpers for the Room Mix LEAF scenarios. Pure observation — never
// mutates the Lens's own scripts. Resolves scene objects/components by the exact
// authored names confirmed via scene-graphql / runtime query.

import {findSceneObjectByName} from "Leaf.lspkg/Utils/common/Utils"

export const ORB_NAMES = ["OrbDrums", "OrbBass", "OrbChords", "OrbMelody"] as const
export const HOME_NAMES = [
  "TrayHomeDrums",
  "TrayHomeBass",
  "TrayHomeChords",
  "TrayHomeMelody",
] as const

/** The stem AudioComponent on an orb SceneObject. */
export function orbAudio(orbName: string): AudioComponent {
  const so = findSceneObjectByName(orbName)
  if (!so) throw new Error(`Scene object "${orbName}" not found`)
  const audio = so.getComponent("Component.AudioComponent") as AudioComponent
  if (!audio) throw new Error(`AudioComponent not found on "${orbName}"`)
  return audio
}

/** World position of a named scene object. */
export function worldPos(objName: string): vec3 {
  const so = findSceneObjectByName(objName)
  if (!so) throw new Error(`Scene object "${objName}" not found`)
  return so.getTransform().getWorldPosition()
}

/** Set world position of a named scene object (used to stage distance tests). */
export function setWorldPos(objName: string, p: vec3): void {
  const so = findSceneObjectByName(objName)
  if (!so) throw new Error(`Scene object "${objName}" not found`)
  so.getTransform().setWorldPosition(p)
}

/** The active perspective camera's world position (same lookup the Lens uses). */
export function cameraWorldPos(): vec3 {
  const count = global.scene.getRootObjectsCount()
  for (let i = 0; i < count; i++) {
    const found = findCameraIn(global.scene.getRootObject(i))
    if (found) return found.getTransform().getWorldPosition()
  }
  throw new Error("No camera found in scene")
}

function findCameraIn(obj: SceneObject): SceneObject | null {
  if (!obj) return null
  const cam = obj.getComponent("Component.Camera") as Camera | null
  if (cam) return obj
  const n = obj.getChildrenCount()
  for (let i = 0; i < n; i++) {
    const f = findCameraIn(obj.getChild(i))
    if (f) return f
  }
  return null
}

/** Distance (cm) between the camera and a named orb's world position. */
export function cameraDistanceTo(orbName: string): number {
  return cameraWorldPos().distance(worldPos(orbName))
}

/**
 * The SceneObject whose local scale the Lens actually pulses on the beat.
 * RoomMixOrbController scales `orbVisual.getSceneObject()`, where orbVisual is the
 * RenderMeshVisual inside the orb's GLB (e.g. OrbDrums > OrbDrumsMesh > Scene0 >
 * geometry_0). It is NOT the OrbDrumsMesh wrapper — that stays constant. This finds
 * the first RenderMeshVisual-bearing descendant under the orb root, matching the
 * object the controller mutates.
 */
export function orbPulsedVisual(orbName: string): SceneObject {
  const root = findSceneObjectByName(orbName)
  if (!root) throw new Error(`Scene object "${orbName}" not found`)
  const found = findRenderMeshVisualHost(root)
  if (!found) throw new Error(`No RenderMeshVisual descendant under "${orbName}"`)
  return found
}

function findRenderMeshVisualHost(obj: SceneObject): SceneObject | null {
  if (!obj) return null
  const rmv = obj.getComponent("Component.RenderMeshVisual")
  if (rmv) return obj
  const n = obj.getChildrenCount()
  for (let i = 0; i < n; i++) {
    const f = findRenderMeshVisualHost(obj.getChild(i))
    if (f) return f
  }
  return null
}
