// Copyright 2026 Specs Inc.
// SPDX-License-Identifier: Apache-2.0

// RoomMixUI.ts — RoomMix experience UI.
//
// Additive-display doctrine for THIS experience: NO dark fills. On Specs the
// display is additive, so black renders transparent. Every surface is either a
// Frame's bright edge chrome (trayPanel) or light/bright TEXT (startHint,
// orbNameLabel) with no plate behind it. The one filled control is the Gather
// Button, which draws from the System3 theme (bright on hover) — no hand-set
// dark backgroundColor anywhere.
//
// Public API (the scripts step is promised these verbatim — never rename/resign):
//   showStartHint(): void
//   hideStartHint(): void
//   showOrbName(name: string): void
//   hideOrbName(): void
//   onGatherPressed: PublicApi<void>   // fires when the Gather button is pressed
//
// Added (non-breaking) for the follow-the-orb name label:
//   showOrbNameAt(name: string, worldPos: vec3): void  // show + place in world
//   positionOrbNameAt(worldPos: vec3): void            // per-frame reposition
//   billboardOrbName(cameraWorldPos: vec3): void        // face the user
//   isOrbNameVisible(): boolean
//
// Scene authoring: this module owns four authored surface roots under its host
// (trayPanel / gatherButton / startHint / orbNameLabel). panelRoot() adopts the
// bootstrap-authored child if present, else creates a fallback at the layout
// pose — so hand-tuned placement in the Hierarchy is never overwritten.

import Event, {PublicApi} from "InteractionKit.lspkg/Utils/Event"
import {Button} from "UIKit.lspkg/Scripts/Components/Button/Button"
import {Frame} from "UIKit.lspkg/Scripts/Components/Frame/Frame"
import {addContentToElement} from "UIKit.lspkg/Scripts/Components/Content/ElementContentFactory"
import {TextAlignment} from "UIKit.lspkg/Scripts/Components/Content/ElementContent"

import {
  UI_THEME,
  applyTheme,
  panelRoot,
  contentHost,
  dynamicText,
  makeFixedFrame,
  neutralizeFixedFrameInteraction,
  fitElementCollider,
  liftInZ,
  roleSize
} from "./UIKitHelpers"

// Bright light text for the additive display. White = boldest; this is the
// readable light-text tint the design calls for (no dark fills anywhere).
const LIGHT_TEXT: vec4 = new vec4(1.0, 1.0, 1.0, 1.0)

// Tray + control sizing (cm). Tray ~50cm wide; Gather button ~8cm pinch target.
const TRAY_WIDTH_CM = 50
const TRAY_HEIGHT_CM = 10
const GATHER_SIZE_CM = 8

// Fallback local poses (used ONLY if the bootstrap did not author the child).
// Host is placed in front of the camera by the bootstrap; these are offsets
// from that host. Lens cameras look down -Z, so the host itself sits at -Z.
const TRAY_POSE = new vec3(0, 0, 0)
const GATHER_POSE = new vec3(0, -6, 1.5) // mounted on the front face of the tray
const START_HINT_POSE = new vec3(0, 14, 0) // banner above the tray
const ORB_NAME_POSE = new vec3(0, 0, 0) // repositioned at runtime by the main script's target

@component
export class RoomMixUI extends BaseScriptComponent {
  // ── Public interaction event ───────────────────────────────────────────────
  private onGatherPressedEvent = new Event<void>()
  // The scripts step subscribes to this to bring all orbs home.
  public readonly onGatherPressed: PublicApi<void> = this.onGatherPressedEvent.publicApi()

  // ── Live handles resolved during build ──────────────────────────────────────
  private startHintRoot: SceneObject | null = null
  private orbNameRoot: SceneObject | null = null
  private orbNameText: Text | null = null
  private built = false

  onAwake(): void {
    // ThemeService only styles visuals created AFTER setTheme runs, and this is
    // a self-contained module (no scene ThemeManager guaranteed), so apply the
    // one theme here in onAwake before anything builds. Idempotent.
    applyTheme()
    // Build widgets in OnStart so Element/Frame auto-init lands in the same
    // frame and event wiring happens right after the components exist.
    this.createEvent("OnStartEvent").bind(() => this.build())
  }

  private build(): void {
    if (this.built) {
      return
    }
    this.built = true

    const host = this.getSceneObject()

    // ── Tray panel: a FIXED bright-edge Frame, no dark fill ────────────────────
    const trayRoot = panelRoot(host, "trayPanel", TRAY_POSE)
    this.depthSeparate(trayRoot, 0.1)
    const trayFrame = makeFixedFrame(trayRoot)
    trayFrame.onInitialized.add(() => {
      trayFrame.innerSize = new vec2(TRAY_WIDTH_CM, TRAY_HEIGHT_CM)
    })
    // The tray is a FIXED shelf — it needs NO interaction. Robustly neutralize its
    // Interactable + InteractionPlane (+ manip + collider child) so its surface can
    // never catch the pointer ray aimed at the coplanar orbs. Re-asserts past UIKit's
    // late re-enable. Frame chrome is untouched, so the bright tray edge still renders.
    neutralizeFixedFrameInteraction(this, trayRoot)

    // ── Gather button: ~8cm capsule pinch target with the replay icon ──────────
    const gatherRoot = panelRoot(host, "gatherButton", GATHER_POSE)
    this.depthSeparate(gatherRoot, 0.15)
    this.buildGatherButton(gatherRoot)

    // ── Start hint banner: light readable text, starts hidden until shown ──────
    this.startHintRoot = panelRoot(host, "startHint", START_HINT_POSE)
    this.depthSeparate(this.startHintRoot, 0.2)
    const hintContent = contentHost(this.startHintRoot, "HintContent")
    addContentToElement(hintContent, {
      text: "Grab a sound, put it anywhere, then walk",
      textSize: roleSize("Headline2"),
      sizeOverride: new vec2(TRAY_WIDTH_CM, 6),
      textAlignment: TextAlignment.Center
    })
    // Hidden by default — main script calls showStartHint() at launch.
    this.startHintRoot.enabled = false

    // ── Orb name label: small floating bright text, starts hidden ──────────────
    this.orbNameRoot = panelRoot(host, "orbNameLabel", ORB_NAME_POSE)
    this.depthSeparate(this.orbNameRoot, 0.25)
    const nameHost = contentHost(this.orbNameRoot, "OrbNameContent")
    // Raw dynamic Text: the label text changes at runtime (per orb) and needs an
    // explicit light color — ElementContent has no color setter in 4.0.
    this.orbNameText = dynamicText(nameHost, "Melody", "Subheadline", 24, 4, LIGHT_TEXT)
    this.orbNameRoot.enabled = false

    print("RoomMixUI: built (tray + gather + startHint[hidden] + orbNameLabel[hidden])")
  }

  private buildGatherButton(root: SceneObject): void {
    const btn = root.createComponent(Button.getTypeName()) as Button
    // Pre-init variant: Capsule + Prism reads as a bright filled pill on Specs.
    btn.setVariant({theme: UI_THEME, shape: "Capsule", style: "Prism"})
    btn.size = new vec3(GATHER_SIZE_CM, GATHER_SIZE_CM, 1)
    fitElementCollider(btn, GATHER_SIZE_CM, GATHER_SIZE_CM)
    btn.onInitialized.add(() => {
      btn.size = new vec3(GATHER_SIZE_CM, GATHER_SIZE_CM, 1)
      fitElementCollider(btn, GATHER_SIZE_CM, GATHER_SIZE_CM)
    })

    // Icon loaded INSIDE the lifecycle (never at module top level) from the
    // verified icon-step path. requireAsset returns any; typed as Texture.
    const replayIcon = requireAsset("../Icons/replay.png") as Texture

    // Companion-mode content on the button's own SceneObject: replay icon + label.
    const content = addContentToElement(root, {
      text: "Gather",
      textSize: roleSize("Button"),
      textAlignment: TextAlignment.Center,
      leadingIcon: replayIcon
    })
    content.leadingIconSize = GATHER_SIZE_CM * 0.4

    btn.onTriggerUp.add(() => this.onGatherPressedEvent.invoke())
  }

  // Canvas-backed depth separation (rule 2): one absolute +Z on each stacked
  // coplanar surface root so transparent surfaces never screen-door z-fight.
  private depthSeparate(root: SceneObject, zCm: number): void {
    liftInZ(root, zCm)
  }

  // ── Public API ───────────────────────────────────────────────────────────────

  public showStartHint(): void {
    if (this.startHintRoot) {
      this.startHintRoot.enabled = true
    }
  }

  public hideStartHint(): void {
    if (this.startHintRoot) {
      this.startHintRoot.enabled = false
    }
  }

  public showOrbName(name: string): void {
    if (this.orbNameText) {
      this.orbNameText.text = name
      this.orbNameText.textFill.color = LIGHT_TEXT
    }
    if (this.orbNameRoot) {
      this.orbNameRoot.enabled = true
    }
  }

  // Show the name AND place the label at a world position (above the aimed orb).
  // Non-breaking companion to showOrbName — RoomMixMain calls this with the orb's
  // world-space label anchor so the name appears on the orb, not back at the tray.
  public showOrbNameAt(name: string, worldPos: vec3): void {
    this.showOrbName(name)
    this.positionOrbNameAt(worldPos)
  }

  // Per-frame reposition of the label root in WORLD space. Safe to call every
  // frame while the orb is aimed/dragged so the label stays stuck to the orb.
  public positionOrbNameAt(worldPos: vec3): void {
    if (this.orbNameRoot) {
      this.orbNameRoot.getTransform().setWorldPosition(worldPos)
    }
  }

  // Billboard the label toward the user. Rotates the label root so its +Z (the
  // face the text reads from) points at the camera. Call each frame while visible.
  public billboardOrbName(cameraWorldPos: vec3): void {
    if (!this.orbNameRoot) {
      return
    }
    const t = this.orbNameRoot.getTransform()
    const labelPos = t.getWorldPosition()
    // World-space Text faces along its local +Z; make +Z point FROM the label
    // TOWARD the camera so the glyphs face the user.
    const toCam = cameraWorldPos.sub(labelPos)
    if (toCam.lengthSquared < 1e-6) {
      return
    }
    const rot = quat.lookAt(toCam.normalize(), vec3.up())
    t.setWorldRotation(rot)
  }

  public isOrbNameVisible(): boolean {
    return !!this.orbNameRoot && this.orbNameRoot.enabled
  }

  public hideOrbName(): void {
    if (this.orbNameRoot) {
      this.orbNameRoot.enabled = false
    }
  }
}
