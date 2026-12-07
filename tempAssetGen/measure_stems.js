// measure_stems.js — verification harness for the four looping music stems.
// Reports per-stem: duration, peak dBFS, RMS dBFS, A-weighted RMS dBFS (approx),
// and % energy in <120 Hz / 120 Hz-1 kHz / >1 kHz bands. Then the sum-of-four
// peak at playback volume 1.0, and each stem's loop-seam continuity.
const fs = require('fs');
const path = require('path');

const DIR = path.join(__dirname, '..', 'Assets', 'GeneratedSFX');
const NAMES = ['StemDrums', 'StemBass', 'StemChords', 'StemMelody'];
const SR = 44100;

// ── minimal WAV reader (16-bit PCM stereo) ──────────────────────
function readWav(file) {
    const buf = fs.readFileSync(file);
    // parse chunks
    let off = 12; // past 'RIFF'....'WAVE'
    let fmt = null, dataOff = 0, dataLen = 0;
    while (off + 8 <= buf.length) {
        const id = buf.toString('ascii', off, off + 4);
        const sz = buf.readUInt32LE(off + 4);
        if (id === 'fmt ') {
            fmt = {
                channels: buf.readUInt16LE(off + 10),
                rate: buf.readUInt32LE(off + 12),
                bits: buf.readUInt16LE(off + 22),
            };
        } else if (id === 'data') {
            dataOff = off + 8; dataLen = sz;
        }
        off += 8 + sz + (sz & 1);
    }
    const ch = fmt.channels, bytes = fmt.bits / 8;
    const frames = Math.floor(dataLen / (ch * bytes));
    const L = new Float32Array(frames), R = new Float32Array(frames);
    for (let i = 0; i < frames; i++) {
        const base = dataOff + i * ch * bytes;
        const l = buf.readInt16LE(base) / 32768;
        const r = ch > 1 ? buf.readInt16LE(base + bytes) / 32768 : l;
        L[i] = l; R[i] = r;
    }
    return { L, R, rate: fmt.rate, channels: ch, frames };
}

const db = v => 20 * Math.log10(Math.max(v, 1e-12));

// ── simple DFT-free band energy via Goertzel-ish FFT (radix-2) ──
function fftMag(sig) {
    // zero-pad to power of two, run iterative radix-2 FFT, return magnitude^2
    let n = 1; while (n < sig.length) n <<= 1;
    const re = new Float64Array(n), im = new Float64Array(n);
    for (let i = 0; i < sig.length; i++) re[i] = sig[i];
    // bit reversal
    for (let i = 1, j = 0; i < n; i++) {
        let bit = n >> 1;
        for (; j & bit; bit >>= 1) j ^= bit;
        j ^= bit;
        if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
    }
    for (let len = 2; len <= n; len <<= 1) {
        const ang = -2 * Math.PI / len;
        const wr = Math.cos(ang), wi = Math.sin(ang);
        for (let i = 0; i < n; i += len) {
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
    return { re, im, n };
}

// A-weighting curve (IEC 61672), magnitude (linear) at frequency f.
function aWeight(f) {
    const f2 = f * f;
    const num = 12194 * 12194 * f2 * f2;
    const den = (f2 + 20.6 * 20.6) *
        Math.sqrt((f2 + 107.7 * 107.7) * (f2 + 737.9 * 737.9)) *
        (f2 + 12194 * 12194);
    const ra = num / den;
    return ra * Math.pow(10, 1.9997 / 20); // +~2 dB normalization so ~1 at 1 kHz
}

function analyze(sig, rate) {
    // mono mix already passed in
    const { re, im, n } = fftMag(sig);
    const half = n / 2;
    let eLow = 0, eMid = 0, eHigh = 0, eTot = 0, eAw = 0;
    for (let k = 1; k < half; k++) {
        const f = k * rate / n;
        const mag2 = re[k] * re[k] + im[k] * im[k];
        eTot += mag2;
        if (f < 120) eLow += mag2;
        else if (f < 1000) eMid += mag2;
        else eHigh += mag2;
        const aw = aWeight(f);
        eAw += mag2 * aw * aw;
    }
    // A-weighted RMS: sqrt(sum A^2|X|^2) scaled back by signal length (Parseval)
    const awRms = Math.sqrt(eAw) / n * Math.sqrt(2); // relative scale
    return {
        pctLow: 100 * eLow / eTot,
        pctMid: 100 * eMid / eTot,
        pctHigh: 100 * eHigh / eTot,
        awRms,
    };
}

function statStem(name) {
    const w = readWav(path.join(DIR, name + '.wav'));
    const n = w.frames;
    const dur = n / w.rate;
    let peak = 0, sumSq = 0;
    const mono = new Float32Array(n);
    for (let i = 0; i < n; i++) {
        const l = w.L[i], r = w.R[i];
        peak = Math.max(peak, Math.abs(l), Math.abs(r));
        sumSq += (l * l + r * r);
        mono[i] = 0.5 * (l + r);
    }
    const rms = Math.sqrt(sumSq / (2 * n));
    const bands = analyze(mono, w.rate);
    // A-weighted RMS in dBFS-ish: compute directly in time? Use spectral approx:
    // convert awRms relative measure to dB; it's self-consistent across stems.
    const awRmsDb = db(bands.awRms);
    // seam continuity
    const stepAt = (arr, i) => Math.abs(arr[(i + 1) % n] - arr[i]);
    const wrapStep = Math.max(stepAt(w.L, n - 1), stepAt(w.R, n - 1));
    let maxNeighbor = 0;
    const neigh = [];
    for (let d = -6; d <= 6; d++) {
        if (d === 0) continue;
        const i = (n - 1 + d + n) % n;
        const s = Math.max(stepAt(w.L, i), stepAt(w.R, i));
        neigh.push(s);
        maxNeighbor = Math.max(maxNeighbor, s);
    }
    return {
        name, dur, peak, peakDb: db(peak), rms, rmsDb: db(rms),
        awRmsDb, bands, wrapStep, maxNeighbor, w,
    };
}

const stems = NAMES.map(statStem);

console.log('\n=== PER-STEM ===');
for (const s of stems) {
    console.log(
        `${s.name.padEnd(12)} dur=${s.dur.toFixed(3)}s ` +
        `peak=${s.peakDb.toFixed(2)}dBFS (${s.peak.toFixed(3)}) ` +
        `RMS=${s.rmsDb.toFixed(2)}dBFS ` +
        `A-wRMS=${s.awRmsDb.toFixed(2)}dB ` +
        `| <120Hz=${s.bands.pctLow.toFixed(1)}% ` +
        `120-1k=${s.bands.pctMid.toFixed(1)}% ` +
        `>1k=${s.bands.pctHigh.toFixed(1)}%`
    );
}

console.log('\n=== LOOP SEAM (last->first sample step vs neighbours) ===');
for (const s of stems) {
    const flag = s.wrapStep <= s.maxNeighbor * 1.5 + 0.005 ? 'OK (in-family)' : 'CLICK?';
    console.log(
        `${s.name.padEnd(12)} wrapStep=${s.wrapStep.toFixed(5)} ` +
        `maxNeighbourStep=${s.maxNeighbor.toFixed(5)}  ${flag}`
    );
}

console.log('\n=== SUM OF ALL FOUR @ volume 1.0 ===');
const minFrames = Math.min(...stems.map(s => s.w.frames));
let sumPeak = 0, sumSq = 0;
for (let i = 0; i < minFrames; i++) {
    let l = 0, r = 0;
    for (const s of stems) { l += s.w.L[i]; r += s.w.R[i]; }
    sumPeak = Math.max(sumPeak, Math.abs(l), Math.abs(r));
    sumSq += l * l + r * r;
}
const sumRms = Math.sqrt(sumSq / (2 * minFrames));
console.log(`SUM peak = ${sumPeak.toFixed(4)} full-scale (${db(sumPeak).toFixed(2)} dBFS)  ` +
    `${sumPeak < 1.0 ? 'BELOW 1.0 OK' : 'CLIPS!'}  target<=0.95`);
console.log(`SUM RMS  = ${sumRms.toFixed(4)} (${db(sumRms).toFixed(2)} dBFS)`);

console.log('\n=== A-WEIGHTED LOUDNESS SPREAD (match target) ===');
const aw = stems.map(s => s.awRmsDb);
const maxAw = Math.max(...aw), minAw = Math.min(...aw);
for (const s of stems) {
    console.log(`${s.name.padEnd(12)} A-wRMS=${s.awRmsDb.toFixed(2)}dB  (delta from loudest ${(s.awRmsDb - maxAw).toFixed(2)}dB)`);
}
console.log(`spread = ${(maxAw - minAw).toFixed(2)} dB`);
