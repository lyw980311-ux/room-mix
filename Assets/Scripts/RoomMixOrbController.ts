// RoomMixOrbController.ts
// OWNS: per-orb runtime behavior — distance->volume falloff, near-brighten emissive,
//       beat-driven scale pulse of the orb visual, and IK hover/grab/place dispatch.
// @input: orbVisual, partName, fullVolumeDistanceCm, silenceDistanceCm, pulseAmount,
//         nearBrightenBoost, baseEmissiveColor (see decorators below).
// MUST NOT: touch sibling scripts in onAwake; subscribe to IK events in onAwake
//           (IK subscriptions bind ONLY in OnStartEvent); call play() on the stem
//           (the shared transport starts all stems phase-locked); import the AudioSync
//           class (received structurally via bindTransport); read sibling RoomMix files.

import { Interactable } from "InteractionKit.lspkg/Components/Interaction/Interactable/Interactable";
import { InteractableManipulation } from "InteractionKit.lspkg/Components/Interaction/InteractableManipulation/InteractableManipulation";
import { clamp01, findCameraObject } from "./RoomMixSceneContracts";

/** Callback bundle Main hands in via setCallbacks. */
interface OrbCallbacks {
  onAim: (name: string) => void;
  onUnaim: () => void;
  onGrab: () => void;
  onPlace: () => void;
}

const NO_OP_CALLBACKS: OrbCallbacks = {
  onAim: (_name: string) => {},
  onUnaim: () => {},
  onGrab: () => {},
  onPlace: () => {},
};

@component
export class RoomMixOrbController extends BaseScriptComponent {
  // The instantiated orb GLB's RenderMeshVisual (child). Its material is cloned for
  // per-instance emissive, and its SceneObject's local scale is pulsed with the beat.
  @input orbVisual!: RenderMeshVisual;
  // Human-readable part name shown while this orb is aimed at (e.g. "Drums").
  @input partName: string = "Orb";
  // At/below this camera distance (cm), stem volume = 1.0.
  @input fullVolumeDistanceCm: number = 50.0;
  // At/above this camera distance (cm), stem volume ~= 0.
  @input silenceDistanceCm: number = 250.0;
  // Scale pulse magnitude (fraction of base scale added on the beat).
  @input pulseAmount: number = 0.15;
  // Emissive multiplier at full nearness (1.0 = no boost at far, up to this at near).
  @input nearBrightenBoost: number = 1.5;
  // @input("vec4", "baseEmissiveColor")
  // @widget(new ColorWidget())
  // Base emissive color. Each orb overrides this in the Inspector.
  @input baseEmissiveColor: vec4 = new vec4(1, 0.7, 0.2, 1);

  // Per-instance cloned material (independent emissive).
  private clonedMat: Material | null = null;
  // Base local scale of the orb visual child, captured at awake.
  private baseVisualScale: vec3 = vec3.one();
  // Camera transform for distance measurement (null if no camera found).
  private camTransform: Transform | null = null;
  // The orb's looped stem (set by Main via bindStem). Volume driven per-frame.
  private stem: AudioComponent | null = null;
  // Shared transport, read for the beat pulse (set by Main via bindTransport).
  private transport: { getBeatPulse(): number } | null = null;
  // True once the user has released this orb away from home at least once.
  private placed: boolean = false;
  // Cached 0..1 nearness from the last distance evaluation.
  private nearness: number = 0;
  // Handlers from Main (default to no-ops until set).
  private callbacks: OrbCallbacks = NO_OP_CALLBACKS;

  onAwake(): void {
    if (!this.orbVisual) {
      print("RoomMixOrbController: orbVisual @input is missing — orb inert.");
      return;
    }

    // Cache the child visual's base local scale for the beat pulse (read-only in onAwake).
    this.baseVisualScale = this.orbVisual.getSceneObject().getTransform().getLocalScale();

    this.createEvent("OnStartEvent").bind(() => this.onStart());
    this.createEvent("UpdateEvent").bind(() => this.onUpdate());
  }

  private onStart(): void {
    // Clone the visual's material so this orb's emissive is independent. Done in
    // OnStartEvent (not onAwake) — onAwake is create/parent only; property writes belong here.
    const mat = this.orbVisual.mainMaterial.clone();
    this.orbVisual.mainMaterial = mat;
    this.clonedMat = mat;

    // Resolve the camera (guard null — skip distance logic if absent).
    const camObj = findCameraObject();
    if (camObj) {
      this.camTransform = camObj.getTransform();
    } else {
      print("RoomMixOrbController: no camera found — distance falloff disabled.");
    }

    // IK subscriptions bind ONLY here (OnStartEvent), never in onAwake.
    const so = this.getSceneObject();

    const interactable = so.getComponent(Interactable.getTypeName()) as Interactable;
    if (interactable) {
      interactable.onHoverEnter.add((_e) => {
        this.callbacks.onAim(this.partName);
      });
      interactable.onHoverExit.add((_e) => {
        this.callbacks.onUnaim();
      });
    } else {
      print("RoomMixOrbController: no Interactable on orb — hover disabled.");
    }

    const manip = so.getComponent(InteractableManipulation.getTypeName()) as InteractableManipulation;
    if (manip) {
      manip.onManipulationStart.add((_e) => {
        this.callbacks.onGrab();
      });
      manip.onManipulationEnd.add((_e) => {
        this.placed = true;
        this.callbacks.onPlace();
      });
    } else {
      print("RoomMixOrbController: no InteractableManipulation on orb — drag disabled.");
    }
  }

  private onUpdate(): void {
    // 1. Distance -> volume.
    let nearness = this.nearness;
    if (this.camTransform && this.stem) {
      const camPos = this.camTransform.getWorldPosition();
      const orbPos = this.getSceneObject().getTransform().getWorldPosition();
      const dist = camPos.distance(orbPos);
      const t = clamp01(
        (this.silenceDistanceCm - dist) /
          (this.silenceDistanceCm - this.fullVolumeDistanceCm)
      );
      this.stem.volume = t;
      nearness = t;
      this.nearness = t;
    }

    // 2. Emissive brighten with nearness.
    if (this.clonedMat) {
      const boost = 1 + (this.nearBrightenBoost - 1) * nearness;
      const base = this.baseEmissiveColor;
      const brightened = new vec4(base.r * boost, base.g * boost, base.b * boost, base.a);
      const pass = this.clonedMat.mainPass as any;
      if (pass.emissive !== undefined && pass.emissive !== null) {
        pass.emissive = brightened;
      } else {
        pass.baseColor = brightened;
      }
    }

    // 3. Beat-driven scale pulse of the orb visual child (never the collider root).
    const pulse = this.transport ? this.transport.getBeatPulse() : 0;
    const s = 1 + this.pulseAmount * pulse * nearness;
    const base = this.baseVisualScale;
    this.orbVisual
      .getSceneObject()
      .getTransform()
      .setLocalScale(new vec3(base.x * s, base.y * s, base.z * s));
  }

  // ===== Public API consumed by RoomMixMain (frozen) =====

  /** Store the orb's looped stem AudioComponent. Do NOT play() — the transport does. */
  bindStem(audio: AudioComponent): void {
    this.stem = audio;
  }

  /** Store the shared transport used to read the beat pulse for the scale pulse. */
  bindTransport(sync: { getBeatPulse(): number }): void {
    this.transport = sync;
  }

  /** Move this orb root back to its tray home transform and mark it un-placed. */
  recallToHome(homeWorldPosition: vec3, homeWorldRotation: quat): void {
    const t = this.getSceneObject().getTransform();
    t.setWorldPosition(homeWorldPosition);
    t.setWorldRotation(homeWorldRotation);
    this.placed = false;
    // Audio keeps playing — do not touch the stem here.
  }

  /** True once the user has released this orb away from home at least once. */
  isPlaced(): boolean {
    return this.placed;
  }

  /** The human-readable part name of this orb. */
  getPartName(): string {
    return this.partName;
  }

  /** Main passes hover/grab/place handlers; missing fields default to no-ops. */
  setCallbacks(cbs: {
    onAim: (name: string) => void;
    onUnaim: () => void;
    onGrab: () => void;
    onPlace: () => void;
  }): void {
    this.callbacks = {
      onAim: cbs && cbs.onAim ? cbs.onAim : NO_OP_CALLBACKS.onAim,
      onUnaim: cbs && cbs.onUnaim ? cbs.onUnaim : NO_OP_CALLBACKS.onUnaim,
      onGrab: cbs && cbs.onGrab ? cbs.onGrab : NO_OP_CALLBACKS.onGrab,
      onPlace: cbs && cbs.onPlace ? cbs.onPlace : NO_OP_CALLBACKS.onPlace,
    };
  }
}
