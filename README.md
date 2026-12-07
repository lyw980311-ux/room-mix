# Room Mix

A song you can walk around inside. A small Lens for SPECS, built for the Devpost hackathon "Learn AR with SPECS" (Round 2).

Four glowing orbs float in your room. Each one loops one part of the same song: drums, bass, chords, melody. Pinch an orb, carry it, and let it go where you want. Then walk. The parts you are close to get louder and the far ones fade. Your room is the mixer and walking is the fader. One Gather button brings all four orbs back to the tray.

## Try it in the Lens Studio preview

No glasses needed.

1. Open `LearnSpecsLens.esproj` in Lens Studio 5.25.1 and accept the LEAF plugin if asked.
2. Use the Interactive Preview, with the sound on.
3. Click and drag an orb to carry it. Release to leave it floating there.
4. Move with W A S D and Q / E. Walk toward an orb and its part gets louder. Walk away and it fades.
5. Aim at an orb to see its name (Drums, Bass, Chords, Melody).
6. Press Gather to bring all four back to the tray.

## What is in this repository

| Path | What it is |
|---|---|
| `devpost/design-brief.md` | The plan, written with the Devpost `plan-lens` skill before any building. |
| `Assets/Scripts/RoomMix*.ts` | The Lens logic. `RoomMixOrbController.ts` measures the distance from the camera to each orb every frame and sets that part's volume from it (full within 50 cm, near silent by 250 cm). `RoomMixAudioSync.ts` starts the four loops together. |
| `Assets/Scripts/Leaf/` | Five LEAF scenarios, one for each done criterion in the brief. |
| `Assets/GeneratedSFX/` | The four parts as 12-second loops (80 BPM, A minor) and three small interface sounds. All synthesized by script during the build. No samples. |
| `Assets/GeneratedMeshes/` | The four orbs. |
| `tempAssetGen/`, `.clad/tmp/` | The scripts that generated the sounds and the orb meshes. |

## Done criteria and tests

Each done criterion in the brief has a LEAF scenario that runs in the Lens Studio preview. All five pass.

| # | Done criterion | Result in preview |
|---|---|---|
| 1 | Four orbs sit on the tray and all four parts play together, in time | Pass. All four playing, every loop 12.0 s |
| 2 | Pinch, move, release: the orb stays there and keeps playing | Pass. 0.00 cm drift after release |
| 3 | Walking toward an orb makes its part louder, walking away makes it fade | Pass. Volume 0.25 at 200 cm, 1.00 at 30 cm, 0.15 at 220 cm |
| 4 | Each orb pulses with its sound and shows its name when aimed at | Pass |
| 5 | Gather brings all four orbs back to the tray | Pass. 0 cm from the tray positions |

Not proven without glasses: how natural the fades feel while really walking, and whether the Gather button is comfortable to reach with a real hand.

## How it was made

Planned with the Devpost Learn skill pack (`plan-lens`), then built by a coding agent (Claude Code) with Snap's CLAD plugin and the Lens Studio MCP, starting from the SPECS Base Template. The project was started and built during the submission period.
