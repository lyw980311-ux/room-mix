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

// Peak-normalize a {left,right} to a target ceiling (leaves headroom so the four
// stems sum without clipping).
function normalizeTo(stereo, ceiling) {
    let peak = 0;
    for (let i = 0; i < stereo.left.length; i++) {
        peak = Math.max(peak, Math.abs(stereo.left[i]), Math.abs(stereo.right[i]));
    }
    if (peak <= 1e-6) return stereo;
    const g = ceiling / peak;
    for (let i = 0; i < stereo.left.length; i++) {
        stereo.left[i] *= g;
        stereo.right[i] *= g;
    }
    return stereo;
}

function renderStem(tracks) {
    // No master glue/normalize here — we wrap + normalize ourselves afterwards so
    // the seam math operates on the raw buffer.
    return m.render(tracks, { bpm: BPM, duration: RENDER_SEC, master: { normalize: 'none' } });
}

const results = [];
function finish(name, rawStereo, ceiling) {
    const wrapped = wrapLoop(rawStereo);
    normalizeTo(wrapped, ceiling);
    const file = path.join(OUT_DIR, name + '.wav');
    m.WavBuilder.write(wrapped, file);
    results.push({ name, file });
    console.log('WROTE', name, '->', file);
}

// ════════════════════════════════════════════════════════════════
// Stem 1: StemDrums — DRUMS ONLY (no pitched content)
// ════════════════════════════════════════════════════════════════
{
    const drums = m.composeDrums({
        genre: 'lofi',          // swung boom-bap feel, light swing
        bars: BARS,
        energy: 0.42,           // laid-back, soft
        fills: false,           // keep it a clean loop (no bar-4 fill that breaks the wrap)
        embellish: 0.2,
        seed: 1011,
    });
    console.log('DRUMS meta', JSON.stringify(drums.meta));
    // Soften + add gentle vinyl warmth: roll off highs, keep kick low/tight.
    for (const t of drums) {
        t.opts = t.opts || {};
        t.opts.fx = t.opts.fx || {};
        if (t.opts.fx.lpf === undefined || t.opts.fx.lpf > 7000) t.opts.fx.lpf = 7000;
        t.opts.humanize = t.opts.humanize || {};
    }
    const raw = renderStem(drums);
    finish('StemDrums', raw, 0.70);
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
    const bassTrack = m.track('bass', 'subBass', bass, {
        fx: { hpf: 40, lpf: 260, reverb: null, gain: 0.85 },
        humanize: { timeJitter: 0.012, velJitter: 0.10 },
    });
    const raw = renderStem([bassTrack]);
    finish('StemBass', raw, 0.72);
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
    finish('StemChords', raw, 0.62);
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
    finish('StemMelody', raw, 0.58);
}

console.log('DONE', JSON.stringify(results.map(r => r.name)));
