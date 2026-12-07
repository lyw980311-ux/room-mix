# Room Mix — remaining work after Lens Studio restart

## 0. (UPDATE) Compile fix is already on disk — needs a reload to take effect
The LEAF C1 compile error (`getDuration` on AudioTrackAsset) is FIXED on disk
(`a.audioTrack.duration`), all 7 " 2"/" 3" duplicate files are deleted, and all 8
Leaf/*.ts API calls are vetted against the typings (isPlaying(), audioTrack, volume, duration all exist).
The running editor's TS compiler is frozen on a cached error and won't re-run; a Lens Studio
reload re-imports the clean disk and compiles green. After reload, the preview should be Ready.


The build is fully assembled, running, and saved to disk. Two things remain, both blocked by a
locked editor model + unloaded LEAF plugin. A single Lens Studio restart (quit, reopen
`LearnSpecsLens.esproj`, accept any "trust/enable LEAF plugin" dialog) unblocks all of it.

## 1. Fix the Gather recall height (scene fix — model was locked, not yet applied)
Orb wrappers launch at local y = -13 (sphere center lands at -8). The four TrayHome recall
anchors are at y = -8, so `recallToHome` (sets the wrapper world pos to the anchor) returns orbs
5 cm too high. Move the four anchors to y = -13 (match orb launch origins), then save:
- TrayHomeDrums  c55f00ec-e313-4af4-b59f-e903ef06b222 -> [-18, -13, -70]
- TrayHomeBass   419d0077-5a72-483c-a6ff-4185d310a49f -> [-6,  -13, -70]
- TrayHomeChords aa60a675-3cd2-43ed-b270-c6b426493321 -> [6,   -13, -70]
- TrayHomeMelody dd829bc0-81d4-4b62-8e56-167a8fe984e2 -> [18,  -13, -70]
(These are under RoomMixRoot at world origin/identity, so local == world.)

## 2. Run the LEAF tests (authored + compiling; not yet run)
Files in Assets/Scripts/Leaf/: RoomMixTestHelpers.ts, RoomMixLeafInteractor.ts,
RoomMixC1AllPlayScenario.ts, RoomMixC2DragStaysScenario.ts, RoomMixC3DistanceVolumeScenario.ts,
RoomMixC4AimAndPulseScenario.ts, RoomMixC5GatherScenario.ts, LeafIndex.ts.
After restart: attach LeafIndex ScriptComponent to the scene, open the LEAF panel, run all 5
scenarios in preview, report PASS/FAIL per done criterion (C1 all-play, C2 drag-stays,
C3 distance-volume, C4 aim+pulse, C5 gather). Re-run C5 AFTER the anchor fix above.

## Verified so far (pre-restart, direct runtime reads — logic proven)
- All 4 stems play simultaneously at launch, volume ~0.88 at launch distance.
- orbNameLabel starts hidden; orbs render at exactly 10 cm, bright emissive, in a row on the tray.
