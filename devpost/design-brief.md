---
status: approved
---

# Design brief: Room Mix

<!-- Filled in by plan-lens from the learner's interview. Use the learner's words. Mark any value they didn't choose as (default). -->

## The one spatial moment
A song you can walk around inside. Four glowing orbs float in your room, each looping one part of the same song — drums, bass, chords, melody. You pinch an orb, carry it, and let it go where you want: one near the window, one by the sofa. Then you walk. The parts you're close to get louder and the far ones fade, and you can hear which side each one is on. Your room is the mixer and walking is the fader.

## Why it belongs on glasses
- Uses: draws in the world; leaves your body free
- Why it's better than the phone or laptop version: the mix lives in your actual space, not on a screen. You place sound where you want it and change the mix by physically walking around — spatial audio and your own movement are the instrument. On a phone you'd be dragging sliders; here the room itself is the mixing board.

## Product or overlay
- Type: product — the virtual thing is the experience
- What the real version would sense: nothing
- Stand-in for the preview: none needed

## Where things live
- Where the user is looking during the main task: toward whichever orb they're placing or walking up to; at the start, down and slightly forward at the tray.
- Tray: a small tray about 70 cm in front of the user, a little below eye level (~15 cm below eye level) (default). Holds the four orbs in a row at start. Tray about 50 cm wide (default).
- Orbs (Drums, Bass, Chords, Melody): each ~10 cm wide, each a distinct bright color, spaced ~12 cm apart on the tray at start (default spacing). Once placed, an orb stays floating where it was let go.
- Gather button: one big button on the front of the tray, ~8 cm wide (default), easy pinch target.

## Hands and input
- Move an orb: pinch and drag, then release — the orb stays where you let go and keeps playing in time.
- Gather all: pinch the Gather button to bring all four orbs back to the tray.
- Nothing else.
- Targets are big and highlight when aimed at.
- Voice (if any): none.

## When things show
- Orbs: always visible. Each pulses with its own sound and gets brighter as the user gets near.
- Orb name (Drums / Bass / Chords / Melody): shows only while the user aims at that orb.
- Start hint — "Grab a sound, put it anywhere, then walk": shows at start, disappears after the first orb is placed.
- If an orb is out of view: its sound is what points the user to it (spatialized audio, left/right and near/far).

## Done criteria
Each one can be checked in Lens Studio's preview.
1. Four orbs sit on the tray and all four parts play together, in time (same tempo, key, and loop length).
2. The user can pinch an orb, move it, release it, and it stays there and keeps playing in time.
3. Walking toward an orb makes its part louder; walking away makes it fade.
4. Each orb pulses with its sound and shows its name when the user aims at it.
5. Pinching Gather brings all four orbs back to the tray.

## Out of scope
- Saving layouts between sessions.
- More than one song.
- Recording.
- Real surfaces (no table/wall/floor recognition — orbs float freely).

## Risks and open questions
- Musical style: lo-fi, mellow and warm. CLAD will generate four stems that share one tempo, key, and loop length.
- Exact distance falloff (how near is "loud," how far is "silent") is a feel value: full volume within ~50 cm, fading to near-silent by ~250 cm (default). Best tuned by walking around in the preview.
- "Feel" of walking the mix (how natural the fades feel while moving) is only fully provable on real glasses — label feel unproven.

## Build notes for CLAD
- Build for SPECS so it runs and can be demonstrated in Lens Studio's preview. No SPECS device is available.
- Use Spectacles Interaction Kit (SIK) and UI Kit for all interactions, so they work with the mouse in Interactive Preview and with LEAF.
- Build any stand-in exactly as described above, and keep it obvious in the scene.
- Use real-world scale in centimeters. Keep content inside the user's view during the main task.
- The display is additive: black renders as transparent. Don't rely on black or very dark content to be seen; keep text light and readable from where the user stands. The orbs should glow with bright, non-dark colors.
- Generate four looping audio stems (drums, bass, chords, melody) in a lo-fi, mellow, warm style that share the same tempo, key, and loop length so they always stay in sync. Play each from its orb as spatial audio with distance-based volume falloff.
- All four parts must keep playing through the whole loop. No arrangement sections where a part drops out — walking should be the only thing that changes the mix.
- If the built-in spatial audio falloff can't be heard in the Lens Studio preview, measure the distance from the camera to each orb in script and set that part's volume directly from that distance.
- Get the basic flow working first, then add detail.
- Write LEAF scenarios for each done criterion, run them in preview, and report which pass. Say which criteria have no test.
- Don't record, identify, or follow people.

## After the build: judge it
This part is for you, after CLAD finishes.

1. **Does it work?** Ask your agent which LEAF tests passed and which done criteria have no test.
2. **Walk around it.** Open the preview in Interactive Preview. Use WASD to move, Q and E to go down and up, and right-drag (or hold Shift) to look around. Clicking acts as a pinch. Stand where a user would and look at the task.
3. **Ask the three questions.**
   - Does it use what I'm looking at?
   - Does it put something in my space, where it belongs?
   - Does it free my hands or let me keep my eyes up?
   - Would it be just as good on a phone? If so, what would make it need the glasses?
4. **Check comfort.**
   - Everything I need is in view while I do the task. Nothing sits at the edges, behind me, or stuck to my face.
   - Every control is within reach of someone standing there.
   - Text reads easily from where I stand. No dark UI disappearing.
   - Things show when needed and get out of the way.
5. **Label what you know.** Write "logic proven" next to anything the tests and preview show working, and "feel unproven" next to anything only real glasses could tell you (comfort over time, real hand tracking, real recognition).
6. **Fix with design notes, not code.** Tell your agent what to change in design terms, for example: "Move the step card 15 cm lower and next to the pan. Make the Next button twice as big. Re-run the tests." If a fix takes under a minute, like nudging a panel, do it yourself in the scene.
7. **Submit.** Record a video under 3 minutes of your Lens in the preview, public on YouTube. Make your repo public with your Lens Studio project and this `devpost/` folder. Details are on the hackathon site: https://learn-specs.devpost.com/resources
