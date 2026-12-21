import { describe, expect, it } from 'vitest';
import { ArticulatorController } from '../src/dsp/ArticulatorController';
import { ChoirEngine } from '../src/dsp/ChoirEngine';
import { ChoirVoice } from '../src/dsp/ChoirVoice';
import { ConsonantEngine } from '../src/dsp/ConsonantEngine';
import { FormantClarifier } from '../src/dsp/FormantClarifier';
import { Glottis } from '../src/dsp/Glottis';
import { HallReverb } from '../src/dsp/HallReverb';
import { VocalTract } from '../src/dsp/VocalTract';
import { DEFAULT_SAMPLE_RATE, PhonemeSpan, createDefaultTarget } from '../src/dsp/types';
import { PHONEME_TABLE } from '../src/sequencer/PhonemeTable';
import { compileChoirScore } from '../src/sequencer/ChoirScheduler';
import { DEMO_SONGS } from '../src/sequencer/demoSongs';

function computeFormantPeaks(
  tract: VocalTract,
  targetVowel:
    | 'IY' | 'IH' | 'EH' | 'AE' | 'AA' | 'AO' | 'UH' | 'UW' | 'AH' | 'ER'
    | 'YY' | 'OE' | 'UU' | 'OO' | 'EE' | 'OA' | 'SCH',
  tractLengthScale = 1.0,
): number[] {
  const sr = DEFAULT_SAMPLE_RATE;
  const dt = 1 / sr;
  const target = { ...PHONEME_TABLE[targetVowel].target, pitchHz: 120 };
  tract.reset(101);
  // Settle anatomy and feed unit impulse
  const N = 2048;
  const ir = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    ir[i] = tract.step(i === 0 ? 1.0 : 0.0, target, tractLengthScale, dt);
  }

  // Magnitude spectrum up to 3500 Hz via DFT bins
  const maxHz = 3500;
  const stepHz = 20;
  const mags: Array<{ freq: number; mag: number }> = [];
  for (let f = 180; f <= maxHz; f += stepHz) {
    let re = 0;
    let im = 0;
    const w = (2 * Math.PI * f) / sr;
    for (let n = 0; n < N; n++) {
      const win = 0.54 - 0.46 * Math.cos((2 * Math.PI * n) / (N - 1));
      const x = ir[n] * win;
      re += x * Math.cos(w * n);
      im -= x * Math.sin(w * n);
    }
    // Apply natural LF glottal spectral tilt (-6 dB/oct)
    mags.push({ freq: f, mag: Math.hypot(re, im) * (400 / f) });
  }

  // Standard descending-magnitude non-maximum suppression
  const localMax: Array<{ freq: number; mag: number }> = [];
  for (let i = 1; i < mags.length - 1; i++) {
    if (mags[i].mag > mags[i - 1].mag && mags[i].mag > mags[i + 1].mag) {
      localMax.push(mags[i]);
    }
  }
  localMax.sort((a, b) => b.mag - a.mag);

  const selected: number[] = [];
  for (const cand of localMax) {
    if (selected.every((f) => Math.abs(f - cand.freq) >= 220)) {
      selected.push(cand.freq);
      if (selected.length === 3) break;
    }
  }
  return selected.sort((a, b) => a - b);
}

describe('Glottis LF Source', () => {
  it('generates finite bounded LF pulses across pitch and tenseness ranges deterministically', () => {
    const g1 = new Glottis(DEFAULT_SAMPLE_RATE, 777);
    const g2 = new Glottis(DEFAULT_SAMPLE_RATE, 777);
    const dt = 1 / DEFAULT_SAMPLE_RATE;

    const pitches = [65, 110, 220, 440, 820];
    const tensenesses = [0.05, 0.35, 0.65, 0.95];

    for (const f0 of pitches) {
      for (const ten of tensenesses) {
        let maxAbs = 0;
        let nonFinite = 0;
        let mismatch = 0;
        for (let i = 0; i < 400; i++) {
          const s1 = g1.step(f0, ten, 1.0, dt);
          const s2 = g2.step(f0, ten, 1.0, dt);
          if (!Number.isFinite(s1)) nonFinite++;
          if (s1 !== s2) mismatch++;
          maxAbs = Math.max(maxAbs, Math.abs(s1));
        }
        expect(nonFinite).toBe(0);
        expect(mismatch).toBe(0);
        expect(maxAbs).toBeGreaterThan(0.01);
        expect(maxAbs).toBeLessThan(3.0);
      }
    }
  });

  it('engages vocal fry subharmonic modulation below 95 Hz', () => {
    const gLow = new Glottis(DEFAULT_SAMPLE_RATE, 42);
    const dt = 1 / DEFAULT_SAMPLE_RATE;
    const cyclePeaks: number[] = [];
    let currentPeak = 0;
    let prev = 0;
    for (let i = 0; i < 16000; i++) {
      const s = gLow.step(70, 0.68, 1.0, dt);
      currentPeak = Math.max(currentPeak, Math.abs(s));
      if (prev < -0.10 && s >= -0.10 && currentPeak > 0.05) {
        cyclePeaks.push(currentPeak);
        currentPeak = 0;
      }
      prev = s;
    }
    expect(cyclePeaks.length).toBeGreaterThan(8);
    // Alternating cycles should show audible amplitude modulation from fry
    const diffs = cyclePeaks.slice(1).map((p, idx) => Math.abs(p - cyclePeaks[idx]));
    const maxDiff = Math.max(...diffs);
    expect(maxDiff).toBeGreaterThan(0.02);
  });
});

describe('VocalTract 1D Digital Waveguide', () => {
  it('remains passive and impulse-stable without NaN or Inf', () => {
    const tract = new VocalTract(DEFAULT_SAMPLE_RATE, 100);
    const dt = 1 / DEFAULT_SAMPLE_RATE;
    const target = createDefaultTarget(146.83);
    target.voicing = 1.0;

    let earlyEnergy = 0;
    let lateEnergy = 0;
    let nonFinite = 0;
    for (let i = 0; i < 4800; i++) {
      const out = tract.step(i === 0 ? 1.0 : 0.0, target, 1.0, dt);
      if (!Number.isFinite(out)) nonFinite++;
      if (i < 600) earlyEnergy += out * out;
      if (i >= 4200) lateEnergy += out * out;
    }
    expect(nonFinite).toBe(0);
    expect(earlyEnergy).toBeGreaterThan(0.001);
    expect(lateEnergy).toBeLessThan(earlyEnergy * 0.02);
  });

  it('produces distinct vowel formant signatures for /IY/, /AA/, /UW/, /AE/, /AO/, and /ER/', () => {
    const tract = new VocalTract(DEFAULT_SAMPLE_RATE, 55);
    const peaksIY = computeFormantPeaks(tract, 'IY');
    const peaksAA = computeFormantPeaks(tract, 'AA');
    const peaksUW = computeFormantPeaks(tract, 'UW');
    const peaksAE = computeFormantPeaks(tract, 'AE');
    const peaksAO = computeFormantPeaks(tract, 'AO');
    const peaksER = computeFormantPeaks(tract, 'ER');

    expect(peaksIY.length).toBeGreaterThanOrEqual(2);
    expect(peaksAA.length).toBeGreaterThanOrEqual(2);
    expect(peaksUW.length).toBeGreaterThanOrEqual(2);
    expect(peaksAE.length).toBeGreaterThanOrEqual(2);
    expect(peaksAO.length).toBeGreaterThanOrEqual(2);
    expect(peaksER.length).toBeGreaterThanOrEqual(3);

    // /AA/ has noticeably higher F1 than /IY/ and /UW/
    expect(peaksAA[0]).toBeGreaterThan(peaksIY[0] + 250);
    expect(peaksAA[0]).toBeGreaterThan(peaksUW[0] + 250);

    // /IY/ has much higher F2 than /UW/ and /AA/
    expect(peaksIY[1]).toBeGreaterThan(peaksUW[1] + 900);
    expect(peaksIY[1]).toBeGreaterThan(peaksAA[1] + 700);

    // /AE/ has higher F2 than /AA/, and /AO/ has lower F2 than /AE/
    expect(peaksAE[1]).toBeGreaterThan(peaksAA[1] + 350);
    expect(peaksAO[1]).toBeLessThan(peaksAE[1] - 400);

    // /ER/ exhibits characteristic low rhotic F3 (< 2000 Hz)
    expect(peaksER[2]).toBeLessThan(2000);
  });

  it('keeps closed-lip /B/ and nasal /M/ quieter than open /AA/ (volume-velocity passivity)', () => {
    const sr = DEFAULT_SAMPLE_RATE;
    const dt = 1 / sr;
    const measureRms = (code: 'AA' | 'M' | 'B') => {
      const tract = new VocalTract(sr, 77);
      const glottis = new Glottis(sr, 77);
      const t = { ...PHONEME_TABLE[code].target, pitchHz: 140 };
      let sumSq = 0;
      for (let i = 0; i < 4800; i++) {
        const g = glottis.step(140, t.tenseness, t.voicing, dt);
        const y = tract.step(g, t, 1.0, dt);
        if (i >= 1200) sumSq += y * y;
      }
      return Math.sqrt(sumSq / 3600);
    };

    const rmsAA = measureRms('AA');
    const rmsM = measureRms('M');
    const rmsB = measureRms('B');
    expect(rmsAA).toBeGreaterThan(0.04);
    expect(rmsB).toBeLessThan(rmsAA * 0.25);
    expect(rmsM).toBeLessThan(rmsAA * 0.78);
  });

  it('balances fricative intensities (/SH/, /S/ > /F/, /TH/) and spectral centroids (/S/ > /SH/)', () => {
    const sr = DEFAULT_SAMPLE_RATE;
    const dt = 1 / sr;
    const analyzeFric = (code: 'S' | 'SH' | 'F' | 'TH') => {
      const tract = new VocalTract(sr, 55);
      const glottis = new Glottis(sr, 55);
      const t = { ...PHONEME_TABLE[code].target, pitchHz: 180 };
      const N = 4800;
      const buf = new Float32Array(N);
      let sumSq = 0;
      for (let i = 0; i < N; i++) {
        const g = glottis.step(180, t.tenseness, t.voicing, dt);
        buf[i] = tract.step(g, t, 1.0, dt);
        if (i >= 1200) sumSq += buf[i] * buf[i];
      }
      let num = 0;
      let den = 0;
      for (let f = 400; f <= 9000; f += 100) {
        let re = 0;
        let im = 0;
        const w = (2 * Math.PI * f) / sr;
        for (let n = 1200; n < 3248; n++) {
          re += buf[n] * Math.cos(w * n);
          im -= buf[n] * Math.sin(w * n);
        }
        const pwr = re * re + im * im;
        num += f * pwr;
        den += pwr;
      }
      return { rms: Math.sqrt(sumSq / 3600), centroid: den > 0 ? num / den : 0 };
    };

    const s = analyzeFric('S');
    const sh = analyzeFric('SH');
    const f = analyzeFric('F');
    const th = analyzeFric('TH');
    expect(sh.rms).toBeGreaterThan(f.rms * 0.85);
    expect(s.rms).toBeGreaterThan(th.rms);
    expect(s.centroid).toBeGreaterThan(sh.centroid + 800);
  });

  it('separates Norwegian vowel formants (/YY/, /OE/, /UU/, /OO/) and palatal /KJ/ from /SH/', () => {
    const tract = new VocalTract(DEFAULT_SAMPLE_RATE, 55);
    const peaksYY = computeFormantPeaks(tract, 'YY');
    const peaksOE = computeFormantPeaks(tract, 'OE');
    const peaksUU = computeFormantPeaks(tract, 'UU');
    const peaksOO = computeFormantPeaks(tract, 'OO');

    expect(peaksYY.length).toBeGreaterThanOrEqual(2);
    expect(peaksOE.length).toBeGreaterThanOrEqual(2);
    expect(peaksUU.length).toBeGreaterThanOrEqual(2);
    expect(peaksOO.length).toBeGreaterThanOrEqual(2);

    expect(peaksUU[1]).toBeGreaterThan(peaksOO[1] + 400);
    expect(peaksYY[1]).toBeGreaterThan(peaksOE[1] + 200);

    const sr = DEFAULT_SAMPLE_RATE;
    const dt = 1 / sr;
    const centroidFor = (code: 'S' | 'SH' | 'KJ') => {
      const t = { ...PHONEME_TABLE[code].target, pitchHz: 180 };
      const tr = new VocalTract(sr, 55);
      const gl = new Glottis(sr, 55);
      const buf = new Float32Array(4800);
      for (let i = 0; i < 4800; i++) {
        buf[i] = tr.step(gl.step(180, t.tenseness, t.voicing, dt), t, 1.0, dt);
      }
      let num = 0;
      let den = 0;
      for (let f = 400; f <= 9000; f += 100) {
        let re = 0;
        let im = 0;
        const w = (2 * Math.PI * f) / sr;
        for (let n = 1200; n < 3248; n++) {
          re += buf[n] * Math.cos(w * n);
          im -= buf[n] * Math.sin(w * n);
        }
        const pwr = re * re + im * im;
        num += f * pwr;
        den += pwr;
      }
      return den > 0 ? num / den : 0;
    };

    const cS = centroidFor('S');
    const cKJ = centroidFor('KJ');
    const cSH = centroidFor('SH');
    expect(cS).toBeGreaterThan(cSH + 800);
    expect(Math.abs(cKJ - cSH)).toBeGreaterThan(300);
  });

  it('fires audible plosive release bursts when /K/, /T/, and /P/ release into a vowel', () => {
    const sr = DEFAULT_SAMPLE_RATE;
    const dt = 1 / sr;
    for (const stop of ['K', 'T', 'P'] as const) {
      const tract = new VocalTract(sr, 88);
      const stopTarget = { ...PHONEME_TABLE[stop].target, plosiveBurst: 0.0, pitchHz: 140 };
      const releaseTarget = { ...PHONEME_TABLE.AA.target, plosiveBurst: 0.9, pitchHz: 140 };

      for (let i = 0; i < 960; i++) {
        tract.step(0, stopTarget, 1.0, dt);
      }
      let peakBurst = 0;
      for (let i = 0; i < 960; i++) {
        const y = tract.step(0, releaseTarget, 1.0, dt);
        peakBurst = Math.max(peakBurst, Math.abs(y));
      }
      expect(peakBurst).toBeGreaterThan(0.02);
      expect(tract.lastTurbulenceEnergy).toBeGreaterThan(0.002);
    }
  });

  it('scales vowel formants cleanly across non-unit tractLengthScale values', () => {
    const tract = new VocalTract(DEFAULT_SAMPLE_RATE, 55);
    const shortPeaks = computeFormantPeaks(tract, 'AA', 0.88);
    const longPeaks = computeFormantPeaks(tract, 'AA', 1.15);
    expect(shortPeaks.length).toBeGreaterThanOrEqual(2);
    expect(longPeaks.length).toBeGreaterThanOrEqual(2);
    expect(shortPeaks[0]).toBeGreaterThan(longPeaks[0] + 60);
    expect(shortPeaks[1]).toBeGreaterThan(longPeaks[1] + 100);
  });

  it('routes acoustic energy into the nasal cavity when velum opens', () => {
    const tract = new VocalTract(DEFAULT_SAMPLE_RATE, 99);
    const dt = 1 / DEFAULT_SAMPLE_RATE;

    const closedTarget = { ...PHONEME_TABLE.AA.target, velum: 0.015 };
    for (let i = 0; i < 1200; i++) {
      tract.step(Math.sin(i * 0.05) * 0.4, closedTarget, 1.0, dt);
    }
    const closedNoseEnergy = tract.nosePressure.reduce((a, b) => a + b, 0);

    tract.reset(99);
    const nasalTarget = { ...PHONEME_TABLE.N.target, velum: 0.65 };
    for (let i = 0; i < 1200; i++) {
      tract.step(Math.sin(i * 0.05) * 0.4, nasalTarget, 1.0, dt);
    }
    const openNoseEnergy = tract.nosePressure.reduce((a, b) => a + b, 0);

    expect(openNoseEnergy).toBeGreaterThan(closedNoseEnergy * 5);
  });

  it('injects fricative turbulence noise when constricted below threshold', () => {
    const tract = new VocalTract(DEFAULT_SAMPLE_RATE, 123);
    const dt = 1 / DEFAULT_SAMPLE_RATE;
    const sTarget = { ...PHONEME_TABLE.S.target };

    let rms = 0;
    for (let i = 0; i < 2400; i++) {
      const out = tract.step(0, sTarget, 1.0, dt);
      rms += out * out;
    }
    rms = Math.sqrt(rms / 2400);
    expect(rms).toBeGreaterThan(0.005);
    expect(tract.lastTurbulenceEnergy).toBeGreaterThan(0.002);
  });
});

describe('ArticulatorController & HallReverb', () => {
  it('converges critically damped spring-damper without overshoot', () => {
    const ctrl = new ArticulatorController(100);
    const start = createDefaultTarget(100);
    start.tongueIndex = 15;
    ctrl.snapTo(start);

    const goal = createDefaultTarget(200);
    goal.tongueIndex = 31;

    const dt = 1 / 120;
    let maxSeen = 15;
    for (let i = 0; i < 120; i++) {
      ctrl.step(goal, dt);
      maxSeen = Math.max(maxSeen, ctrl.current.tongueIndex);
    }
    expect(maxSeen).toBeLessThanOrEqual(31.0001);
    expect(Math.abs(ctrl.current.tongueIndex - 31)).toBeLessThan(0.01);
    expect(Math.abs(ctrl.current.pitchHz - 200)).toBeLessThan(0.05);
  });

  it('produces bounded finite stereo reverb and resets deterministically', () => {
    const rev = new HallReverb(DEFAULT_SAMPLE_RATE);
    const L1 = new Float32Array(1024);
    const R1 = new Float32Array(1024);
    L1[0] = 0.8;
    R1[0] = -0.8;
    rev.processBlock(L1, R1, 1024);

    rev.reset();
    const L2 = new Float32Array(1024);
    const R2 = new Float32Array(1024);
    L2[0] = 0.8;
    R2[0] = -0.8;
    rev.processBlock(L2, R2, 1024);

    let nonFinite = 0;
    let overOne = 0;
    let mismatch = 0;
    for (let i = 0; i < 1024; i++) {
      if (!Number.isFinite(L1[i]) || !Number.isFinite(R1[i])) nonFinite++;
      if (Math.abs(L1[i]) > 1.0) overOne++;
      if (L1[i] !== L2[i] || R1[i] !== R2[i]) mismatch++;
    }
    expect(nonFinite).toBe(0);
    expect(overOne).toBe(0);
    expect(mismatch).toBe(0);
  });
});

describe('ChoirEngine Deterministic Block Rendering', () => {
  it('renders default demo song cleanly in 800-sample blocks and matches bit-for-bit on rerun', () => {
    const score = compileChoirScore(DEMO_SONGS[0]);
    const e1 = new ChoirEngine(DEFAULT_SAMPLE_RATE);
    const e2 = new ChoirEngine(DEFAULT_SAMPLE_RATE);
    e1.loadScore(score);
    e2.loadScore(score);
    e1.play();
    e2.play();

    const L1 = new Float32Array(800);
    const R1 = new Float32Array(800);
    const L2 = new Float32Array(800);
    const R2 = new Float32Array(800);

    let sumSq = 0;
    let peak = 0;
    let nonFinite = 0;
    let mismatch = 0;
    const blocks = 120; // 2.0 seconds
    for (let b = 0; b < blocks; b++) {
      e1.processBlock(L1, R1, 800);
      e2.processBlock(L2, R2, 800);
      for (let i = 0; i < 800; i++) {
        if (!Number.isFinite(L1[i]) || !Number.isFinite(R1[i])) nonFinite++;
        if (L1[i] !== L2[i] || R1[i] !== R2[i]) mismatch++;
        sumSq += L1[i] * L1[i];
        peak = Math.max(peak, Math.abs(L1[i]), Math.abs(R1[i]));
      }
    }

    const rms = Math.sqrt(sumSq / (blocks * 800));
    expect(nonFinite).toBe(0);
    expect(mismatch).toBe(0);
    expect(rms).toBeGreaterThan(0.015);
    expect(peak).toBeLessThanOrEqual(1.0);
  });

  it('maintains strong F2/F3 choral intelligibility energy (1.4-4.2 kHz) in default demo song', () => {
    const sr = DEFAULT_SAMPLE_RATE;
    const score = compileChoirScore(DEMO_SONGS[0]);
    const eng = new ChoirEngine(sr);
    eng.loadScore(score);
    eng.play();

    const total = sr * 4;
    const buf = new Float32Array(total);
    const bL = new Float32Array(800);
    const bR = new Float32Array(800);
    for (let p = 0; p < total; p += 800) {
      eng.processBlock(bL, bR, 800);
      buf.set(bL, p);
    }

    const bandEnergy = (fLo: number, fHi: number) => {
      let e = 0;
      for (let wIdx = 0; wIdx < 8; wIdx++) {
        const off = Math.floor((wIdx + 0.5) * (total / 8)) - 1024;
        for (let f = fLo; f <= fHi; f += 50) {
          let re = 0;
          let im = 0;
          const w = (2 * Math.PI * f) / sr;
          for (let n = 0; n < 2048; n += 2) {
            const x = buf[off + n];
            re += x * Math.cos(w * n);
            im -= x * Math.sin(w * n);
          }
          e += re * re + im * im;
        }
      }
      return e;
    };

    const lowMid = bandEnergy(300, 700);
    const presence = bandEnergy(1400, 4200);
    const relDb = 10 * Math.log10(presence / Math.max(lowMid, 1e-12) + 1e-12);
    expect(relDb).toBeGreaterThan(-15.0);
  });

  it('produces deterministic bounded output from FormantClarifier and renders Norwegian demo cleanly', () => {
    const sr = DEFAULT_SAMPLE_RATE;
    const dt = 1 / sr;
    const c1 = new FormantClarifier(sr);
    const c2 = new FormantClarifier(sr);
    const g1 = new Glottis(sr, 42);
    const g2 = new Glottis(sr, 42);

    let maxAbs = 0;
    let nonFinite = 0;
    let mismatch = 0;
    for (let i = 0; i < 2400; i++) {
      const y1 = c1.step(g1.step(180, 0.7, 1.0, dt), 'IY', 0, 1.0, 0.96, 0.75);
      const y2 = c2.step(g2.step(180, 0.7, 1.0, dt), 'IY', 0, 1.0, 0.96, 0.75);
      if (!Number.isFinite(y1)) nonFinite++;
      if (y1 !== y2) mismatch++;
      maxAbs = Math.max(maxAbs, Math.abs(y1));
    }
    expect(nonFinite).toBe(0);
    expect(mismatch).toBe(0);
    expect(maxAbs).toBeGreaterThan(0.01);
    expect(maxAbs).toBeLessThan(1.5);

    const song = DEMO_SONGS[0];
    const scoreNo = compileChoirScore(song, undefined, song.norwegianLyrics, sr, 'no');
    const eng = new ChoirEngine(sr);
    eng.loadScore(scoreNo);
    eng.setParams({ dictionClarity: 0.75 });
    eng.play();

    const L = new Float32Array(800);
    const R = new Float32Array(800);
    let sumSq = 0;
    let peak = 0;
    for (let b = 0; b < 120; b++) {
      eng.processBlock(L, R, 800);
      for (let i = 0; i < 800; i++) {
        sumSq += L[i] * L[i];
        peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
      }
    }
    const rms = Math.sqrt(sumSq / (120 * 800));
    expect(rms).toBeGreaterThan(0.015);
    expect(peak).toBeLessThanOrEqual(1.0);
  });

  it('synthesizes place-accurate bursts (P < K < T), fricatives (SH < KJ < S), and audible F/TH in ConsonantEngine', () => {
    const sr = DEFAULT_SAMPLE_RATE;
    const measureCentroid = (buf: Float32Array, start = 0, end = buf.length) => {
      let num = 0;
      let den = 0;
      for (let f = 400; f <= 9500; f += 100) {
        let re = 0;
        let im = 0;
        const w = (2 * Math.PI * f) / sr;
        for (let n = start; n < end; n++) {
          re += buf[n] * Math.cos(w * n);
          im -= buf[n] * Math.sin(w * n);
        }
        const pwr = re * re + im * im;
        num += f * pwr;
        den += pwr;
      }
      return den > 0 ? num / den : 0;
    };

    const runConsonant = (ph: 'P' | 'K' | 'T' | 'SH' | 'KJ' | 'S' | 'F' | 'TH', isRelease: boolean) => {
      const c1 = new ConsonantEngine(sr, 6151);
      const c2 = new ConsonantEngine(sr, 6151);
      const N = 2400;
      const buf = new Float32Array(N);
      let sumSq = 0;
      let mismatch = 0;
      let nonFinite = 0;
      for (let i = 0; i < N; i++) {
        const y1 = c1.step(ph, isRelease, true, 100, 0, 1.0);
        const y2 = c2.step(ph, isRelease, true, 100, 0, 1.0);
        if (!Number.isFinite(y1)) nonFinite++;
        if (y1 !== y2) mismatch++;
        buf[i] = y1;
        sumSq += y1 * y1;
      }
      expect(nonFinite).toBe(0);
      expect(mismatch).toBe(0);
      return { rms: Math.sqrt(sumSq / N), centroid: measureCentroid(buf, 0, Math.min(N, 1536)) };
    };

    const p = runConsonant('P', true);
    const k = runConsonant('K', true);
    const t = runConsonant('T', true);
    expect(p.centroid).toBeLessThan(k.centroid);
    expect(k.centroid).toBeLessThan(t.centroid);

    const sh = runConsonant('SH', false);
    const kj = runConsonant('KJ', false);
    const s = runConsonant('S', false);
    expect(sh.centroid).toBeLessThan(kj.centroid);
    expect(kj.centroid).toBeLessThan(s.centroid);

    const f = runConsonant('F', false);
    const th = runConsonant('TH', false);
    expect(f.rms).toBeGreaterThan(0.006);
    expect(f.rms).toBeLessThan(0.06);
    expect(th.rms).toBeGreaterThan(0.006);
    expect(th.rms).toBeLessThan(0.06);

    // Word-final coda stop bursts must be gentler than word-initial onset bursts (prevents metronome ticking)
    const measureT = (isOnset: boolean) => {
      const c = new ConsonantEngine(sr, 6151);
      let sq = 0;
      for (let i = 0; i < 1200; i++) {
        const y = c.step('T', true, isOnset, 100, 0, 1.0);
        sq += y * y;
      }
      return Math.sqrt(sq / 1200);
    };
    expect(measureT(false)).toBeLessThan(measureT(true) * 0.65);
  });

  it('tracks labial /B/ low F2 locus and alveolar /D/ high F2 locus in FormantClarifier', () => {
    const sr = DEFAULT_SAMPLE_RATE;
    const dt = 1 / sr;

    const trackLocus = (ph: 'B' | 'D') => {
      const c = new FormantClarifier(sr);
      const g = new Glottis(sr, 77);
      for (let i = 0; i < 1600; i++) {
        c.step(g.step(160, 0.6, 0.3, dt), ph, 0, 0.3, 1.0, 0.75);
      }
      return c.getCurrentFormants();
    };

    const [, f2B] = trackLocus('B');
    const [, f2D] = trackLocus('D');
    expect(f2B).toBeLessThan(1000);
    expect(f2D).toBeGreaterThan(1500);
  });

  it('renders crisp dry consonants on EN/NO ChoirEngine without false /RR/ burst', () => {
    const sr = DEFAULT_SAMPLE_RATE;
    const song = DEMO_SONGS[0];
    const scoreNo = compileChoirScore(song, undefined, song.norwegianLyrics, sr, 'no');
    const eng = new ChoirEngine(sr);
    eng.loadScore(scoreNo);
    eng.setParams({ dictionClarity: 0.75 });
    eng.play();

    const bL = new Float32Array(128);
    const bR = new Float32Array(128);
    let maxDryS = 0;
    let maxDryRR = 0;
    let peak = 0;

    // Step through first 5.5 seconds covering "Skal gammelt vennskap glemmes bort"
    const blocks = Math.floor((5.5 * sr) / 128);
    for (let b = 0; b < blocks; b++) {
      eng.processBlock(bL, bR, 128);
      for (let i = 0; i < 128; i++) {
        peak = Math.max(peak, Math.abs(bL[i]), Math.abs(bR[i]));
      }
      const lead = eng.voices[eng.getVoiceCount() - 1];
      if (lead.activePhoneme === 'S') {
        maxDryS = Math.max(maxDryS, Math.abs(lead.lastDryConsonant));
      }
      if (lead.activePhoneme === 'RR') {
        maxDryRR = Math.max(maxDryRR, Math.abs(lead.lastDryConsonant));
      }
    }

    expect(maxDryS).toBeGreaterThan(0.01);
    expect(maxDryRR).toBeLessThan(0.01);
    expect(peak).toBeLessThanOrEqual(1.0);
  });

  it('produces balanced F1/F2/F3 vowel formants and high HNR (> 30 dB) in combined ChoirVoice', () => {
    const sr = DEFAULT_SAMPLE_RATE;
    const dt = 1 / sr;
    const f0 = 160;

    const analyzeVowel = (ph: 'IY' | 'AA' | 'UW' | 'ER') => {
      const lead = new ChoirVoice(sr, 0, {
        id: 'lead',
        name: 'Lead',
        role: 'Lead',
        tractLengthScale: 1.0,
        pan: 0,
        color: '#ffffff',
        baseTenseness: 0.68,
        gain: 1.0,
        muted: false,
        solo: false,
      });
      lead.isLeadVoice = true;
      lead.dictionClarity = 0.75;

      const target = { ...PHONEME_TABLE[ph].target, pitchHz: f0 };
      const span: PhonemeSpan = {
        startSample: 0,
        endSample: 24000,
        phoneme: ph,
        target,
        syllable: ph,
        word: ph,
        midiNote: 52,
        isOnset: false,
        isCoda: false,
      };

      // Settle for 8000 samples, then capture 4096 samples
      for (let i = 0; i < 8000; i++) {
        lead.stepFromSpan(span, i, dt);
      }
      const N = 4096;
      const buf = new Float32Array(N);
      for (let i = 0; i < N; i++) {
        buf[i] = lead.stepFromSpan(span, 8000 + i, dt);
      }

      const bandPeakDb = (minHz: number, maxHz: number) => {
        let maxPwr = 1e-12;
        for (let f = minHz; f <= maxHz; f += 25) {
          let re = 0;
          let im = 0;
          const w = (2 * Math.PI * f) / sr;
          for (let n = 0; n < N; n++) {
            const win = 0.5 * (1 - Math.cos((2 * Math.PI * n) / (N - 1)));
            const x = buf[n] * win;
            re += x * Math.cos(w * n);
            im -= x * Math.sin(w * n);
          }
          const pwr = (re * re + im * im) / (N * N);
          if (pwr > maxPwr) maxPwr = pwr;
        }
        return 10 * Math.log10(maxPwr);
      };

      // HNR via cycle-by-cycle fractional-lag difference (isolates true air/noise floor from vibrato)
      const nominalLag = sr / f0;
      let sigE = 0;
      let resE = 1e-12;
      const cycleLen = Math.round(nominalLag);
      for (let c = 0; c < 10; c++) {
        const off = 400 + c * cycleLen;
        let cycE = 0;
        let bestE = Infinity;
        for (let i = off; i < off + cycleLen; i++) {
          cycE += buf[i] * buf[i];
        }
        for (let lag = nominalLag - 15; lag <= nominalLag + 15; lag += 0.2) {
          let rE = 0;
          for (let i = off; i < off + cycleLen; i++) {
            const idx = i - lag;
            const i0 = Math.floor(idx);
            const frac = idx - i0;
            const pred = buf[i0] * (1 - frac) + buf[i0 + 1] * frac;
            const d = buf[i] - pred;
            rE += d * d;
          }
          if (rE < bestE) bestE = rE;
        }
        sigE += cycE;
        resE += bestE * 0.5;
      }
      const hnrDb = 10 * Math.log10(Math.max(1e-12, sigE) / resE);

      return {
        f1Db: bandPeakDb(200, 900),
        f2IYDb: bandPeakDb(1950, 2550),
        f3IYDb: bandPeakDb(2750, 3350),
        f2AADb: bandPeakDb(950, 1300),
        f3UWDb: bandPeakDb(2000, 3200),
        f3ERDb: bandPeakDb(1520, 1850),
        hfDb: bandPeakDb(4500, 8000),
        hnrDb,
      };
    };

    const iy = analyzeVowel('IY');
    const aa = analyzeVowel('AA');
    const uw = analyzeVowel('UW');
    const er = analyzeVowel('ER');

    // F2 and F3 on /IY/ must not collapse below -18 dB relative to F1
    expect(iy.f2IYDb - iy.f1Db).toBeGreaterThan(-18);
    expect(iy.f3IYDb - iy.f1Db).toBeGreaterThan(-22);
    // /UW/ back vowel must stay warm and dark (no metallic upper-formant buzz)
    expect(uw.f3UWDb - uw.f1Db).toBeLessThan(-12);
    // /ER/ must have prominent rhotic F3 energy
    expect(er.f3ERDb - er.f1Db).toBeGreaterThan(-18);
    // Clean harmonic vowel periodicity with negligible air hiss (HNR > 30 dB, HF > 25 dB down)
    for (const v of [iy, aa, uw, er]) {
      expect(v.hnrDb).toBeGreaterThan(30);
      expect(v.f1Db - v.hfDb).toBeGreaterThan(25);
    }
  });

  it('transposes individual and global choir pitch cleanly via pitchShiftSemitones and globalPitchSemitones', () => {
    const sr = DEFAULT_SAMPLE_RATE;
    const score = compileChoirScore(DEMO_SONGS[0]);
    const leadIdx = score.tracks.length - 1;

    const renderSampleAtMidNote = (voiceSemitones: number, globalSemitones = 0) => {
      const eng = new ChoirEngine(sr);
      eng.loadScore(score);
      eng.setParams({ globalPitchSemitones: globalSemitones });
      eng.setVoiceControl({ voiceIndex: leadIdx, pitchShiftSemitones: voiceSemitones });
      eng.play();
      const L = new Float32Array(256);
      const R = new Float32Array(256);
      let peak = 0;
      for (let b = 0; b < 60; b++) {
        eng.processBlock(L, R, 256);
        for (let i = 0; i < 256; i++) {
          expect(Number.isFinite(L[i])).toBe(true);
          expect(Number.isFinite(R[i])).toBe(true);
          peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
        }
      }
      const snaps = eng.captureTelemetry();
      return {
        bassPitchHz: snaps[0].pitchHz,
        bassMidiNote: snaps[0].midiNote,
        pitchHz: snaps[leadIdx].pitchHz,
        midiNote: snaps[leadIdx].midiNote,
        peak,
      };
    };

    const normal = renderSampleAtMidNote(0, 0);
    const octaveDown = renderSampleAtMidNote(-12, 0);
    const globalDown5 = renderSampleAtMidNote(0, -5);
    const stackedDown = renderSampleAtMidNote(-7, -5);

    expect(octaveDown.peak).toBeLessThanOrEqual(1.0);
    expect(octaveDown.midiNote).toBe(normal.midiNote - 12);
    expect(Math.abs(octaveDown.pitchHz / normal.pitchHz - 0.5)).toBeLessThan(0.02);

    const ratio5 = Math.pow(2, -5 / 12);
    expect(globalDown5.bassMidiNote).toBe(normal.bassMidiNote - 5);
    expect(globalDown5.midiNote).toBe(normal.midiNote - 5);
    expect(Math.abs(globalDown5.bassPitchHz / normal.bassPitchHz - ratio5)).toBeLessThan(0.02);
    expect(Math.abs(globalDown5.pitchHz / normal.pitchHz - ratio5)).toBeLessThan(0.02);

    // Global (-5) + per-voice (-7) stacks cleanly to -12 semitones on Lead
    expect(stackedDown.midiNote).toBe(normal.midiNote - 12);
    expect(Math.abs(stackedDown.pitchHz / normal.pitchHz - 0.5)).toBeLessThan(0.02);
  });

  it('separates dedicated Norwegian vowels/diphthongs/clear-L cleanly in FormantClarifier', () => {
    const sr = DEFAULT_SAMPLE_RATE;
    const dt = 1 / sr;

    const measureFormants = (ph: 'EE' | 'EH' | 'OA' | 'AO' | 'SCH' | 'AH' | 'LL' | 'L' | 'EI' | 'EY' | 'OEY' | 'OY', blend = 0) => {
      const c = new FormantClarifier(sr);
      const g = new Glottis(sr, 77);
      for (let i = 0; i < 4096; i++) {
        c.step(g.step(160, 0.65, 1.0, dt), ph, blend, 1.0, 1.0, 0.75, 160);
      }
      return c.getCurrentFormants();
    };

    const [f1EE, f2EE] = measureFormants('EE');
    const [f1EH, f2EH] = measureFormants('EH');
    expect(f1EE).toBeLessThan(f1EH - 120);
    expect(f2EE).toBeGreaterThan(f2EH + 200);

    const [f1OA] = measureFormants('OA');
    const [f1AO] = measureFormants('AO');
    expect(f1OA).toBeLessThan(f1AO - 90);

    const [f1SCH, f2SCH] = measureFormants('SCH');
    const [f1AH, f2AH] = measureFormants('AH');
    expect(f1SCH).toBeLessThan(f1AH - 90);
    expect(f2SCH).toBeGreaterThan(f2AH + 200);

    const [, f2LL] = measureFormants('LL');
    const [, f2L] = measureFormants('L');
    expect(f2LL).toBeGreaterThan(f2L + 400);

    const [f1EI] = measureFormants('EI');
    const [f1EY] = measureFormants('EY');
    expect(f1EI).toBeGreaterThan(f1EY + 70);

    const [f1OEYStart, f2OEYStart] = measureFormants('OEY', 0);
    const [f1OEYEnd, f2OEYEnd] = measureFormants('OEY', 1.0);
    const [, f2OY] = measureFormants('OY', 0);
    expect(f2OEYStart).toBeGreaterThan(1350);
    expect(f2OY).toBeLessThan(1000);
    expect(f1OEYEnd).toBeLessThan(f1OEYStart - 120);
    expect(f2OEYEnd).toBeGreaterThan(f2OEYStart + 350);
  });

  it('schedules 2-tap initial RR trill and 1-tap medial RR flap with zero dry hiss', () => {
    const sr = DEFAULT_SAMPLE_RATE;
    const dt = 1 / sr;
    const deilig = DEMO_SONGS.find((s) => s.id === 'deilig-er-jorden')!;
    const score = compileChoirScore(deilig, deilig.bpm, deilig.norwegianLyrics, sr, 'no');
    const leadSpans = score.tracks[3].spans;

    const rikerRR = leadSpans.filter((sp) => sp.word === 'riker' && sp.syllable === 'ri' && sp.phoneme === 'RR');
    expect(rikerRR.length).toBe(4);
    expect(rikerRR.map((sp) => sp.target.voicing < 0.3)).toEqual([true, false, true, false]);

    const jordenRR = leadSpans.filter((sp) => sp.word === 'jorden' && sp.syllable === 'jor' && sp.phoneme === 'RR');
    expect(jordenRR.length).toBe(4);
    expect(jordenRR.slice(0, 2).map((sp) => sp.target.voicing < 0.3)).toEqual([true, false]);

    // Step ChoirVoice across the initial RR trill spans and verify voiced tap dip + 0 dry noise
    const voice = new ChoirVoice(sr, 3, { ...score.tracks[3].config });
    voice.isLeadVoice = true;
    voice.dictionClarity = 0.75;
    const firstSp = rikerRR[0];
    const startIdx = Math.max(0, leadSpans.indexOf(firstSp) - 1);
    const windowSpans = leadSpans.slice(startIdx, startIdx + 5);

    let minTapEnv = Infinity;
    let maxOpenEnv = 0;
    let maxDry = 0;
    for (const sp of windowSpans) {
      let sq = 0;
      const len = sp.endSample - sp.startSample;
      for (let p = sp.startSample; p < sp.endSample; p++) {
        const y = voice.stepFromSpan(sp, p, dt);
        sq += y * y;
        maxDry = Math.max(maxDry, Math.abs(voice.lastDryConsonant));
      }
      if (sp.phoneme === 'RR') {
        const rms = Math.sqrt(sq / Math.max(1, len));
        if (sp.target.voicing < 0.3) minTapEnv = Math.min(minTapEnv, rms);
        else maxOpenEnv = Math.max(maxOpenEnv, rms);
      }
    }
    expect(maxDry).toBe(0);
    expect(maxOpenEnv).toBeGreaterThan(minTapEnv * 1.15);
  });

  it('preserves full-length codas without truncation in Deilig er jorden NO', () => {
    const sr = DEFAULT_SAMPLE_RATE;
    const deilig = DEMO_SONGS.find((s) => s.id === 'deilig-er-jorden')!;
    const score = compileChoirScore(deilig, deilig.bpm, deilig.norwegianLyrics, sr, 'no');
    const leadSpans = score.tracks[3].spans;
    const ms = (sp: PhonemeSpan) => ((sp.endSample - sp.startSample) / sr) * 1000;

    const jordenN = leadSpans.find(
      (sp) => sp.word === 'jorden' && sp.isCoda && sp.phoneme === 'N',
    );
    expect(jordenN).toBeDefined();
    expect(ms(jordenN!)).toBeGreaterThanOrEqual(35);

    const jordenRRRel = leadSpans.find(
      (sp) =>
        sp.word === 'jorden' &&
        sp.isCoda &&
        sp.phoneme === 'RR' &&
        sp.target.voicing > 0.5,
    );
    expect(jordenRRRel).toBeDefined();
    expect(ms(jordenRRRel!)).toBeGreaterThanOrEqual(18);

    const prektigK = leadSpans.filter(
      (sp) => sp.word === 'prektig' && sp.isCoda && sp.phoneme === 'K',
    );
    const prektigKTotal = prektigK.reduce((acc, sp) => acc + ms(sp), 0);
    expect(prektigKTotal).toBeGreaterThanOrEqual(30);

    const himmelLL = leadSpans.find(
      (sp) => sp.word === 'himmel' && sp.isCoda && sp.phoneme === 'LL',
    );
    expect(himmelLL).toBeDefined();
    expect(ms(himmelLL!)).toBeGreaterThanOrEqual(35);
  });

  it('keeps close and open Norwegian vowels balanced within 2.0x RMS in Lead ChoirVoice', () => {
    const sr = DEFAULT_SAMPLE_RATE;
    const dt = 1 / sr;
    const vowels = ['IY', 'EE', 'OO', 'UU', 'YY', 'OE', 'OA', 'AA', 'AE', 'SCH'] as const;
    const pitches = [165, 200, 247];
    const rmsValues: number[] = [];

    for (const ph of vowels) {
      let pitchRmsSum = 0;
      for (const f0 of pitches) {
        const lead = new ChoirVoice(sr, 3, {
          id: 'lead',
          name: 'Lead',
          role: 'LEAD',
          tractLengthScale: 1.02,
          pan: 0,
          color: '#ffffff',
          baseTenseness: 0.68,
          gain: 1.32,
          muted: false,
          solo: false,
        });
        lead.isLeadVoice = true;
        lead.dictionClarity = 0.75;

        const span: PhonemeSpan = {
          startSample: 0,
          endSample: 24000,
          phoneme: ph,
          target: { ...PHONEME_TABLE[ph].target, pitchHz: f0 },
          syllable: ph,
          word: ph,
          midiNote: 56,
          isOnset: false,
          isCoda: false,
        };
        for (let i = 0; i < 8000; i++) lead.stepFromSpan(span, i, dt);
        let sq = 0;
        const N = 4096;
        for (let i = 0; i < N; i++) {
          const y = lead.stepFromSpan(span, 8000 + i, dt);
          sq += y * y;
        }
        pitchRmsSum += Math.sqrt(sq / N);
      }
      rmsValues.push(pitchRmsSum / pitches.length);
    }

    const minRms = Math.min(...rmsValues);
    const maxRms = Math.max(...rmsValues);
    expect(minRms).toBeGreaterThan(0.08);
    expect(maxRms / minRms).toBeLessThan(2.0);
  });

  it('produces deep sub-160 Hz Oktavist Bass resonance (down to ~32 Hz) and expressive choral dynamic breadth', () => {
    const sr = DEFAULT_SAMPLE_RATE;
    const dt = 1 / sr;

    const bass = new ChoirVoice(sr, 0, {
      id: 'oktavist-bass',
      name: 'Bass',
      role: 'BASS',
      tractLengthScale: 1.32,
      pan: -0.78,
      color: '#00f0ff',
      baseTenseness: 0.72,
      gain: 1.18,
      muted: false,
      solo: false,
      pitchShiftSemitones: 0,
    });
    bass.dictionClarity = 0.75;

    const tenor = new ChoirVoice(sr, 2, {
      id: 'neutral-tenor',
      name: 'Tenor',
      role: 'TENOR',
      tractLengthScale: 0.98,
      pan: 0,
      color: '#00e5a0',
      baseTenseness: 0.62,
      gain: 1.0,
      muted: false,
      solo: false,
      pitchShiftSemitones: 0,
    });
    tenor.dictionClarity = 0.75;

    const renderSub160Energy = (voice: ChoirVoice, f0: number, midi: number): { energy: number; maxAbs: number } => {
      const span: PhonemeSpan = {
        startSample: 0,
        endSample: 24000,
        phoneme: 'AA',
        target: { ...PHONEME_TABLE.AA.target, pitchHz: f0 },
        syllable: 'ah',
        word: 'ah',
        midiNote: midi,
        isOnset: false,
        isCoda: false,
      };
      for (let i = 0; i < 8000; i++) voice.stepFromSpan(span, i, dt);
      const N = 4096;
      const buf = new Float32Array(N);
      let maxAbs = 0;
      for (let i = 0; i < N; i++) {
        const y = voice.stepFromSpan(span, 8000 + i, dt);
        expect(Number.isFinite(y)).toBe(true);
        maxAbs = Math.max(maxAbs, Math.abs(y));
        buf[i] = y;
      }
      let subSq = 0;
      for (let f = 35; f <= 160; f += 5) {
        let re = 0;
        let im = 0;
        const w = (2 * Math.PI * f) / sr;
        for (let n = 0; n < N; n++) {
          re += buf[n] * Math.cos(w * n);
          im -= buf[n] * Math.sin(w * n);
        }
        subSq += (re * re + im * im) / (N * N);
      }
      return { energy: Math.sqrt(subSq), maxAbs };
    };

    const g1Bass = renderSub160Energy(bass, 49.0, 31);
    const d3Tenor = renderSub160Energy(tenor, 146.83, 50);
    expect(g1Bass.maxAbs).toBeLessThan(1.5);
    expect(g1Bass.energy).toBeGreaterThan(d3Tenor.energy * 1.4);

    // Also verify -12st Oktavist shift down to C1 (~32.7 Hz) remains stable and bounded
    bass.reset();
    bass.setPitchShift(-12);
    const c1Bass = renderSub160Energy(bass, 65.41, 36);
    expect(c1Bass.maxAbs).toBeGreaterThan(0.05);
    expect(c1Bass.maxAbs).toBeLessThan(1.5);

    // Verify pitch-levelness across Bass (MIDI 31..48) and Lead (MIDI 57..74)
    const measurePitchSweepRms = (role: 'BASS' | 'LEAD', tract: number, midis: number[]): number[] => {
      const rmsList: number[] = [];
      for (const m of midis) {
        const v = new ChoirVoice(sr, 0, {
          id: `sweep-${role}`,
          name: role,
          role,
          tractLengthScale: tract,
          pan: 0,
          color: '#ffffff',
          baseTenseness: 0.68,
          gain: 1.0,
          muted: false,
          solo: false,
        });
        v.isLeadVoice = role === 'LEAD';
        v.dictionClarity = 0.75;
        const f0 = 440 * Math.pow(2, (m - 69) / 12);
        const span: PhonemeSpan = {
          startSample: 0,
          endSample: 24000,
          phoneme: 'AA',
          target: { ...PHONEME_TABLE.AA.target, pitchHz: f0 },
          syllable: 'ah',
          word: 'ah',
          midiNote: m,
          isOnset: false,
          isCoda: false,
        };
        for (let i = 0; i < 8000; i++) v.stepFromSpan(span, i, dt);
        let sq = 0;
        for (let i = 0; i < 8000; i++) {
          const y = v.stepFromSpan(span, 8000 + i, dt);
          sq += y * y;
        }
        rmsList.push(Math.sqrt(sq / 8000));
      }
      return rmsList;
    };

    const bassSweep = measurePitchSweepRms('BASS', 1.24, [31, 33, 35, 38, 40, 43, 45, 48]);
    expect(Math.max(...bassSweep) / Math.min(...bassSweep)).toBeLessThan(1.55);

    const leadSweep = measurePitchSweepRms('LEAD', 0.94, [57, 60, 62, 64, 66, 69, 71, 74]);
    expect(Math.max(...leadSweep) / Math.min(...leadSweep)).toBeLessThan(1.75);

    // Verify dynamic phrasing breadth across soft unstressed vs high sustained climactic notes
    const dynamicSong = {
      id: 'dyn-test',
      title: 'Dynamic Test',
      subtitle: '1V · 60 BPM',
      bpm: 60,
      reverbMix: 0.25,
      lyrics: 'the glow of day shines',
      tracks: [
        {
          config: {
            id: 'lead',
            name: 'Lead',
            role: 'LEAD',
            tractLengthScale: 0.94,
            pan: 0,
            color: '#ff2e93',
            baseTenseness: 0.68,
            gain: 1.2,
            muted: false,
            solo: false,
          },
          notes: [
            { startBeat: 0.0, durationBeats: 0.45, midiNote: 55, velocity: 0.25 },
            { startBeat: 0.5, durationBeats: 0.45, midiNote: 57, velocity: 0.50 },
            { startBeat: 1.0, durationBeats: 0.45, midiNote: 55, velocity: 0.30 },
            { startBeat: 1.5, durationBeats: 0.55, midiNote: 62, velocity: 0.80 },
            { startBeat: 2.1, durationBeats: 1.40, midiNote: 69, velocity: 1.00 },
          ],
        },
      ],
    };

    const score = compileChoirScore(dynamicSong, 60, dynamicSong.lyrics, sr, 'en');
    const gains = score.tracks[0].spans
      .filter((s) => s.gainScale !== undefined && s.phoneme !== 'SIL')
      .map((s) => s.gainScale!);
    const minGain = Math.min(...gains);
    const maxGain = Math.max(...gains);
    expect(maxGain / minGain).toBeGreaterThan(1.12);
    expect(maxGain / minGain).toBeLessThan(1.45);

    // Built-in songs maintain smooth, non-pumping choral gain dynamics across stress levels
    const demoScore = compileChoirScore(DEMO_SONGS[0]);
    const demoGains = demoScore.tracks[demoScore.tracks.length - 1].spans
      .filter((s) => s.gainScale !== undefined && s.phoneme !== 'SIL')
      .map((s) => s.gainScale!);
    const demoMinGain = Math.min(...demoGains);
    const demoMaxGain = Math.max(...demoGains);
    expect(demoMaxGain / demoMinGain).toBeLessThan(1.35);

    const engine = new ChoirEngine(sr);
    engine.loadScore(score);
    engine.play();
    const blockL = new Float32Array(800);
    const blockR = new Float32Array(800);
    let peak = 0;
    while (engine.isPlaying) {
      engine.processBlock(blockL, blockR, 800);
      for (let i = 0; i < 800; i++) {
        peak = Math.max(peak, Math.abs(blockL[i]), Math.abs(blockR[i]));
      }
    }
    expect(peak).toBeGreaterThan(0.05);
    expect(peak).toBeLessThanOrEqual(1.0);
  });

  it('applies Robotic, Breathy, and Abyss/Dry Space DSP styles deterministically with bounded output', () => {
    const sr = DEFAULT_SAMPLE_RATE;
    const score = compileChoirScore(DEMO_SONGS[0], 96, DEMO_SONGS[0].lyrics, sr, 'en');

    const renderMode = (params: Record<string, number>): { bufL: Float32Array; maxAbs: number; rms: number } => {
      const engine = new ChoirEngine(sr);
      engine.loadScore(score);
      engine.setParams(params);
      engine.seek(Math.round(sr * 1.5));
      engine.play();
      const total = 800 * 12;
      const bufL = new Float32Array(total);
      const tmpL = new Float32Array(800);
      const tmpR = new Float32Array(800);
      let maxAbs = 0;
      let sq = 0;
      for (let blk = 0; blk < 12; blk++) {
        engine.processBlock(tmpL, tmpR, 800);
        for (let i = 0; i < 800; i++) {
          const l = tmpL[i];
          const r = tmpR[i];
          expect(Number.isFinite(l)).toBe(true);
          expect(Number.isFinite(r)).toBe(true);
          maxAbs = Math.max(maxAbs, Math.abs(l), Math.abs(r));
          sq += l * l;
          bufL[blk * 800 + i] = l;
        }
      }
      return { bufL, maxAbs, rms: Math.sqrt(sq / total) };
    };

    const robotic = renderMode({
      vibratoDepth: 0,
      jitterDepth: 0,
      pitchGlideSpeed: 380,
      breathiness: 0.35,
      reverbMix: 0.08,
      reverbDecay: 0.48,
      reverbDamping: 0.62,
    });

    const breathyAbyss = renderMode({
      vibratoDepth: 0.65,
      jitterDepth: 1.15,
      pitchGlideSpeed: 64,
      breathiness: 3.2,
      reverbMix: 0.78,
      reverbDecay: 0.94,
      reverbDamping: 0.14,
    });

    expect(robotic.rms).toBeGreaterThan(0.01);
    expect(breathyAbyss.rms).toBeGreaterThan(0.01);
    expect(robotic.maxAbs).toBeLessThanOrEqual(1.0);
    expect(breathyAbyss.maxAbs).toBeLessThanOrEqual(1.0);

    // Robotic Dry vs Breathy Abyss must yield distinctly different waveforms
    let maxDiff = 0;
    for (let i = 0; i < robotic.bufL.length; i++) {
      maxDiff = Math.max(maxDiff, Math.abs(robotic.bufL[i] - breathyAbyss.bufL[i]));
    }
    expect(maxDiff).toBeGreaterThan(0.02);
  });

  it('engages Lead-led backing consonant ducking during stops and recovers cleanly on vowels', () => {
    const sr = DEFAULT_SAMPLE_RATE;
    const baseCfg = {
      tractLengthScale: 1.0,
      pan: 0,
      color: '#5b9bd5',
      baseTenseness: 0.65,
      gain: 1.0,
      muted: false,
      solo: false,
    };
    const song = {
      id: 'diction-duck-test',
      title: 'Diction Duck Test',
      subtitle: '2V',
      bpm: 60,
      reverbMix: 0.0,
      lyrics: 'take cap',
      tracks: [
        {
          config: { ...baseCfg, id: 'bass', name: 'Bass', role: 'BASS', tractLengthScale: 1.24 },
          notes: [
            { startBeat: 0.0, durationBeats: 0.8, midiNote: 40 },
            { startBeat: 0.8, durationBeats: 0.8, midiNote: 43 },
          ],
        },
        {
          config: { ...baseCfg, id: 'lead', name: 'Lead', role: 'LEAD', tractLengthScale: 0.94 },
          notes: [
            { startBeat: 0.0, durationBeats: 0.8, midiNote: 64 },
            { startBeat: 0.8, durationBeats: 0.8, midiNote: 67 },
          ],
        },
      ],
    };

    const score = compileChoirScore(song, 60, 'take cap', sr, 'en');
    const engine = new ChoirEngine(sr);
    engine.loadScore(score);
    engine.setParams({ dictionClarity: 0.9, reverbMix: 0.0 });
    engine.play();

    // Verify Lead signals consonantDuckTarget > 0 during stop span /T/ and resets to 0 on vowel
    const leadVoice = engine.voices[1];
    let sawStopDuck = false;
    let sawVowelRecovery = false;
    const outL = new Float32Array(256);
    const outR = new Float32Array(256);

    while (engine.isPlaying) {
      engine.processBlock(outL, outR, 256);
      for (let i = 0; i < 256; i++) {
        expect(Number.isFinite(outL[i])).toBe(true);
        expect(Number.isFinite(outR[i])).toBe(true);
        expect(Math.abs(outL[i])).toBeLessThanOrEqual(1.0);
        expect(Math.abs(outR[i])).toBeLessThanOrEqual(1.0);
      }
      if ((leadVoice.activePhoneme === 'T' || leadVoice.activePhoneme === 'K' || leadVoice.activePhoneme === 'P') && leadVoice.consonantDuckTarget > 0.15) {
        sawStopDuck = true;
      }
      if ((leadVoice.activePhoneme === 'EY' || leadVoice.activePhoneme === 'AE') && leadVoice.consonantDuckTarget === 0) {
        sawVowelRecovery = true;
      }
    }

    expect(sawStopDuck).toBe(true);
    expect(sawVowelRecovery).toBe(true);
  });

  it('avoids harsh word-boundary step clicks on crisp Studio diction ("take me home country roads")', () => {
    const sr = DEFAULT_SAMPLE_RATE;
    const baseCfg = {
      tractLengthScale: 1.0,
      pan: 0,
      color: '#5b9bd5',
      baseTenseness: 0.65,
      gain: 1.0,
      muted: false,
      solo: false,
    };
    const song = {
      id: 'anti-click-test',
      title: 'Anti Click Test',
      subtitle: '2V',
      bpm: 84,
      reverbMix: 0.0,
      lyrics: 'take me home coun-try roads',
      tracks: [
        {
          config: { ...baseCfg, id: 'bass', name: 'Bass', role: 'BASS', tractLengthScale: 1.24 },
          notes: [
            { startBeat: 0.0, durationBeats: 0.8, midiNote: 40 },
            { startBeat: 0.8, durationBeats: 0.7, midiNote: 43 },
            { startBeat: 1.5, durationBeats: 1.0, midiNote: 45 },
            { startBeat: 2.5, durationBeats: 0.7, midiNote: 43 },
            { startBeat: 3.2, durationBeats: 0.7, midiNote: 40 },
            { startBeat: 3.9, durationBeats: 1.2, midiNote: 40 },
          ],
        },
        {
          config: { ...baseCfg, id: 'lead', name: 'Lead', role: 'LEAD', tractLengthScale: 0.94 },
          notes: [
            { startBeat: 0.0, durationBeats: 0.8, midiNote: 64 },
            { startBeat: 0.8, durationBeats: 0.7, midiNote: 67 },
            { startBeat: 1.5, durationBeats: 1.0, midiNote: 69 },
            { startBeat: 2.5, durationBeats: 0.7, midiNote: 67 },
            { startBeat: 3.2, durationBeats: 0.7, midiNote: 64 },
            { startBeat: 3.9, durationBeats: 1.2, midiNote: 64 },
          ],
        },
      ],
    };

    const score = compileChoirScore(song, 84, song.lyrics, sr, 'en');
    const engine = new ChoirEngine(sr);
    engine.loadScore(score);
    engine.setParams({ dictionClarity: 0.85, reverbMix: 0.0 });
    engine.play();

    const outL = new Float32Array(800);
    const outR = new Float32Array(800);
    let prevL = 0;
    let maxStepDiff = 0;
    let sumSq = 0;
    let count = 0;

    while (engine.isPlaying) {
      engine.processBlock(outL, outR, 800);
      for (let i = 0; i < 800; i++) {
        const l = outL[i];
        const r = outR[i];
        expect(Number.isFinite(l)).toBe(true);
        expect(Number.isFinite(r)).toBe(true);
        expect(Math.abs(l)).toBeLessThanOrEqual(1.0);
        maxStepDiff = Math.max(maxStepDiff, Math.abs(l - prevL));
        prevL = l;
        sumSq += l * l;
        count++;
      }
    }

    const rms = Math.sqrt(sumSq / Math.max(1, count));
    expect(rms).toBeGreaterThan(0.03);
    expect(maxStepDiff).toBeLessThan(0.28);
  });

  it('synthesizes crisp wooden metronome downbeat/offbeat clicks when metronomeClick is enabled', () => {
    const sr = DEFAULT_SAMPLE_RATE;
    const score = compileChoirScore(
      {
        id: 'metro-dsp-test',
        title: 'Metronome DSP Test',
        subtitle: '1-Voice Waltz · 3/4',
        bpm: 120,
        reverbMix: 0,
        lyrics: 'la la la la',
        tracks: [
          {
            config: {
              id: 'lead',
              name: 'Lead',
              role: 'LEAD',
              tractLengthScale: 0.94,
              pan: 0,
              color: '#ff2e93',
              baseTenseness: 0.65,
              gain: 1.0,
              muted: true,
              solo: false,
            },
            notes: [
              { startBeat: 0, durationBeats: 1, midiNote: 64 },
              { startBeat: 1, durationBeats: 1, midiNote: 64 },
              { startBeat: 2, durationBeats: 1, midiNote: 64 },
              { startBeat: 3, durationBeats: 1, midiNote: 64 },
            ],
          },
        ],
      },
      120,
      'la la la la',
      sr,
      'en',
    );
    expect(score.beatsPerMeasure).toBe(3);

    const engine = new ChoirEngine(sr);
    engine.loadScore(score);
    engine.setParams({ metronomeClick: false });
    engine.play();
    const tmpL = new Float32Array(2400);
    const tmpR = new Float32Array(2400);
    engine.processBlock(tmpL, tmpR, 2400);
    let silentMax = 0;
    for (let i = 0; i < 2400; i++) silentMax = Math.max(silentMax, Math.abs(tmpL[i]));
    expect(silentMax).toBe(0);

    engine.stop();
    engine.setParams({ metronomeClick: true, masterGain: 1.0 });
    engine.play();

    // At 120 BPM & 48kHz: 1 beat = 24000 samples. Render beat 0 (downbeat) and beat 1 (offbeat).
    const measureBeatPeak = (numSamples: number) => {
      const l = new Float32Array(numSamples);
      const r = new Float32Array(numSamples);
      engine.processBlock(l, r, numSamples);
      let peak = 0;
      for (let i = 0; i < numSamples; i++) {
        expect(Number.isFinite(l[i])).toBe(true);
        expect(Number.isFinite(r[i])).toBe(true);
        peak = Math.max(peak, Math.abs(l[i]));
      }
      return peak;
    };

    const downbeatPeak = measureBeatPeak(24000);
    const offbeatPeak = measureBeatPeak(24000);
    expect(downbeatPeak).toBeGreaterThan(0.15);
    expect(downbeatPeak).toBeLessThanOrEqual(1.0);
    expect(offbeatPeak).toBeGreaterThan(0.08);
    expect(downbeatPeak).toBeGreaterThan(offbeatPeak * 1.15);
  });

  it('transitions cleanly across phonemes at a steady held pitch without formant whistling spikes', () => {
    const sr = DEFAULT_SAMPLE_RATE;
    const dt = 1 / sr;
    const sequence = ['UW', 'IY', 'AO', 'T', 'IY', 'AA', 'IY'] as const;

    for (const pitchHz of [261.63, 329.63]) {
      const glottis = new Glottis(sr, 404);
      const clarifier = new FormantClarifier(sr);
      let maxAbs = 0;
      let maxStepDiff = 0;
      let sumSq = 0;
      let prevY = 0;
      const segSamples = Math.round(0.14 * sr);
      const totalSamples = sequence.length * segSamples;

      for (let i = 0; i < totalSamples; i++) {
        const ph = sequence[Math.floor(i / segSamples)];
        const g = glottis.step(pitchHz, 0.68, 1.0, dt);
        const y = clarifier.step(g, ph, 0, 1.0, 1.02, 0.75, pitchHz);
        expect(Number.isFinite(y)).toBe(true);
        maxAbs = Math.max(maxAbs, Math.abs(y));
        if (i > 0) {
          maxStepDiff = Math.max(maxStepDiff, Math.abs(y - prevY));
        }
        prevY = y;
        sumSq += y * y;
      }

      const rms = Math.sqrt(sumSq / totalSamples);
      expect(rms).toBeGreaterThan(0.02);
      expect(maxAbs).toBeLessThan(1.15);
      expect(maxStepDiff).toBeLessThan(0.22);
    }
  });
});
