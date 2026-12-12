import { describe, expect, it } from 'vitest';
import { ArticulatorController } from '../src/dsp/ArticulatorController';
import { ChoirEngine } from '../src/dsp/ChoirEngine';
import { Glottis } from '../src/dsp/Glottis';
import { HallReverb } from '../src/dsp/HallReverb';
import { VocalTract } from '../src/dsp/VocalTract';
import { DEFAULT_SAMPLE_RATE, createDefaultTarget } from '../src/dsp/types';
import { PHONEME_TABLE } from '../src/sequencer/PhonemeTable';
import { compileChoirScore } from '../src/sequencer/ChoirScheduler';
import { DEMO_SONGS } from '../src/sequencer/demoSongs';

function computeFormantPeaks(tract: VocalTract, targetVowel: 'IY' | 'AA' | 'UW'): number[] {
  const sr = DEFAULT_SAMPLE_RATE;
  const dt = 1 / sr;
  const target = { ...PHONEME_TABLE[targetVowel].target, pitchHz: 120 };
  tract.reset(101);
  // Settle anatomy and feed unit impulse
  const N = 2048;
  const ir = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    ir[i] = tract.step(i === 0 ? 1.0 : 0.0, target, 1.0, dt);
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
    if (selected.every((f) => Math.abs(f - cand.freq) >= 350)) {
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

  it('produces distinct vowel formant signatures for /IY/, /AA/, and /UW/', () => {
    const tract = new VocalTract(DEFAULT_SAMPLE_RATE, 55);
    const peaksIY = computeFormantPeaks(tract, 'IY');
    const peaksAA = computeFormantPeaks(tract, 'AA');
    const peaksUW = computeFormantPeaks(tract, 'UW');

    expect(peaksIY.length).toBeGreaterThanOrEqual(2);
    expect(peaksAA.length).toBeGreaterThanOrEqual(2);
    expect(peaksUW.length).toBeGreaterThanOrEqual(2);

    // /AA/ has noticeably higher F1 than /IY/ and /UW/
    expect(peaksAA[0]).toBeGreaterThan(peaksIY[0] + 200);
    expect(peaksAA[0]).toBeGreaterThan(peaksUW[0] + 250);

    // /IY/ has much higher F2 than /UW/ and /AA/
    expect(peaksIY[1]).toBeGreaterThan(peaksUW[1] + 700);
    expect(peaksIY[1]).toBeGreaterThan(peaksAA[1] + 450);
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
  it('renders Midnight Barbershop cleanly in 800-sample blocks and matches bit-for-bit on rerun', () => {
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
});
