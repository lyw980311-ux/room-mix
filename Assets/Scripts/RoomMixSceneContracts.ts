// RoomMixSceneContracts.ts
// OWNS: stable names, generated asset paths, authored SceneObject contract names,
//       and small shared helpers (camera lookup) used across the RoomMix scripts.
// @input: none (pure constants + static helpers).
// MUST NOT: touch the scene except the read-only camera walk; hold mutable domain state;
//           import any sibling RoomMix script (this is the leaf module everyone imports).

/**
 * Asset paths are resolved relative to Assets/Scripts/ (where requireAsset runs),
 * so GeneratedMeshes/GeneratedSFX are one directory up.
 */
export const ASSET_PATHS = {
  // Orb meshes (10x10x10 cm, grounded min-Y=0, -Z forward) — informational;
  // orb visuals are instantiated by the bootstrap as authored children, not requireAsset'd here.
  orbDrumsMesh: "../GeneratedMeshes/OrbDrums.glb",
  orbBassMesh: "../GeneratedMeshes/OrbBass.glb",
  orbChordsMesh: "../GeneratedMeshes/OrbChords.glb",
  orbMelodyMesh: "../GeneratedMeshes/OrbMelody.glb",

  // Looped, phase-locked 12.0s music stems.
  stemDrums: "../GeneratedSFX/StemDrums.wav",
  stemBass: "../GeneratedSFX/StemBass.wav",
  stemChords: "../GeneratedSFX/StemChords.wav",
  stemMelody: "../GeneratedSFX/StemMelody.wav",

  // One-shot SFX.
  orbGrab: "../GeneratedSFX/OrbGrab.wav",
  orbPlace: "../GeneratedSFX/OrbPlace.wav",
  gatherWhoosh: "../GeneratedSFX/GatherWhoosh.wav",
} as const;

/** Authored SceneObject contract names the bootstrap creates / wires. */
export const SCENE_NAMES = {
  trayRoot: "TrayRoot",
  orbDrumsSlot: "OrbDrumsHome",
  orbBassSlot: "OrbBassHome",
  orbChordsSlot: "OrbChordsHome",
  orbMelodySlot: "OrbMelodyHome",
} as const;

/** Human-readable part names surfaced on orbNameLabel while an orb is aimed at. */
export const ORB_PART_NAMES = {
  drums: "Drums",
  bass: "Bass",
  chords: "Chords",
  melody: "Melody",
} as const;

/** Shared tuning defaults (authoritative source for @input defaults across orbs). */
export const AUDIO_DEFAULTS = {
  loopLengthSeconds: 12.0, // matches generated stem length (4 bars @ 80 BPM)
  beatsPerLoop: 16, // 4 bars x 4 beats @ 80 BPM — drives the shared scale-pulse LFO
} as const;

/**
 * Find the active perspective camera's SceneObject by walking the scene tree.
 * Zero-wire: every orb measures camera distance without a per-orb @input camera ref.
 * Returns null if no Camera component is found (caller guards and logs).
 */
export function findCameraObject(): SceneObject | null {
  const root = global.scene.getRootObject(0);
  if (!root) {
    // Fallback: scan all root objects.
    const count = global.scene.getRootObjectsCount();
    for (let i = 0; i < count; i++) {
      const found = findCameraInSubtree(global.scene.getRootObject(i));
      if (found) return found;
    }
    return null;
  }
  const count = global.scene.getRootObjectsCount();
  for (let i = 0; i < count; i++) {
    const found = findCameraInSubtree(global.scene.getRootObject(i));
    if (found) return found;
  }
  return null;
}

function findCameraInSubtree(obj: SceneObject): SceneObject | null {
  if (!obj) return null;
  const cam = obj.getComponent("Component.Camera") as Camera | null;
  if (cam) return obj;
  const n = obj.getChildrenCount();
  for (let i = 0; i < n; i++) {
    const found = findCameraInSubtree(obj.getChild(i));
    if (found) return found;
  }
  return null;
}

/** Clamp helper used by the distance->volume falloff. */
export function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}
