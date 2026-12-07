// RoomMixMain.ts  (entry point)
// OWNS: lifecycle + @input validation; holds the four OrbController refs and their tray
//       home SceneObjects; starts the one shared transport (RoomMixAudioSync) with all four
//       stems so they are phase-locked; subscribes RoomMixUI.onGatherPressed to recall every
//       orb to its home slot; hides startHint after the first orb is placed; drives
//       orbNameLabel show/hide from whichever orb reports aim; plays grab/place/gather SFX.
// @input: orbControllers[], trayHomeSlots[], stemAudios[], roomMixUI, audioSync,
//         orbGrabSfx, orbPlaceSfx, gatherWhooshSfx, debugColliders.
// MUST NOT: author UI (no inline text component, no UIKit import) — text lives in RoomMixUI;
//           reach into siblings from onAwake (all cross-component wiring happens in OnStartEvent).

import { RoomMixUI } from "./RoomMixUI";
import { RoomMixOrbController } from "./RoomMixOrbController";
import { RoomMixAudioSync } from "./RoomMixAudioSync";
import { findCameraObject } from "./RoomMixSceneContracts";

@component
export class RoomMixMain extends BaseScriptComponent {
  // Flip ON to wireframe-render every ColliderComponent/BodyComponent in the scene.
  @input
  debugColliders: boolean = false;

  // The four per-orb controllers (order defines slot pairing with trayHomeSlots & stemAudios).
  @input
  orbControllers!: RoomMixOrbController[];

  // The four authored tray-home SceneObjects (bootstrap-placed), same order as orbControllers.
  @input
  trayHomeSlots!: SceneObject[];

  // The four looped stem AudioComponents, same order as orbControllers. Handed to the
  // transport to start them phase-locked, and to each orb so it can set volume per-frame.
  @input
  stemAudios!: AudioComponent[];

  // Shared transport/clock (its own ScriptComponent, wired by the bootstrap).
  @input
  audioSync!: RoomMixAudioSync;

  // UI view module (Hard Rule 3 — all text/panels live here).
  @input
  roomMixUI!: RoomMixUI;

  // One-shot SFX AudioComponents (bootstrap wires an AudioComponent + .wav onto each).
  @input
  orbGrabSfx!: AudioComponent;
  @input
  orbPlaceSfx!: AudioComponent;
  @input
  gatherWhooshSfx!: AudioComponent;

  private started = false;
  private startHintVisible = true;
  private aimedCount = 0; // how many orbs currently report aim (hover)
  // The orb currently aimed at (most recent hover-enter). The name label follows
  // it each frame and billboards toward the user while visible.
  private aimedOrb: RoomMixOrbController | null = null;
  // Camera transform for billboarding the floating name label (null if no camera).
  private camTransform: Transform | null = null;

  onAwake() {
    if (
      !this.orbControllers ||
      this.orbControllers.length === 0 ||
      !this.trayHomeSlots ||
      !this.stemAudios ||
      !this.audioSync ||
      !this.roomMixUI
    ) {
      print(
        "RoomMixMain: required @input not wired (orbControllers / trayHomeSlots / stemAudios / audioSync / roomMixUI). Check Phase B."
      );
      return;
    }

    // Sibling ScriptComponents may not have awoken yet — defer ALL cross-component
    // wiring to OnStartEvent (Essential Pattern #10 / Hard Rule 3).
    this.createEvent("OnStartEvent").bind(() => this.onStart());
    // Per-frame: keep the floating name label stuck to the aimed orb and facing
    // the user. LateUpdate so it runs after the orb's own manipulation moves it.
    this.createEvent("LateUpdateEvent").bind(() => this.onLateUpdate());

    if (this.debugColliders) {
      this.setColliderDebugAll(this.getSceneObject(), true);
    }
  }

  private onStart(): void {
    this.started = true;

    // Resolve the camera for billboarding the floating name label (guard null).
    const camObj = findCameraObject();
    this.camTransform = camObj ? camObj.getTransform() : null;

    // 1) Hand each orb its stem + the shared transport, and wire its callbacks.
    for (let i = 0; i < this.orbControllers.length; i++) {
      const orb = this.orbControllers[i];
      if (!orb) continue;
      if (i < this.stemAudios.length && this.stemAudios[i]) {
        orb.bindStem(this.stemAudios[i]);
      }
      orb.bindTransport(this.audioSync);
      orb.setCallbacks({
        onAim: (name: string, aimed: RoomMixOrbController) => this.onOrbAim(name, aimed),
        onUnaim: () => this.onOrbUnaim(),
        onGrab: () => this.onOrbGrab(),
        onPlace: () => this.onOrbPlace(),
      });
    }

    // 2) Start all four stem loops together so they are phase-locked from t0.
    this.audioSync.startTransport(this.stemAudios);

    // 3) Gather button -> recall every orb to its home slot (audio stays in time).
    this.roomMixUI.onGatherPressed.add(() => this.onGatherPressed());

    // 4) Opening presentation: show the start hint, keep the orb-name label hidden.
    this.roomMixUI.showStartHint();
    this.roomMixUI.hideOrbName();
    this.startHintVisible = true;
  }

  // ---- Aim (hover) -> orb name label ------------------------------------------------
  private onOrbAim(name: string, orb: RoomMixOrbController): void {
    if (!this.started) return;
    this.aimedCount++;
    // Track the aimed orb so the label can follow it; show the label AT the orb.
    this.aimedOrb = orb;
    this.roomMixUI.showOrbNameAt(name, orb.getLabelAnchorWorld());
    if (this.camTransform) {
      this.roomMixUI.billboardOrbName(this.camTransform.getWorldPosition());
    }
  }

  private onOrbUnaim(): void {
    if (!this.started) return;
    this.aimedCount = Math.max(0, this.aimedCount - 1);
    if (this.aimedCount === 0) {
      this.aimedOrb = null;
      this.roomMixUI.hideOrbName();
    }
  }

  // ---- Per-frame: the name label follows the aimed orb and faces the user -----------
  private onLateUpdate(): void {
    if (!this.started || !this.aimedOrb) return;
    if (!this.roomMixUI.isOrbNameVisible()) return;
    // Stay with the orb while it is dragged.
    this.roomMixUI.positionOrbNameAt(this.aimedOrb.getLabelAnchorWorld());
    // Face the user.
    if (this.camTransform) {
      this.roomMixUI.billboardOrbName(this.camTransform.getWorldPosition());
    }
  }

  // ---- Grab / place SFX + first-placement hint dismissal ----------------------------
  private onOrbGrab(): void {
    if (!this.started) return;
    if (this.orbGrabSfx) {
      this.orbGrabSfx.playbackMode = Audio.PlaybackMode.LowLatency;
      this.orbGrabSfx.play(1);
    }
  }

  private onOrbPlace(): void {
    if (!this.started) return;
    if (this.orbPlaceSfx) {
      this.orbPlaceSfx.playbackMode = Audio.PlaybackMode.LowLatency;
      this.orbPlaceSfx.play(1);
    }
    // Hide the start hint once the first orb has been placed.
    if (this.startHintVisible) {
      this.roomMixUI.hideStartHint();
      this.startHintVisible = false;
    }
  }

  // ---- Gather: recall every orb to its tray home transform --------------------------
  private onGatherPressed(): void {
    if (!this.started) return;
    if (this.gatherWhooshSfx) {
      this.gatherWhooshSfx.playbackMode = Audio.PlaybackMode.LowLatency;
      this.gatherWhooshSfx.play(1);
    }
    for (let i = 0; i < this.orbControllers.length; i++) {
      const orb = this.orbControllers[i];
      if (!orb) continue;
      if (i >= this.trayHomeSlots.length || !this.trayHomeSlots[i]) continue;
      const homeT = this.trayHomeSlots[i].getTransform();
      orb.recallToHome(homeT.getWorldPosition(), homeT.getWorldRotation());
    }
    // Loops were started in one tick and never drift, so this is a documented no-op
    // that honors the transport contract.
    this.audioSync.realign();
  }

  // ---- Debug collider walker (Hard Rule 6.7) ----------------------------------------
  private setColliderDebugAll(obj: SceneObject, enable: boolean): void {
    const c = obj.getComponent("Physics.ColliderComponent") as ColliderComponent | null;
    if (c) c.debugDrawEnabled = enable;
    const b = obj.getComponent("Physics.BodyComponent") as ColliderComponent | null;
    if (b) b.debugDrawEnabled = enable;
    for (let i = 0; i < obj.getChildrenCount(); i++) {
      this.setColliderDebugAll(obj.getChild(i), enable);
    }
  }
}
