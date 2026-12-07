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
import { InteractionManager } from "InteractionKit.lspkg/Core/InteractionManager/InteractionManager";
import { clamp01, findCameraObject } from "./RoomMixSceneContracts";
import { sampleStemEnvelope } from "./RoomMixStemEnvelopes";

/** Callback bundle Main hands in via setCallbacks. */
interface OrbCallbacks {
  // Fires on hover-enter. Carries the part name AND the orb that was aimed at so
  // Main can follow it with the floating name label.
  onAim: (name: string, orb: RoomMixOrbController) => void;
  onUnaim: () => void;
  onGrab: () => void;
  onPlace: () => void;
}

// Height (cm) above the orb root origin for the floating name label anchor:
// orb is 10 cm tall and grounded (root at its base) + ~8 cm clearance.
const ORB_LABEL_ANCHOR_UP_CM = 18;

const NO_OP_CALLBACKS: OrbCallbacks = {
  onAim: (_name: string, _orb: RoomMixOrbController) => {},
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
  // Scale pulse magnitude (fraction of base scale added at this part's loudest).
  // The orb pulses from its OWN baked stem-loudness envelope (per-part, not a shared
  // beat), sampled at the shared transport loop time.
  @input pulseAmount: number = 0.15;
  // Fraction of the pulse that survives at any distance. The pulse amplitude ramps
  // from (pulseFarFloor * pulseAmount) when far up to (1.0 * pulseAmount) when near,
  // so a far orb still visibly pulses with its part (never ~0) while near orbs pulse
  // a little stronger. Must be > 0.
  @input pulseFarFloor: number = 0.5;
  // Emissive multiplier at full nearness (1.0 = no boost at far, up to this at near).
  // Kept modest so near-distance brightening does not wash the hue toward white on
  // the additive Specs display — the four orbs must stay distinct near AND far.
  @input nearBrightenBoost: number = 1.15;
  // Extra emissive-intensity bump added WHILE this orb is hovered/aimed at. This
  // is the visible target highlight (distinct from the distance brighten): it adds
  // intensity on hover-enter and removes it on hover-exit, so a LEAF check can see
  // the mesh emissive change. Hue-preserving (never washes to white).
  @input hoverHighlightBoost: number = 0.7;
  // @input("vec4", "baseEmissiveColor")
  // @widget(new ColorWidget())
  // Base emissive color. Each orb overrides this in the Inspector. Defaults to a
  // warm red-orange with headroom below 1.0 so brightening never clips to white;
  // the four orbs are overridden to four far-apart hues in the Inspector.
  @input baseEmissiveColor: vec4 = new vec4(0.6, 0.2, 0.06, 1);

  // Per-instance cloned material (independent emissive).
  private clonedMat: Material | null = null;
  // Base local scale of the orb visual child, captured at awake.
  private baseVisualScale: vec3 = vec3.one();
  // Camera transform for distance measurement (null if no camera found).
  private camTransform: Transform | null = null;
  // The orb's looped stem (set by Main via bindStem). Volume driven per-frame.
  private stem: AudioComponent | null = null;
  // Shared transport, read for the loop time (set by Main via bindTransport). All
  // stems are phase-locked, so this one time indexes THIS orb's own part envelope.
  private transport: { getLoopTime(): number } | null = null;
  // True once the user has released this orb away from home at least once.
  private placed: boolean = false;
  // Cached 0..1 nearness from the last distance evaluation.
  private nearness: number = 0;
  // True while this orb is hovered/aimed at (drives the visible hover highlight).
  private hovered: boolean = false;
  // The cloned material's color-property name, resolved once at clone time. The
  // orb uses a ShaderGraph material (OrbEmissive.glsl) whose color port is
  // `baseColorFactor`, not the PBR `emissive`/`baseColor` — resolve it generically.
  private colorProp: string | null = null;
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

    // Resolve the material's color property ONCE. The orb's OrbEmissive ShaderGraph
    // exposes its tint as `baseColorFactor` (a vec4). Fall back to the standard PBR
    // names so the controller also works if the material is ever swapped.
    this.colorProp = this.resolveColorProp(mat);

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
      this.moveHitVolumeOntoVisual(interactable);
      interactable.onHoverEnter.add((_e) => {
        this.hovered = true;
        this.callbacks.onAim(this.partName, this);
      });
      interactable.onHoverExit.add((_e) => {
        this.hovered = false;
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

  /**
   * The orb GLBs are modelled with their pivot at the base (mesh y 0..10 cm), so the
   * visible sphere sits half its height ABOVE this root, while the root's authored
   * 10 cm Box collider is centred ON the root. A pointer could only catch the lower
   * half of the sphere plus the empty space under it, and that invisible box also
   * covered the Gather button whenever an orb sat just above it. Fix: give
   * Interaction Kit a box that matches the visible sphere (a child centred on the
   * mesh bounds) and switch the root box off. The root itself does not move, so tray
   * homes, distances and the label anchor are unchanged.
   */
  private moveHitVolumeOntoVisual(interactable: Interactable): void {
    const so = this.getSceneObject();
    const rootCollider = so.getComponent("Physics.ColliderComponent") as ColliderComponent;
    const mesh = this.orbVisual.mesh;
    if (!rootCollider || !mesh) {
      return;
    }
    // Mesh bounds -> world -> this root's local space. All 8 corners, so any
    // rotation on the visual is covered. Runs before the first beat pulse.
    const visualToWorld = this.orbVisual.getSceneObject().getTransform().getWorldTransform();
    const worldToRoot = so.getTransform().getInvertedWorldTransform();
    const a = mesh.aabbMin;
    const b = mesh.aabbMax;
    let lo = new vec3(Infinity, Infinity, Infinity);
    let hi = new vec3(-Infinity, -Infinity, -Infinity);
    for (let i = 0; i < 8; i++) {
      const corner = new vec3(i & 1 ? b.x : a.x, i & 2 ? b.y : a.y, i & 4 ? b.z : a.z);
      const p = worldToRoot.multiplyPoint(visualToWorld.multiplyPoint(corner));
      lo = vec3.min(lo, p);
      hi = vec3.max(hi, p);
    }

    const hitSo = global.scene.createSceneObject(so.name + "HitVolume");
    hitSo.setParent(so);
    hitSo.layer = so.layer;
    const hitT = hitSo.getTransform();
    hitT.setLocalPosition(lo.add(hi).uniformScale(0.5));
    hitT.setLocalRotation(quat.quatIdentity());
    hitT.setLocalScale(vec3.one());
    const hit = hitSo.createComponent("Physics.ColliderComponent") as ColliderComponent;
    const box = Shape.createBoxShape();
    box.size = hi.sub(lo);
    hit.shape = box;
    hit.fitVisual = false;
    hit.debugDrawEnabled = rootCollider.debugDrawEnabled;

    // Hand Interaction Kit the new box as this orb's only collider, then switch the
    // old root box off so it can no longer catch the ray under the sphere.
    interactable.colliders = [hit];
    InteractionManager.getInstance().notifyInteractableOptionsChanged(interactable);
    rootCollider.enabled = false;
    const c = hitT.getLocalPosition();
    print(
      `RoomMixOrbController: ${so.name} hit box moved onto the sphere ` +
        `(centre ${c.x.toFixed(1)},${c.y.toFixed(1)},${c.z.toFixed(1)} cm, ` +
        `size ${box.size.x.toFixed(1)} cm)`
    );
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

    // 2. Emissive brighten with nearness + hover highlight — HUE-PRESERVING.
    //    Multiplying RGB past 1.0 clips channels and washes far-apart hues toward
    //    a common pale yellow (amber and lime both -> white). Instead we scale the
    //    color by an intensity factor and then RENORMALIZE so the max channel caps
    //    at 1.0, which preserves the channel ratios (the hue) at every distance.
    //    The distance brighten and the hover highlight add into one intensity.
    if (this.clonedMat) {
      // Distance brighten: 1.0 far -> nearBrightenBoost near.
      let intensity = 1 + (this.nearBrightenBoost - 1) * nearness;
      // Hover highlight: a separate, additive intensity bump while aimed at. This
      // is the visible target highlight the brief asks for — observable on the
      // mesh emissive, distinct from the distance brighten.
      if (this.hovered) {
        intensity += this.hoverHighlightBoost;
      }
      const base = this.baseEmissiveColor;
      let r = base.r * intensity;
      let g = base.g * intensity;
      let b = base.b * intensity;
      // Renormalize to prevent clipping-to-white: if any channel exceeds 1.0,
      // scale all three down equally so ratios (hue) are preserved.
      const peak = Math.max(r, g, b);
      if (peak > 1.0) {
        const k = 1.0 / peak;
        r *= k;
        g *= k;
        b *= k;
      }
      const brightened = new vec4(r, g, b, base.a);
      this.writeEmissive(brightened);
    }

    // 3. Per-part scale pulse of the orb visual child (never the collider root).
    //    Each orb pulses from ITS OWN baked stem-loudness envelope (keyed by partName),
    //    sampled at the shared phase-locked transport loop time — so the four orbs
    //    pulse to their own parts, not a single shared beat.
    //    The amplitude keeps a floor at any distance: it ramps from pulseFarFloor
    //    (far) up to 1.0 (near) so a far orb still visibly pulses (never ~0), while
    //    near orbs pulse a little stronger. No nearness-zeroing multiplier.
    const loopTime = this.transport ? this.transport.getLoopTime() : 0;
    const partPulse = sampleStemEnvelope(this.partName, loopTime); // 0..1, this part's loudness
    const floor = this.pulseFarFloor > 0 ? this.pulseFarFloor : 0.5;
    const amplitude = this.pulseAmount * (floor + (1 - floor) * nearness);
    const s = 1 + amplitude * partPulse;
    const base = this.baseVisualScale;
    this.orbVisual
      .getSceneObject()
      .getTransform()
      .setLocalScale(new vec3(base.x * s, base.y * s, base.z * s));
  }

  /**
   * Resolve the material pass's color-property name. The orb's OrbEmissive
   * ShaderGraph exposes its tint as `baseColorFactor`; standard PBR materials use
   * `baseColor` or `emissive`. Returns the first that exists on the pass.
   */
  private resolveColorProp(mat: Material): string | null {
    const pass = mat.mainPass as any;
    const candidates = ["baseColorFactor", "emissive", "baseColor"];
    for (const name of candidates) {
      try {
        if (pass[name] !== undefined && pass[name] !== null) {
          return name;
        }
      } catch (e) {
        // ignore — property not present on this pass
      }
    }
    print("RoomMixOrbController: no known color property on material — hue disabled.");
    return null;
  }

  /** Write the brightened color to the resolved material color property. */
  private writeEmissive(color: vec4): void {
    if (!this.clonedMat || !this.colorProp) return;
    const pass = this.clonedMat.mainPass as any;
    pass[this.colorProp] = color;
    // The OrbEmissive ShaderGraph multiplies baseColorFactor by `mainColor` (a
    // white tint) for the emissive glow; leaving it white dilutes warm hues toward
    // yellow-white on the additive display. Tint it with the hue too so the glow
    // itself carries the color — keeping the four orbs distinct near AND far.
    try {
      if (pass.mainColor !== undefined && pass.mainColor !== null) {
        pass.mainColor = color;
      }
    } catch (e) {
      // mainColor not present on this material — baseColorFactor alone is fine.
    }
  }

  // ===== Public API consumed by RoomMixMain (frozen) =====

  /** Store the orb's looped stem AudioComponent. Do NOT play() — the transport does. */
  bindStem(audio: AudioComponent): void {
    this.stem = audio;
    this.configureSpatialAudio(audio);
  }

  /**
   * Enable spatialized (3D) audio so each stem is heard from the side its orb is
   * on, while keeping the SCRIPT-DRIVEN distance volume (this.stem.volume) as the
   * ONLY distance fade. We turn ON spatial + the position (L/R panning) effect and
   * explicitly DISABLE the engine distance attenuation so it never double-fades by
   * distance — RoomMixOrbController.onUpdate stays authoritative for near/far.
   * Runtime-API (StudioLib SpatialAudio) so it applies reliably every run.
   */
  private configureSpatialAudio(audio: AudioComponent): void {
    const sa = (audio as any).spatialAudio;
    if (!sa) {
      print("RoomMixOrbController: AudioComponent.spatialAudio unavailable — L/R spatial skipped.");
      return;
    }
    try {
      sa.enabled = true;
      // Position effect = directional L/R panning from the orb's world position.
      if (sa.positionEffect) {
        sa.positionEffect.enabled = true;
      }
      // Engine distance attenuation OFF — script volume is the only distance fade.
      if (sa.distanceEffect) {
        sa.distanceEffect.enabled = false;
      }
    } catch (e) {
      print("RoomMixOrbController: failed to configure spatial audio: " + e);
    }
  }

  /** Store the shared transport used to read the loop time for the per-part pulse. */
  bindTransport(sync: { getLoopTime(): number }): void {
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

  /** The orb root's current world position (used to follow it with the name label). */
  getWorldPosition(): vec3 {
    return this.getSceneObject().getTransform().getWorldPosition();
  }

  /**
   * World-space anchor for the floating name label: ~8 cm above the orb's top.
   * The orb mesh is 10 cm tall and grounded (min-Y = 0 at the root), so the top
   * sits ~10 cm above the root; +8 cm clearance -> ~18 cm above the root origin.
   */
  getLabelAnchorWorld(): vec3 {
    const p = this.getSceneObject().getTransform().getWorldPosition();
    return new vec3(p.x, p.y + ORB_LABEL_ANCHOR_UP_CM, p.z);
  }

  /** Main passes hover/grab/place handlers; missing fields default to no-ops. */
  setCallbacks(cbs: {
    onAim: (name: string, orb: RoomMixOrbController) => void;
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
