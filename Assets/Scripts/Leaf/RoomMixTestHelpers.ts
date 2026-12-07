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

/** The RenderMeshVisual the controller clones/colors on an orb (pulsed visual). */
export function orbRenderMeshVisual(orbName: string): RenderMeshVisual {
  const host = orbPulsedVisual(orbName)
  const rmv = host.getComponent("Component.RenderMeshVisual") as RenderMeshVisual
  if (!rmv) throw new Error(`No RenderMeshVisual on pulsed visual of "${orbName}"`)
  return rmv
}

/**
 * The orb's live material color as a vec4. The orb's OrbEmissive ShaderGraph tints
 * via `baseColorFactor` (NOT the PBR `emissive`/`baseColor`); the controller writes
 * the hue there every frame. Read that same port, falling back to the PBR names so
 * the helper still works if the material is ever swapped. Throws if none resolve.
 */
export function orbBaseColor(orbName: string): vec4 {
  const pass = orbRenderMeshVisual(orbName).mainMaterial.mainPass as any
  const candidates = ["baseColorFactor", "emissive", "baseColor"]
  for (const name of candidates) {
    try {
      const c = pass[name]
      if (c !== undefined && c !== null) {
        // SNAPSHOT into a fresh vec4. The pass color getter can return a live
        // reference the controller keeps mutating in place every frame; holding it
        // would make a "before" and "after" read compare equal. Copy the channels
        // out immediately so each call captures the value AT THAT MOMENT.
        return new vec4(c.r, c.g, c.b, c.a)
      }
    } catch (e) {
      // property not present on this pass — try the next
    }
  }
  throw new Error(`No readable color port (baseColorFactor/emissive/baseColor) on "${orbName}"`)
}

/**
 * The InteractableManipulation component on an orb SceneObject. Its enable flags are
 * authored @input fields (private in TS but plain properties at runtime), read via a
 * loose cast below.
 */
export function orbManipulation(orbName: string): any {
  const so = findSceneObjectByName(orbName)
  if (!so) throw new Error(`Scene object "${orbName}" not found`)
  // InteractableManipulation is a ScriptComponent; resolve by its exposed API surface.
  const scripts = so.getComponents("Component.ScriptComponent") as any[]
  for (const s of scripts) {
    // The manipulation component exposes canTranslate()/canRotate()/canScale().
    if (s && typeof s.canTranslate === "function" && typeof s.canScale === "function") {
      return s
    }
  }
  throw new Error(`InteractableManipulation not found on "${orbName}"`)
}

/** World position of the orbNameLabel root. */
export function orbNameLabelWorldPos(): vec3 {
  const so = findSceneObjectByName("orbNameLabel")
  if (!so) throw new Error("orbNameLabel not found")
  return so.getTransform().getWorldPosition()
}

/** Whether the orbNameLabel root is enabled (visible). */
export function orbNameLabelEnabled(): boolean {
  const so = findSceneObjectByName("orbNameLabel")
  if (!so) throw new Error("orbNameLabel not found")
  return so.enabled
}

/**
 * Whether a named ScriptComponent-class interaction component on a SceneObject is
 * enabled. IK's Interactable / InteractionPlane / InteractableManipulation are all
 * ScriptComponents; resolve the one whose runtime API surface matches `kind`, then
 * read its `.enabled` flag. Returns {found, enabled}. `found:false` means no such
 * component is present (treated by callers as "not interactive").
 */
export function interactionScriptEnabled(
  objName: string,
  kind: "Interactable" | "InteractionPlane" | "InteractableManipulation",
): {found: boolean; enabled: boolean} {
  const so = findSceneObjectByName(objName)
  if (!so) throw new Error(`Scene object "${objName}" not found`)
  const scripts = so.getComponents("Component.ScriptComponent") as any[]
  for (const s of scripts) {
    if (!s) continue
    let match = false
    if (kind === "InteractableManipulation") {
      // The manip exposes canTranslate()/canRotate()/canScale().
      match = typeof s.canTranslate === "function" && typeof s.canScale === "function"
    } else if (kind === "Interactable") {
      // Interactable exposes onHoverEnter/onTriggerStart event APIs and NOT the
      // manip's canTranslate(), and NOT the InteractionPlane's size options.
      match =
        !!s.onHoverEnter &&
        !!s.onTriggerStart &&
        typeof s.canTranslate !== "function" &&
        s.nearFieldExitDepth === undefined
    } else {
      // InteractionPlane exposes the near/far field depth options.
      match = s.nearFieldExitDepth !== undefined || s.farFieldZone !== undefined
    }
    if (match) {
      return {found: true, enabled: !!s.enabled}
    }
  }
  return {found: false, enabled: false}
}

/**
 * Cast a ray from `start` through `through` (continuing past it) and return the
 * FIRST-hit SceneObject's name (or null if no hit), using the Lens-runtime Physics
 * global probe (rayCastSync hits physics ColliderComponents — the same colliders
 * IK's legacy Preview path uses). The probe may not see IK-managed Interactable
 * colliders; callers must handle a null/absent result and fall back.
 */
export function firstRayHitName(start: vec3, through: vec3): {hit: boolean; name: string | null} {
  const probe = (Physics as any).createGlobalProbe()
  // Extend the ray well past the target so it reaches the orb AND anything behind.
  const dir = through.sub(start)
  const len = dir.length
  if (len < 1e-4) return {hit: false, name: null}
  const end = start.add(dir.uniformScale((len + 100) / len))
  const result = probe.rayCastSync(start, end)
  if (!result || !result.collider) return {hit: false, name: null}
  const so = result.collider.getSceneObject()
  return {hit: true, name: so ? so.name : null}
}

/** Find the camera SceneObject (same walk as the Lens) and report its AudioListener. */
export function cameraAudioListener(): Component | null {
  const count = global.scene.getRootObjectsCount()
  for (let i = 0; i < count; i++) {
    const camObj = findCameraIn(global.scene.getRootObject(i))
    if (camObj) {
      return camObj.getComponent("Component.AudioListenerComponent") as Component | null
    }
  }
  return null
}

/** Whether an AudioListenerComponent exists anywhere in the scene (listener present). */
export function sceneHasAudioListener(): boolean {
  const count = global.scene.getRootObjectsCount()
  for (let i = 0; i < count; i++) {
    if (findAudioListenerIn(global.scene.getRootObject(i))) return true
  }
  return false
}

function findAudioListenerIn(obj: SceneObject): SceneObject | null {
  if (!obj) return null
  const l = obj.getComponent("Component.AudioListenerComponent")
  if (l) return obj
  const n = obj.getChildrenCount()
  for (let i = 0; i < n; i++) {
    const f = findAudioListenerIn(obj.getChild(i))
    if (f) return f
  }
  return null
}
