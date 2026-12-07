// gen_music_stems.js — four phase-locked, gapless, 12.0s lo-fi stems.
// Shared grid: 80 BPM, A minor, 4 bars of 4/4 = 16 beats = exactly 12.0 s.
// Each stem is a SINGLE PART; all stems share the SAME pinned harmony
// (Am-F-C-G) so they stay in key and phase-lock when layered.
//
// Pinned seeds are INTENTIONAL here (not the usual variety mandate): the four
// stems must agree on the same tempo/key/progression/length to loop together.
// Seeds are logged so a liked set can be reproduced or re-pinned.

const path = require('path');
const ENGINE = path.join(require('os').homedir(), '.claude/plugins/cache/ls-extensions/ls-clad/1.1.0/skills/build-music/tools');
const m = require(ENGINE);

const OUT_DIR = path.join(__dirname, '..', 'Assets', 'GeneratedSFX');
const SR = 44100;

// ── Shared musical grid ─────────────────────────────────────────
const BPM = 80;
const BEATS_PER_BAR = 4;
const BARS = 4;                                  // 4 bars
const TOTAL_BEATS = BARS * BEATS_PER_BAR;        // 16 beats
const LOOP_SEC = TOTAL_BEATS * 60 / BPM;         // 16 * 0.75 = 12.0 s exactly
const LOOP_SAMPLES = Math.round(LOOP_SEC * SR);  // 529200
// Extra render tail so note decays complete; the tail is wrapped back into the
// loop head (not truncated) to make the seam seamless.
const TAIL_SEC = 4.0;
const RENDER_SEC = LOOP_SEC + TAIL_SEC;

// ── Pinned shared harmony: Am - F - C - G in A minor ─────────────
const HARMONY_SEED = 7;
const { chords, meta } = m.composeChords({
    genre: 'lofi-jazz',
    key: 'A3',
    scale: 'minor',
    progression: ['i', 'VI', 'III', 'VII'],   // Am F C G
    voicing: 'rootless7th',                    // jazzy, mid-focused, no low roots
    extension: '7',                            // 7th/9th color
    voice: 'electricPiano',
    seed: HARMONY_SEED,
});
console.log('HARMONY meta', JSON.stringify(meta));
console.log('HARMONY roots', chords.map(c => c.root).join(' '));
console.log('GRID bpm', BPM, 'loopSec', LOOP_SEC, 'loopSamples', LOOP_SAMPLES);

// ── Seamless-loop wrapper ───────────────────────────────────────
// The rendered buffer continues NATURALLY past LOOP_SAMPLES (release tails).
// We build the 12.0 s loop so that playing sample N-1 -> sample 0 is click-free:
//
//   * body  = src[XF .. LOOP_SAMPLES)                (untouched middle+end)
//   * head  = src[0 .. XF) crossfaded against src[LOOP_SAMPLES .. LOOP_SAMPLES+XF)
//
// src[LOOP_SAMPLES + i] is the natural continuation of the loop's own tail, so
// it is continuous with src[LOOP_SAMPLES-1] (= the loop's last sample). Fading
// the head FROM that continuation INTO the real src[i] makes sample 0 continue
// smoothly from sample N-1 while still arriving at the true downbeat by sample
// XF. The remaining long decay tail beyond XF is folded onto the head too, so
// nothing is abruptly truncated. Returns exactly LOOP_SAMPLES frames.
function wrapLoop(stereo) {
    const srcL = stereo.left, srcR = stereo.right;
    const N = LOOP_SAMPLES;
    const XF = Math.min(2048, Math.floor(N * 0.02)); // ~46 ms equal-power seam
    const L = new Float32Array(N);
    const R = new Float32Array(N);
    const get = (arr, i) => (i >= 0 && i < arr.length ? arr[i] : 0);

    // Body: the untouched middle + end of the loop.
    for (let i = XF; i < N; i++) {
        L[i] = get(srcL, i);
        R[i] = get(srcR, i);
    }
    // Head crossfade: continuation (fades out) -> real start (fades in).
    for (let i = 0; i < XF; i++) {
        const t = i / XF;                   // 0..1
        const wCont = Math.cos(t * Math.PI / 2); // natural tail continuation
        const wStart = Math.sin(t * Math.PI / 2); // real downbeat
        L[i] = get(srcL, N + i) * wCont + get(srcL, i) * wStart;
        R[i] = get(srcR, N + i) * wCont + get(srcR, i) * wStart;
    }
    // Fold any remaining decay tail beyond the crossfade region onto the body
    // head so it isn't lost (keeps the loop feeling continuous, not truncated).
    const overhang = srcL.length - (N + XF);
    for (let i = 0; i < overhang && (XF + i) < N; i++) {
        L[XF + i] += get(srcL, N + XF + i);
        R[XF + i] += get(srcR, N + XF + i);
    }
    return { left: L, right: R };
}

// ── A-weighted loudness measurement ─────────────────────────────
// Peak-normalization alone left the four stems at wildly different A-weighted
// loudness (drums ~13 dB under chords) AND let their sum clip at +3 dBFS. We
// instead LOUDNESS-MATCH: measure each stem's A-weighted RMS, apply a gain to
// hit a shared target, then clamp so the per-stem peak never exceeds a ceiling
// chosen so the four loudness-matched stems sum below full scale.
function aWeight(f) {
    const f2 = f * f;
    const num = 12194 * 12194 * f2 * f2;
    const den = (f2 + 20.6 * 20.6) *
        Math.sqrt((f2 + 107.7 * 107.7) * (f2 + 737.9 * 737.9)) *
        (f2 + 12194 * 12194);
    return (num / den) * Math.pow(10, 1.9997 / 20); // ~1.0 at 1 kHz
}
// A-weighted RMS of a stereo buffer, measured spectrally (mono mix), returned as
// a linear amplitude on the same scale as peak amplitude.
function aWeightedRms(stereo) {
    const srcL = stereo.left, srcR = stereo.right;
    let N = 1; while (N < srcL.length) N <<= 1;
    const re = new Float64Array(N), im = new Float64Array(N);
    for (let i = 0; i < srcL.length; i++) re[i] = 0.5 * (srcL[i] + srcR[i]);
    // iterative radix-2 FFT
    for (let i = 1, j = 0; i < N; i++) {
        let bit = N >> 1;
        for (; j & bit; bit >>= 1) j ^= bit;
        j ^= bit;
        if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
    }
    for (let len = 2; len <= N; len <<= 1) {
        const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
        for (let i = 0; i < N; i += len) {
            let cr = 1, ci = 0;
            for (let k = 0; k < len / 2; k++) {
                const ur = re[i + k], ui = im[i + k];
                const vr = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci;
                const vi = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr;
                re[i + k] = ur + vr; im[i + k] = ui + vi;
                re[i + k + len / 2] = ur - vr; im[i + k + len / 2] = ui - vi;
                const ncr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = ncr;
            }
        }
    }
    let eAw = 0;
    for (let k = 1; k < N / 2; k++) {
        const f = k * SR / N;
        const mag2 = re[k] * re[k] + im[k] * im[k];
        const a = aWeight(f);
        eAw += mag2 * a * a;
    }
    // Parseval: time-domain A-weighted RMS amplitude ~ sqrt(2*sum)/N.
    return Math.sqrt(2 * eAw) / N;
}
function peakOf(stereo) {
    let peak = 0;
    for (let i = 0; i < stereo.left.length; i++) {
        peak = Math.max(peak, Math.abs(stereo.left[i]), Math.abs(stereo.right[i]));
    }
    return peak;
}
function applyGain(stereo, g) {
    for (let i = 0; i < stereo.left.length; i++) { stereo.left[i] *= g; stereo.right[i] *= g; }
    return stereo;
}
// Loudness-match to `targetAwRms`, but never let the peak exceed `peakCeiling`.
// Returns the gain actually applied.
function loudnessMatch(stereo, targetAwRms, peakCeiling) {
    const aw = aWeightedRms(stereo);
    if (aw <= 1e-9) return 1;
    let g = targetAwRms / aw;
    const pk = peakOf(stereo);
    if (pk * g > peakCeiling) g = peakCeiling / pk; // clamp to protect the mix sum
    applyGain(stereo, g);
    return g;
}

function renderStem(tracks) {
    // No master glue/normalize here — we wrap + normalize ourselves afterwards so
    // the seam math operates on the raw buffer.
    return m.render(tracks, { bpm: BPM, duration: RENDER_SEC, master: { normalize: 'none' } });
}

// ── Mix targets ─────────────────────────────────────────────────
// Shared A-weighted loudness target: all four stems are matched to this so none
// dominates (A-weighted spread held to ~a couple dB). Set near the natural
// loudness of the mid-focused chords/melody so the drums come UP and the bass
// comes DOWN, instead of forcing everything to one stem's level.
const TARGET_AW_RMS = 0.035;
// Per-stem peak ceilings. The sum of four loudness-matched stems is dominated by
// their aligned transients; these ceilings are tuned (verified by the summing in
// measure_stems.js) so the volume-1.0 sum peak stays <= 0.95 full-scale. Drums
// keep the most headroom because the kick is a sharp isolated transient.
const PEAK_CEILING = {
    StemDrums: 0.80,
    StemBass: 0.56,
    StemChords: 0.38,
    StemMelody: 0.38,
};

// Transient-heavy stems (drums' kick crack, bass note attacks) have a large
// crest factor, so a plain peak clamp pins their loudness far below the others.
// A gentle tanh soft-limiter tames those isolated peaks first, dropping the
// crest factor so the loudness match can bring the stem up to the shared target
// without one spike blowing the ceiling. Pitched comp/melody are left untouched.
const SOFT_LIMIT = {
    // threshold (fraction of the pre-normalized peak), makeup
    StemDrums: 0.30,
    StemBass: 0.55,
};
function softLimitStereo(stereo, threshold) {
    const pk = peakOf(stereo) || 1;
    const thr = threshold * pk; // threshold relative to this stem's own peak
    m.softLimit(stereo.left, thr, 1.0);
    m.softLimit(stereo.right, thr, 1.0);
    return stereo;
}

const results = [];
function finish(name, rawStereo) {
    const wrapped = wrapLoop(rawStereo);
    if (SOFT_LIMIT[name] !== undefined) softLimitStereo(wrapped, SOFT_LIMIT[name]);
    const g = loudnessMatch(wrapped, TARGET_AW_RMS, PEAK_CEILING[name]);
    const file = path.join(OUT_DIR, name + '.wav');
    m.WavBuilder.write(wrapped, file);
    results.push({ name, file });
    console.log('WROTE', name, '-> gain', g.toFixed(3), 'peak', peakOf(wrapped).toFixed(3), '->', file);
}

// ════════════════════════════════════════════════════════════════
// Stem 1: StemDrums — DRUMS ONLY (no pitched content)
// ════════════════════════════════════════════════════════════════
{
    const drums = m.composeDrums({
        genre: 'lofi',          // swung boom-bap feel, light swing
        bars: BARS,
        energy: 0.72,           // was 0.42 — lifted so snare backbeat + hats keep their
                                // ghost notes and read clearly, not just the kick.
        fills: false,           // keep it a clean loop (no bar-4 fill that breaks the wrap)
        embellish: 0.2,
        seed: 1011,
    });
    console.log('DRUMS meta', JSON.stringify(drums.meta));
    // Previously a blanket LPF 7000 was forced onto EVERY lane, darkening the
    // snare/hat and leaving the stem 86% sub-120Hz (nearly inaudible on laptop/
    // glasses speakers). Now: only the KICK gets a gentle low-pass for vinyl
    // warmth; snare and hat keep their full mid/high content, and their gains are
    // lifted so the snare crack and hat shimmer carry real energy above 1 kHz.
    for (const t of drums) {
        t.opts = t.opts || {};
        t.opts.fx = t.opts.fx || {};
        t.opts.humanize = t.opts.humanize || {};
        if (t.voice === 'kick') {
            if (t.opts.fx.lpf === undefined || t.opts.fx.lpf > 5500) t.opts.fx.lpf = 5500;
            t.opts.fx.gain = 0.62;               // was 0.85 — pull the low kick back so the
                                                 // stem is not 86% sub-120Hz; makes room for
                                                 // the A-weighted snare/hat energy to dominate.
        } else if (t.voice === 'snare') {
            t.opts.fx.gain = 1.9;                // was 0.6 — strong backbeat crack (mid/high)
        } else if (t.voice === 'hat') {
            t.opts.fx.gain = 1.5;                // was 0.42 — clear hi-hat shimmer >1 kHz
        }
    }
    const raw = renderStem(drums);
    finish('StemDrums', raw);
}

// ════════════════════════════════════════════════════════════════
// Stem 2: StemBass — BASS ONLY (round, sparse, root motion A-F-C-G)
// ════════════════════════════════════════════════════════════════
{
    const bass = m.composeBass({
        chords,
        genre: 'lofi-jazz',
        style: 'root-fifth',    // simple, pocketed, sparse root motion
        bars: BARS,
        variation: 0.15,        // keep it simple/sparse
        seed: 2022,
    });
    // Was 'subBass' (pure sine, ALL energy <250 Hz) at gain 0.85 — too hot and
    // invisible on small speakers. 'synthBass' (two saws + sub sine + filter env)
    // carries upper harmonics so the pitch is audible on laptop/glasses speakers;
    // the LPF is opened from 260 -> 1200 Hz to let those harmonics through while
    // the stem still owns the low end under the others. Overall level is pulled
    // down by the loudness match (and a lower pre-gain) to free up headroom.
    const bassTrack = m.track('bass', 'synthBass', bass, {
        fx: { hpf: 40, lpf: 1200, reverb: null, gain: 0.55 },
        humanize: { timeJitter: 0.012, velJitter: 0.10 },
    });
    const raw = renderStem([bassTrack]);
    finish('StemBass', raw);
}

// ════════════════════════════════════════════════════════════════
// Stem 3: StemChords — CHORDS ONLY (soft Rhodes comp, mid-focused)
// ════════════════════════════════════════════════════════════════
{
    const compEvents = m.chordEvents(chords, {
        voice: 'electricPiano',
        bars: BARS,
        velocity: 62,
        stagger: 0.08,          // gentle swell, not a hard block chord
    });
    const compTrack = m.track('chords', 'electricPiano', compEvents, {
        fx: { hpf: 200, lpf: 3200, reverb: 'mediumRoom', gain: 0.55 },
        humanize: { groove: 'swing', swingAmount: 0.14, timeJitter: 0.014, velJitter: 0.12 },
    });
    const raw = renderStem([compTrack]);
    finish('StemChords', raw);
}

// ════════════════════════════════════════════════════════════════
// Stem 4: StemMelody — MELODY ONLY (sparse bell/music-box lead, high)
// ════════════════════════════════════════════════════════════════
{
    const melodyEvents = m.composeMelody({
        chords,
        bars: BARS,
        notesPerBar: 2,          // sparse, singable
        octaveShift: 1,          // floats above the chords
        contour: 'arch',
        scale: 'minor',
        scaleRoot: 'A4',         // one octave above the A3 key
        restProbability: 0.40,   // lots of rests / breath
        velocityStrong: 78,
        velocityWeak: 58,
        seed: 3033,
    });
    const melodyTrack = m.track('melody', 'musicBox', melodyEvents, {
        fx: { hpf: 500, lpf: 7000, reverb: 'largeHall', gain: 0.5 },
        humanize: { timeJitter: 0.016, velJitter: 0.12 },
    });
    const raw = renderStem([melodyTrack]);
    finish('StemMelody', raw);
}

console.log('DONE', JSON.stringify(results.map(r => r.name)));
