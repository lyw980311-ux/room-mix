// RoomMixAudioSync.ts
// OWNS: the shared transport clock for the "Room Mix" experience. Starts the four
//       stem loops together (phase-locked) and exposes loop phase + a musical beat-pulse.
// @input: loopLengthSeconds: number = 12.0  (seconds; matches generated stem length)
// MUST NOT: access the scene graph (only operates on the AudioComponents passed in);
//           import any sibling RoomMix script EXCEPT constants from "./RoomMixSceneContracts".

import { AUDIO_DEFAULTS } from "./RoomMixSceneContracts";

@component
export class RoomMixAudioSync extends BaseScriptComponent {
    // Seconds per stem loop. Matches the generated stem length (4 bars @ 80 BPM = 12.0s).
    @input
    loopLengthSeconds: number = 12.0;

    private started: boolean = false;
    private startTime: number = 0;

    onAwake(): void {
        // Controller only — no scene graph access, no sibling calls here.
        // Guard the one tunable field; startTransport is driven externally by RoomMixMain.
        if (!(this.loopLengthSeconds > 0)) {
            print(
                "[RoomMixAudioSync] loopLengthSeconds must be > 0; falling back to AUDIO_DEFAULTS.loopLengthSeconds."
            );
            this.loopLengthSeconds = AUDIO_DEFAULTS.loopLengthSeconds;
        }
    }

    // Start all four stems in the same tick so they are phase-locked for the whole session.
    // Called once by RoomMixMain. OrbController owns per-orb volume, so volume is left as-is.
    startTransport(stems: AudioComponent[]): void {
        if (this.started) {
            // No-op on repeat: restarting would re-seek the loops and audibly glitch.
            return;
        }
        for (let i = 0; i < stems.length; i++) {
            const stem = stems[i];
            if (!stem) {
                continue;
            }
            stem.playbackMode = Audio.PlaybackMode.LowPower;
            // volume intentionally NOT set here — per-orb volume is owned by OrbController.
            stem.play(-1); // loop indefinitely
        }
        this.startTime = getTime();
        this.started = true;
    }

    // Documented soft hook called on recall. All four stems were started in the same tick
    // via play(-1), so they never drift — this is a deliberate NO-OP (no re-seek / restart).
    realign(): void {
        // No-op by design: the stems are already phase-locked; re-seeking would glitch.
    }

    // Current loop phase in [0,1). Returns 0 if the transport has not started.
    getPhase01(): number {
        if (!this.started) {
            return 0;
        }
        return ((getTime() - this.startTime) % this.loopLengthSeconds) / this.loopLengthSeconds;
    }

    // Shared transport time within the current loop, in SECONDS ([0, loopLengthSeconds)).
    // All four stems were started together via play(-1), so this single value indexes
    // every stem's baked loudness envelope. Returns 0 if the transport has not started.
    getLoopTime(): number {
        if (!this.started) {
            return 0;
        }
        return (getTime() - this.startTime) % this.loopLengthSeconds;
    }

    // A [0,1] musical pulse for scale-animation: sharp on each beat, decaying toward 0.
    // Returns 0 if the transport has not started.
    getBeatPulse(): number {
        if (!this.started) {
            return 0;
        }
        const beatPhase = (this.getPhase01() * AUDIO_DEFAULTS.beatsPerLoop) % 1;
        return Math.pow(1 - beatPhase, 2);
    }
}
