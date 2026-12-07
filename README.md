# Room Mix

A song you can walk around inside. A small Lens for SPECS, built for the Devpost hackathon "Learn AR with SPECS" (Round 2).

Four glowing orbs float in your room. Each one loops one part of the same song: drums, bass, chords, melody. Pinch an orb, carry it, and let it go where you want. Then walk. The parts you are close to get louder and the far ones fade, and each part is placed on the side its orb is on. Your room is the mixer and walking is the fader. One Gather button brings all four orbs back to the tray.

## Try it in the Lens Studio preview

No glasses needed.

1. Open `LearnSpecsLens.esproj` in Lens Studio 5.25.1 and accept the LEAF plugin if asked.
2. Use the Interactive Preview, with the sound on. Headphones make left and right easier to hear.
3. Click and drag an orb to carry it. Release to leave it floating there. Rest the pointer on the orb for a moment before you press: a very quick click may not register in the preview.
4. Move with W A S D (or the arrow keys) and Q / E. Walk toward an orb and its part gets louder. Walk away and it fades. If a non-Latin keyboard input source is active (for example a Korean IME), W A S D may not register — switch to an English/Latin input source, or use the arrow keys (left and right strafe).
5. Aim at an orb: it lights up and its name appears above it (Drums, Bass, Chords, Melody).
6. Press Gather to bring all four back to the tray.

## What is in this repository

| Path | What it is |
|---|---|
| `devpost/design-brief.md` | The plan, written with the Devpost `plan-lens` skill before any building. |
| `Assets/Scripts/RoomMix*.ts` | The Lens logic. `RoomMixOrbController.ts` measures the distance from the camera to each orb every frame and sets that part's volume from it (full within 50 cm, near silent by 250 cm), switches on left/right placement, and pulses each orb from its own part. `RoomMixAudioSync.ts` starts the four loops together. `RoomMixStemEnvelopes.ts` holds the loudness curve of each part for the pulse. |
| `Assets/Scripts/Leaf/` | Twelve LEAF scenarios: one for each done criterion in the brief, six added after a review of the first build, and one added after a pointer bug found while recording the demo. |
| `Assets/GeneratedSFX/` | The four parts as 12-second loops (80 BPM, A minor) and three small interface sounds. All synthesized by script during the build. No samples. |
| `Assets/GeneratedMeshes/` | The four orbs. |
| `tempAssetGen/`, `.clad/tmp/` | The scripts that generated and measured the sounds and generated the orb meshes. |

## Done criteria and tests

Every done criterion in the brief has a LEAF scenario that runs in the Lens Studio preview. All pass.

| # | Done criterion | Result in preview |
|---|---|---|
| 1 | Four orbs sit on the tray and all four parts play together, in time | Pass. All four playing, every loop 12.0 s |
| 2 | Pinch, move, release: the orb stays there and keeps playing | Pass. 0.00 cm drift after release |
| 3 | Walking toward an orb makes its part louder, walking away makes it fade | Pass. Volume 0.25 at 200 cm, 1.00 at 30 cm, 0.15 at 220 cm |
| 4 | Each orb pulses with its sound and shows its name when aimed at | Pass |
| 5 | Gather brings all four orbs back to the tray | Pass. 0 cm from the tray positions |

The first build passed these five but still differed from the brief in ways the tests did not look at. After a review, seven things were fixed and six checks were added. They pass too.

| Check | What it looks at |
|---|---|
| Per-part pulse | Each orb pulses from its own part's loudness, and still pulses from far away |
| Label follows the orb | The name appears above the aimed orb wherever it has been placed, and faces the user |
| Hues and hover | Four clearly different colours at every distance, and a highlight on the aimed orb |
| Move only | Orbs can be moved but not rotated or scaled |
| Left and right | Spatial placement is on for the four parts, and the engine's own distance fade is off so the script is the only fade |
| In time | The four loops report the same playback position in the same frame after about 20 seconds |

Recording the demo then showed something no test had caught: in the Interactive Preview the mouse could not grab an orb. The tests move the orbs by calling the interaction directly, so they never used the pointer. Two changes followed. The tray frame's own interaction is switched off so it cannot catch the pointer, and a twelfth scenario (`RoomMixC14RayHitsOrbFirstScenario`) checks that and casts a ray from the camera at each orb to see what it hits first. And each orb's hit box, which sat on the model's pivot at the base of the sphere and could cover the Gather button, now sits on the visible sphere (`moveHitVolumeOntoVisual` in `RoomMixOrbController.ts`).

Confirmed with the real mouse pointer in the Interactive Preview after those changes: all four orbs can be dragged, each name appears when its orb is aimed at, and Gather brings all four back. The demo video is that session.

Not re-run after the last change (the hit box): the twelve LEAF scenarios. All twelve passed in the run just before it.

Measured from the audio files: all four parts together at full volume peak at 0.92 of full scale, and the four parts sit within 2.6 dB of each other (A-weighted).

Not proven by a test: that left and right can be heard. The settings are checked, but the sound itself has to be judged by ear.

Not proven without glasses: how natural the fades and the placement feel while really walking.

## How it was made

Planned with the Devpost Learn skill pack (`plan-lens`), then built by a coding agent (Claude Code) with Snap's CLAD plugin and the Lens Studio MCP, starting from the SPECS Base Template. The project was started and built during the submission period.
