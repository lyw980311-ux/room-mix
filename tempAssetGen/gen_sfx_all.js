const fs = require('fs');
const path = require('path');

const ENGINE = path.join(require('os').homedir(), '.claude/plugins/cache/ls-extensions/ls-clad/1.1.0/skills/build-sfx/tools');
const audio = require(ENGINE);

const PROJECT_ASSETS_SFX = path.join(__dirname, '..', 'Assets', 'GeneratedSFX');
fs.mkdirSync(PROJECT_ASSETS_SFX, { recursive: true });

const SR = audio.SAMPLE_RATE;

// --- OrbGrab: short soft warm pluck / pick-up cue, gentle rounded attack ---
function orbGrab() {
    // Warm mellow mallet body (low, soft) + a subtle FM sheen; rounded attack, short.
    const low = audio.synth_voices.bell(60, 0.26, 180, 300); // low warm mallet ~C4
    const mid = audio.synth_voices.bell(67, 0.22, 170, 300); // G4 soft overtone
    const out = new Float32Array(Math.floor(0.32 * SR));
    audio.addInto(out, low, 0, 0.75);
    audio.addInto(out, mid, Math.floor(0.012 * SR), 0.35);
    audio.fadeOut(out, 0.02);
    // Rounded, soft, warm: low-pass hard, gentle HPF, smallRoom warmth.
    const fx = audio.mix_bus.applyFx(out, { hpf: 120, lpf: 2600, reverb: 'smallRoom', gain: 0.85 });
    audio.removeDC(fx);
    return fx;
}

// --- OrbPlace: soft warm bloom / settle cue with a short tail ---
function orbPlace() {
    // A soft "bloom" = low mallet that blooms up slightly + warm settle ring with a tail.
    const base = audio.synth_voices.bell(55, 0.5, 220, 320);  // low warm root
    const fifth = audio.synth_voices.bell(62, 0.45, 200, 320); // gentle fifth, blooms in
    const out = new Float32Array(Math.floor(0.7 * SR));
    audio.addInto(out, base, 0, 0.7);
    audio.addInto(out, fifth, Math.floor(0.05 * SR), 0.4); // delayed bloom
    // Soft amp wobble for an alive, settling tail
    audio.humanize.ampWobble(out, 0.25, 0.06);
    audio.fadeOut(out, 0.08);
    const fx = audio.mix_bus.applyFx(out, { hpf: 110, lpf: 2400, reverb: 'mediumRoom', gain: 0.8 });
    audio.removeDC(fx);
    return fx;
}

// --- GatherWhoosh: gentle warm gathering swoosh, soft airy sweep ---
function gatherWhoosh() {
    // Soft airy filtered-noise sweep that converges (gathering): pink noise, filter rises then eases.
    const n = audio.whiteNoise(0.9, 0.45);
    audio.lowPassSweep(n, 500, 3200, 1.0, 'exponential'); // gentle, capped low for warmth
    audio.adsrExp(n, 0.12, 0.2, 0.6, 0.4, 2);
    audio.fadeIn(n, 0.08);
    audio.fadeOut(n, 0.12);
    // Warm airy sweep: keep it soft with lpf, plate reverb for air, panned center via width
    const fx = audio.mix_bus.applyFx(n, { hpf: 220, lpf: 3200, reverb: 'plate', gain: 0.6 });
    audio.removeDC(fx);
    return fx;
}

function finalize(buf, name) {
    audio.mix_bus.masterChain(buf, { normalize: 'peak' });
    const outPath = path.join(PROJECT_ASSETS_SFX, name + '.wav');
    audio.WavBuilder.write(buf, outPath);
    // Report peak + duration
    const chans = buf.left ? [buf.left, buf.right] : [buf];
    let peak = 0;
    let len = 0;
    for (const ch of chans) {
        len = Math.max(len, ch.length);
        for (let i = 0; i < ch.length; i++) {
            const a = Math.abs(ch[i]);
            if (a > peak) peak = a;
        }
    }
    const peakDb = peak > 0 ? (20 * Math.log10(peak)) : -Infinity;
    const dur = len / SR;
    console.log(JSON.stringify({ name, path: outPath, duration_s: +dur.toFixed(3), peak_db: +peakDb.toFixed(2) }));
}

finalize(orbGrab(), 'OrbGrab');
finalize(orbPlace(), 'OrbPlace');
finalize(gatherWhoosh(), 'GatherWhoosh');
