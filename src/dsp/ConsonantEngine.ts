import { PhonemeCode, clamp } from './types';

interface ConsonantPreset {
  fa: number;
  qa: number;
  fb: number;
  qb: number;
  fricGain: number;
  burstGain: number;
  votGain: number;
  tauSec: number;
  voiced: boolean;
  isStopOrAffricate: boolean;
}

const CONSONANT_PRESETS: Partial<Record<PhonemeCode, ConsonantPreset>> = {
  // Stops (bursts fire on release spans)
  P: { fa: 850, qa: 0.95, fb: 2150, qb: 0.95, fricGain: 0.0, burstGain: 0.62, votGain: 0.28, tauSec: 0.013, voiced: false, isStopOrAffricate: true },
  B: { fa: 850, qa: 0.95, fb: 2050, qb: 0.95, fricGain: 0.0, burstGain: 0.46, votGain: 0.0, tauSec: 0.012, voiced: true, isStopOrAffricate: true },
  T: { fa: 3750, qa: 1.25, fb: 6100, qb: 1.15, fricGain: 0.0, burstGain: 0.64, votGain: 0.30, tauSec: 0.011, voiced: false, isStopOrAffricate: true },
  D: { fa: 3650, qa: 1.25, fb: 5800, qb: 1.15, fricGain: 0.0, burstGain: 0.48, votGain: 0.0, tauSec: 0.011, voiced: true, isStopOrAffricate: true },
  K: { fa: 1850, qa: 1.45, fb: 3100, qb: 1.25, fricGain: 0.0, burstGain: 0.62, votGain: 0.32, tauSec: 0.013, voiced: false, isStopOrAffricate: true },
  G: { fa: 1800, qa: 1.45, fb: 3000, qb: 1.25, fricGain: 0.0, burstGain: 0.46, votGain: 0.0, tauSec: 0.012, voiced: true, isStopOrAffricate: true },
  // Affricates
  CH: { fa: 2550, qa: 2.0, fb: 3700, qb: 1.7, fricGain: 0.84, burstGain: 0.56, votGain: 0.0, tauSec: 0.011, voiced: false, isStopOrAffricate: true },
  JH: { fa: 2450, qa: 2.0, fb: 3550, qb: 1.7, fricGain: 0.64, burstGain: 0.42, votGain: 0.0, tauSec: 0.011, voiced: true, isStopOrAffricate: true },
  // Fricatives (high-Q crisp sibilants without broadband air hiss)
  S: { fa: 5800, qa: 3.0, fb: 7900, qb: 2.4, fricGain: 0.95, burstGain: 0.0, votGain: 0.0, tauSec: 0.007, voiced: false, isStopOrAffricate: false },
  Z: { fa: 5500, qa: 2.8, fb: 7500, qb: 2.2, fricGain: 0.64, burstGain: 0.0, votGain: 0.0, tauSec: 0.007, voiced: true, isStopOrAffricate: false },
  SH: { fa: 2550, qa: 2.6, fb: 3650, qb: 2.2, fricGain: 0.86, burstGain: 0.0, votGain: 0.0, tauSec: 0.007, voiced: false, isStopOrAffricate: false },
  ZH: { fa: 2500, qa: 2.5, fb: 3550, qb: 2.1, fricGain: 0.58, burstGain: 0.0, votGain: 0.0, tauSec: 0.007, voiced: true, isStopOrAffricate: false },
  KJ: { fa: 3450, qa: 2.6, fb: 5000, qb: 2.1, fricGain: 0.84, burstGain: 0.0, votGain: 0.0, tauSec: 0.007, voiced: false, isStopOrAffricate: false },
  F: { fa: 1850, qa: 0.95, fb: 4600, qb: 1.05, fricGain: 0.64, burstGain: 0.0, votGain: 0.0, tauSec: 0.007, voiced: false, isStopOrAffricate: false },
  V: { fa: 1800, qa: 0.95, fb: 4400, qb: 1.05, fricGain: 0.46, burstGain: 0.0, votGain: 0.0, tauSec: 0.007, voiced: true, isStopOrAffricate: false },
  TH: { fa: 2900, qa: 1.0, fb: 5600, qb: 1.1, fricGain: 0.64, burstGain: 0.0, votGain: 0.0, tauSec: 0.007, voiced: false, isStopOrAffricate: false },
  DH: { fa: 2800, qa: 1.0, fb: 5200, qb: 1.1, fricGain: 0.44, burstGain: 0.0, votGain: 0.0, tauSec: 0.007, voiced: true, isStopOrAffricate: false },
  HH: { fa: 1150, qa: 0.85, fb: 2450, qb: 1.0, fricGain: 0.54, burstGain: 0.0, votGain: 0.0, tauSec: 0.007, voiced: false, isStopOrAffricate: false },
};

/**
 * Klatt-grade dual-band dry consonant burst & fricative synthesizer.
 * Drives a close-miked dry consonant bus bypassing hall reverb for crisp choral diction.
 * Zero per-sample heap allocations and deterministic PRNG.
 */
export class ConsonantEngine {
  private readonly sampleRate: number;
  private readonly initialSeed: number;
  private rngState: number;

  private readonly attCoeff: number;
  private readonly relCoeff: number;
  private readonly votDecay: number;
  private readonly burstAttInc: number;

  private env = 0;
  private burstEnv = 0;
  private burstDecay = 0.99;
  private burstAttack = 1.0;
  private votEnv = 0;
  private lastBurstSpanId = -1;
  private lastPresetCode = '';

  // Dual-band constant-peak-gain bandpass biquads
  private aB0 = 0;
  private aB2 = 0;
  private aA1 = 0;
  private aA2 = 0;
  private aX1 = 0;
  private aX2 = 0;
  private aY1 = 0;
  private aY2 = 0;

  private bB0 = 0;
  private bB2 = 0;
  private bA1 = 0;
  private bA2 = 0;
  private bX1 = 0;
  private bX2 = 0;
  private bY1 = 0;
  private bY2 = 0;

  // Dedicated VOT aspiration bandpass (~1600 Hz, Q=0.65)
  private vB0 = 0;
  private vB2 = 0;
  private vA1 = 0;
  private vA2 = 0;
  private vX1 = 0;
  private vX2 = 0;
  private vY1 = 0;
  private vY2 = 0;
  private outLp = 0;

  public lastEnergy = 0;

  constructor(sampleRate: number, seed = 6151) {
    this.sampleRate = sampleRate;
    this.initialSeed = (seed >>> 0) || 1;
    this.rngState = this.initialSeed;
    this.attCoeff = 1 - Math.exp(-1 / (sampleRate * 0.004));
    this.relCoeff = 1 - Math.exp(-1 / (sampleRate * 0.008));
    this.votDecay = Math.exp(-1 / (sampleRate * 0.013));
    this.burstAttInc = 1 / Math.max(1, Math.round(sampleRate * 0.0035));
    this.initVotFilter();
    this.tuneDualBands(3800, 1.6, 6400, 1.5);
  }

  private initVotFilter(): void {
    const fc = Math.min(1600, this.sampleRate * 0.42);
    const q = 0.65;
    const w0 = (2 * Math.PI * fc) / this.sampleRate;
    const alpha = Math.sin(w0) / (2 * q);
    const cosW0 = Math.cos(w0);
    const a0 = 1 + alpha;
    this.vB0 = alpha / a0;
    this.vB2 = -alpha / a0;
    this.vA1 = (-2 * cosW0) / a0;
    this.vA2 = (1 - alpha) / a0;
  }

  private tuneDualBands(fa: number, qa: number, fb: number, qb: number): void {
    const maxFc = this.sampleRate * 0.44;
    const f1 = clamp(fa, 350, maxFc);
    const q1 = clamp(qa, 0.5, 4.0);
    const w1 = (2 * Math.PI * f1) / this.sampleRate;
    const al1 = Math.sin(w1) / (2 * q1);
    const cw1 = Math.cos(w1);
    const a0_1 = 1 + al1;
    this.aB0 = al1 / a0_1;
    this.aB2 = -al1 / a0_1;
    this.aA1 = (-2 * cw1) / a0_1;
    this.aA2 = (1 - al1) / a0_1;

    const f2 = clamp(fb, 450, maxFc);
    const q2 = clamp(qb, 0.5, 4.0);
    const w2 = (2 * Math.PI * f2) / this.sampleRate;
    const al2 = Math.sin(w2) / (2 * q2);
    const cw2 = Math.cos(w2);
    const a0_2 = 1 + al2;
    this.bB0 = al2 / a0_2;
    this.bB2 = -al2 / a0_2;
    this.bA1 = (-2 * cw2) / a0_2;
    this.bA2 = (1 - al2) / a0_2;
  }

  public reset(seed = this.initialSeed): void {
    this.rngState = (seed >>> 0) || 1;
    this.env = 0;
    this.burstEnv = 0;
    this.burstAttack = 1.0;
    this.votEnv = 0;
    this.lastBurstSpanId = -1;
    this.lastPresetCode = '';
    this.aX1 = 0;
    this.aX2 = 0;
    this.aY1 = 0;
    this.aY2 = 0;
    this.bX1 = 0;
    this.bX2 = 0;
    this.bY1 = 0;
    this.bY2 = 0;
    this.vX1 = 0;
    this.vX2 = 0;
    this.vY1 = 0;
    this.vY2 = 0;
    this.outLp = 0;
    this.lastEnergy = 0;
  }

  public step(
    phoneme: PhonemeCode | string,
    isRelease: boolean,
    isOnset: boolean,
    spanId: number,
    glottal: number,
    gainScale: number,
  ): number {
    const code = phoneme as PhonemeCode;
    const preset = CONSONANT_PRESETS[code];

    if (preset && phoneme !== this.lastPresetCode) {
      this.lastPresetCode = phoneme;
      this.tuneDualBands(preset.fa, preset.qa, preset.fb, preset.qb);
    }

    if (preset && preset.isStopOrAffricate && isRelease && spanId !== this.lastBurstSpanId) {
      this.lastBurstSpanId = spanId;
      const codaBurstScale = isOnset ? 1.0 : 0.42;
      this.burstEnv = preset.burstGain * codaBurstScale;
      this.burstAttack = 0.0;
      this.burstDecay = Math.exp(-1 / (this.sampleRate * preset.tauSec));
      if (preset.votGain > 0 && isOnset) {
        this.votEnv = preset.votGain;
      }
    }

    const targetEnv = preset
      ? preset.isStopOrAffricate
        ? isRelease
          ? preset.fricGain
          : 0
        : preset.fricGain
      : 0;

    const coeff = targetEnv > this.env ? this.attCoeff : this.relCoeff;
    this.env += (targetEnv - this.env) * coeff;
    if (this.env < 1e-5 && targetEnv === 0) this.env = 0;

    if (this.env === 0 && this.burstEnv === 0 && this.votEnv === 0) {
      this.lastEnergy *= 0.94;
      if (this.lastEnergy < 1e-6) this.lastEnergy = 0;
      return 0;
    }

    // Inline xorshift32 PRNG
    let rx = this.rngState;
    rx ^= rx << 13;
    rx ^= rx >>> 17;
    rx ^= rx << 5;
    this.rngState = rx >>> 0;
    const white = this.rngState / 2147483648.0 - 1.0;

    let yA = this.aB0 * white + this.aB2 * this.aX2 - this.aA1 * this.aY1 - this.aA2 * this.aY2;
    if (yA > -1e-20 && yA < 1e-20) yA = 0;
    this.aX2 = this.aX1;
    this.aX1 = white;
    this.aY2 = this.aY1;
    this.aY1 = yA;

    let yB = this.bB0 * white + this.bB2 * this.bX2 - this.bA1 * this.bY1 - this.bA2 * this.bY2;
    if (yB > -1e-20 && yB < 1e-20) yB = 0;
    this.bX2 = this.bX1;
    this.bX1 = white;
    this.bY2 = this.bY1;
    this.bY1 = yB;

    let yV = this.vB0 * white + this.vB2 * this.vX2 - this.vA1 * this.vY1 - this.vA2 * this.vY2;
    if (yV > -1e-20 && yV < 1e-20) yV = 0;
    this.vX2 = this.vX1;
    this.vX1 = white;
    this.vY2 = this.vY1;
    this.vY1 = yV;

    const dualBand = yA * 0.65 + yB * 0.50;
    const voicedMod =
      preset && preset.voiced ? 0.55 + 0.45 * clamp(Math.abs(glottal) * 2.5, 0, 1) : 1.0;

    if (this.burstAttack < 1.0) {
      this.burstAttack += this.burstAttInc;
      if (this.burstAttack > 1.0) this.burstAttack = 1.0;
    }

    const fricOut = dualBand * this.env * voicedMod;
    const burstOut = dualBand * this.burstEnv * this.burstAttack;
    const votOut = yV * this.votEnv * this.burstAttack;

    this.burstEnv *= this.burstDecay;
    if (this.burstEnv < 1e-4) this.burstEnv = 0;
    this.votEnv *= this.votDecay;
    if (this.votEnv < 1e-4) this.votEnv = 0;

    // 1-pole ultrasonic tame (~11 kHz) keeping 5.8-8 kHz /S/ sibilants crisp
    const rawPre = fricOut + burstOut + votOut;
    let lp = this.outLp + (rawPre - this.outLp) * 0.80;
    if (lp > -1e-20 && lp < 1e-20) lp = 0;
    this.outLp = lp;

    const raw = lp * 0.22 * gainScale;
    const clamped = !Number.isFinite(raw) ? 0 : raw > 1.2 ? 1.2 : raw < -1.2 ? -1.2 : raw;
    this.lastEnergy = this.lastEnergy * 0.96 + Math.abs(clamped) * 0.16;
    return clamped;
  }
}
