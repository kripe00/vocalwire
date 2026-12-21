import { PhonemeCode, clamp } from './types';

// [f1, bw1, f2, bw2, f3, bw3, f4, bw4] in Hz for a neutral 1.0x vocal tract
type FormantTuple = readonly [number, number, number, number, number, number, number, number];

const PHONEME_FORMANTS: Partial<Record<PhonemeCode, FormantTuple>> = {
  // English monophthongs
  IY: [280, 55, 2280, 95, 3000, 140, 3650, 210],
  IH: [400, 60, 1980, 95, 2550, 130, 3550, 210],
  EH: [530, 65, 1840, 100, 2480, 135, 3520, 210],
  AE: [660, 75, 1720, 105, 2410, 140, 3500, 210],
  AA: [730, 80, 1090, 95, 2440, 140, 3450, 210],
  AO: [570, 70, 860, 85, 2410, 135, 3400, 200],
  UH: [440, 65, 1020, 90, 2240, 130, 3350, 200],
  UW: [300, 55, 840, 85, 2240, 130, 3300, 200],
  AH: [600, 75, 1220, 95, 2450, 140, 3480, 210],
  ER: [490, 65, 1350, 95, 1690, 110, 3250, 190],
  // Norwegian monophthongs
  YY: [270, 60, 2020, 95, 2320, 125, 3450, 200],
  OE: [415, 78, 1540, 100, 2240, 128, 3400, 200],
  UU: [285, 62, 1660, 95, 2160, 128, 3360, 200],
  OO: [290, 72, 690, 102, 2240, 130, 3300, 200],
  EE: [365, 58, 2140, 95, 2780, 135, 3580, 210],
  OA: [445, 62, 760, 82, 2360, 130, 3360, 200],
  SCH: [465, 68, 1520, 98, 2480, 138, 3480, 210],
  // Diphthongs (start targets)
  EY: [520, 65, 1860, 100, 2480, 135, 3540, 210],
  AY: [720, 75, 1120, 95, 2440, 140, 3460, 210],
  OY: [560, 70, 870, 85, 2410, 135, 3400, 200],
  OW: [500, 65, 920, 85, 2340, 135, 3360, 200],
  AW: [690, 75, 1220, 95, 2420, 140, 3460, 210],
  EI: [625, 72, 1740, 100, 2460, 138, 3500, 210],
  AU: [640, 72, 1520, 98, 2400, 135, 3440, 210],
  OEY: [460, 65, 1520, 95, 2240, 130, 3400, 200],
  // Liquids, glides & nasals
  L: [360, 70, 1080, 100, 2650, 150, 3520, 210],
  LL: [345, 68, 1620, 100, 2680, 145, 3550, 210],
  R: [420, 70, 1280, 100, 1650, 120, 3250, 195],
  RR: [380, 75, 1420, 105, 1850, 130, 3380, 210],
  W: [300, 60, 760, 90, 2220, 135, 3300, 200],
  Y: [265, 55, 2320, 95, 3000, 140, 3650, 210],
  M: [260, 88, 980, 195, 2200, 260, 3350, 320],
  N: [270, 88, 1580, 195, 2350, 260, 3400, 320],
  NG: [270, 88, 1150, 195, 2200, 260, 3350, 320],
  // Place-of-articulation consonant formant loci for crisp CV/VC sweeps
  P: [220, 90, 720, 120, 2100, 160, 3300, 220],
  B: [220, 90, 720, 120, 2100, 160, 3300, 220],
  F: [220, 90, 720, 120, 2100, 160, 3300, 220],
  V: [220, 90, 720, 120, 2100, 160, 3300, 220],
  T: [260, 90, 1820, 120, 2650, 160, 3550, 220],
  D: [260, 90, 1820, 120, 2650, 160, 3550, 220],
  S: [260, 90, 1820, 120, 2650, 160, 3550, 220],
  Z: [260, 90, 1820, 120, 2650, 160, 3550, 220],
  TH: [280, 90, 1580, 120, 2550, 160, 3500, 220],
  DH: [280, 90, 1580, 120, 2550, 160, 3500, 220],
  SH: [260, 90, 2050, 120, 2600, 160, 3520, 220],
  ZH: [260, 90, 2050, 120, 2600, 160, 3520, 220],
  CH: [260, 90, 2050, 120, 2600, 160, 3520, 220],
  JH: [260, 90, 2050, 120, 2600, 160, 3520, 220],
  KJ: [260, 90, 2280, 120, 2950, 160, 3560, 220],
  K: [260, 90, 1950, 120, 2320, 150, 3420, 220],
  G: [260, 90, 1950, 120, 2320, 150, 3420, 220],
};

const CONSONANT_LOCUS_SET = new Set<PhonemeCode>([
  'P', 'B', 'F', 'V',
  'T', 'D', 'S', 'Z',
  'TH', 'DH',
  'SH', 'ZH', 'CH', 'JH', 'KJ',
  'K', 'G',
]);

const DIPHTHONG_END_FORMANTS: Partial<Record<PhonemeCode, FormantTuple>> = {
  EY: PHONEME_FORMANTS.IY,
  AY: PHONEME_FORMANTS.IH,
  OY: PHONEME_FORMANTS.IH,
  OW: PHONEME_FORMANTS.UW,
  AW: PHONEME_FORMANTS.UW,
  EI: PHONEME_FORMANTS.IY,
  AU: PHONEME_FORMANTS.UU,
  OEY: PHONEME_FORMANTS.YY,
};

const NEUTRAL_FORMANTS: FormantTuple = [550, 80, 1450, 110, 2450, 150, 3450, 210];

/**
 * Zero-allocation 5-stage Klatt (1980) cascade formant resonator (F1 -> F2 -> F3 -> F4 -> F5).
 * Produces textbook vowel spectral tilt without metallic upper-formant buzz on back vowels
 * or inter-formant zeros.
 */
export class FormantClarifier {
  private readonly sampleRate: number;
  private readonly twoPiOverSr: number;
  private readonly minusPiOverSr: number;

  private prevGlot = 0;
  private prevD1 = 0;

  private y1_1 = 0;
  private y1_2 = 0;
  private y2_1 = 0;
  private y2_2 = 0;
  private y3_1 = 0;
  private y3_2 = 0;
  private y4_1 = 0;
  private y4_2 = 0;
  private y5_1 = 0;
  private y5_2 = 0;

  private b0_1 = 0;
  private a1_1 = 0;
  private a2_1 = 0;
  private b0_2 = 0;
  private a1_2 = 0;
  private a2_2 = 0;
  private b0_3 = 0;
  private a1_3 = 0;
  private a2_3 = 0;
  private b0_4 = 0;
  private a1_4 = 0;
  private a2_4 = 0;
  private b0_5 = 0;
  private a1_5 = 0;
  private a2_5 = 0;

  private currF1 = 550;
  private currBw1 = 80;
  private currF2 = 1450;
  private currBw2 = 110;
  private currF3 = 2450;
  private currBw3 = 150;
  private currF4 = 3450;
  private currBw4 = 210;
  private currGain = 0;
  private currComp = 1.0;
  private currD2Coeff = 0.72;
  private sweepDamp1 = 0;
  private sweepDamp2 = 0;
  private sweepDamp3 = 0;

  private controlCounter = 0;

  constructor(sampleRate: number) {
    this.sampleRate = sampleRate;
    this.twoPiOverSr = (2 * Math.PI) / sampleRate;
    this.minusPiOverSr = -Math.PI / sampleRate;
    this.updateCoefficients();
  }

  public reset(): void {
    this.prevGlot = 0;
    this.prevD1 = 0;
    this.y1_1 = 0;
    this.y1_2 = 0;
    this.y2_1 = 0;
    this.y2_2 = 0;
    this.y3_1 = 0;
    this.y3_2 = 0;
    this.y4_1 = 0;
    this.y4_2 = 0;
    this.y5_1 = 0;
    this.y5_2 = 0;
    this.currF1 = 550;
    this.currBw1 = 80;
    this.currF2 = 1450;
    this.currBw2 = 110;
    this.currF3 = 2450;
    this.currBw3 = 150;
    this.currF4 = 3450;
    this.currBw4 = 210;
    this.currGain = 0;
    this.currComp = 1.0;
    this.currD2Coeff = 0.72;
    this.sweepDamp1 = 0;
    this.sweepDamp2 = 0;
    this.sweepDamp3 = 0;
    this.controlCounter = 0;
    this.updateCoefficients();
  }

  private updateCoefficients(): void {
    const maxFreq = this.sampleRate * 0.42;

    const f1 = clamp(this.currF1, 145, maxFreq);
    const bw1 = clamp(this.currBw1 + this.sweepDamp1 * 3.5, 62, 380);
    const r1 = Math.exp(this.minusPiOverSr * bw1);
    this.a1_1 = -2 * r1 * Math.cos(this.twoPiOverSr * f1);
    this.a2_1 = r1 * r1;
    this.b0_1 = 1 + this.a1_1 + this.a2_1;

    const f2 = clamp(this.currF2, 500, maxFreq);
    const bw2 = clamp(this.currBw2 + this.sweepDamp2 * 4.5, 92, 480);
    const r2 = Math.exp(this.minusPiOverSr * bw2);
    this.a1_2 = -2 * r2 * Math.cos(this.twoPiOverSr * f2);
    this.a2_2 = r2 * r2;
    this.b0_2 = 1 + this.a1_2 + this.a2_2;

    const f3 = clamp(this.currF3, 1200, maxFreq);
    const bw3 = clamp(this.currBw3 + this.sweepDamp3 * 4.5, 130, 620);
    const r3 = Math.exp(this.minusPiOverSr * bw3);
    this.a1_3 = -2 * r3 * Math.cos(this.twoPiOverSr * f3);
    this.a2_3 = r3 * r3;
    this.b0_3 = 1 + this.a1_3 + this.a2_3;

    const f4 = clamp(this.currF4, 2400, maxFreq);
    const r4 = Math.exp(this.minusPiOverSr * clamp(this.currBw4, 110, 650));
    this.a1_4 = -2 * r4 * Math.cos(this.twoPiOverSr * f4);
    this.a2_4 = r4 * r4;
    this.b0_4 = 1 + this.a1_4 + this.a2_4;

    const f5 = Math.min(4450, maxFreq);
    const r5 = Math.exp(this.minusPiOverSr * 300);
    this.a1_5 = -2 * r5 * Math.cos(this.twoPiOverSr * f5);
    this.a2_5 = r5 * r5;
    this.b0_5 = 1 + this.a1_5 + this.a2_5;
  }

  public getCurrentFormants(): [number, number, number] {
    return [this.currF1, this.currF2, this.currF3];
  }

  public step(
    glottal: number,
    phoneme: PhonemeCode | string,
    diphthongBlend: number,
    voicing: number,
    effectiveTractScale: number,
    dictionClarity: number,
    pitchHz = 160,
  ): number {
    if ((this.controlCounter & 3) === 0) {
      const code = phoneme as PhonemeCode;
      const base = PHONEME_FORMANTS[code];
      const hasPhoneme = base !== undefined;
      const isLocus = CONSONANT_LOCUS_SET.has(code);
      const isTapR = code === 'RR';
      const isTapClosure = isTapR && voicing < 0.45;
      const src = base ?? NEUTRAL_FORMANTS;
      const end = hasPhoneme && diphthongBlend > 0 ? DIPHTHONG_END_FORMANTS[code] : undefined;

      const clarityPull = effectiveTractScale > 1.04 ? 0.32 : 0.68;
      const unifiedScale = clamp(
        1.0 + (effectiveTractScale - 1.0) * (1.0 - clamp(dictionClarity, 0, 1) * clarityPull),
        0.78,
        1.42,
      );
      const invScale = 1.0 / unifiedScale;

      let tf1 = src[0];
      let tbw1 = src[1];
      let tf2 = src[2];
      let tbw2 = src[3];
      let tf3 = src[4];
      let tbw3 = src[5];
      let tf4 = src[6];
      let tbw4 = src[7];

      if (end) {
        const b = clamp(diphthongBlend, 0, 1);
        tf1 += (end[0] - tf1) * b;
        tbw1 += (end[1] - tbw1) * b;
        tf2 += (end[2] - tf2) * b;
        tbw2 += (end[3] - tbw2) * b;
        tf3 += (end[4] - tf3) * b;
        tbw3 += (end[5] - tbw3) * b;
        tf4 += (end[6] - tf4) * b;
        tbw4 += (end[7] - tbw4) * b;
      }

      const isNasal = code === 'M' || code === 'N' || code === 'NG';
      const isFastConsonant =
        isLocus ||
        isTapR ||
        isNasal ||
        code === 'LL' ||
        code === 'L' ||
        code === 'Y' ||
        code === 'W';
      const alpha = isLocus ? 0.068 : isTapR ? 0.062 : isFastConsonant ? 0.050 : 0.014;
      if (isTapClosure) {
        tf1 = 240;
        tf2 = 1680;
      }
      const bwTighten = !isLocus && !isNasal ? 1.0 - 0.14 * clamp(dictionClarity, 0, 1) : 1.0;
      const scaledF1 = tf1 * invScale;
      const scaledF2 = tf2 * invScale;
      const tunedF1 =
        !isLocus && !isTapClosure && pitchHz > scaledF1 * 0.92
          ? Math.min(scaledF2 * 0.78, Math.max(scaledF1, pitchHz * 0.96))
          : scaledF1;
      const df1 = clamp((tunedF1 - this.currF1) * alpha, -18, 18);
      const df2 = clamp((scaledF2 - this.currF2) * alpha, -42, 42);
      const df3 = clamp((tf3 * invScale - this.currF3) * alpha, -55, 55);
      const df4 = clamp((tf4 * invScale - this.currF4) * alpha, -65, 65);
      this.currF1 += df1;
      this.currBw1 += (tbw1 * bwTighten - this.currBw1) * alpha;
      this.currF2 += df2;
      this.currBw2 += (tbw2 * bwTighten - this.currBw2) * alpha;
      this.currF3 += df3;
      this.currBw3 += (tbw3 * bwTighten - this.currBw3) * alpha;
      this.currF4 += df4;
      this.currBw4 += (tbw4 - this.currBw4) * alpha;

      const absDf1 = Math.abs(df1);
      const absDf2 = Math.abs(df2);
      const absDf3 = Math.abs(df3);
      this.sweepDamp1 += (absDf1 - this.sweepDamp1) * (absDf1 > this.sweepDamp1 ? 0.35 : 0.06);
      this.sweepDamp2 += (absDf2 - this.sweepDamp2) * (absDf2 > this.sweepDamp2 ? 0.35 : 0.06);
      this.sweepDamp3 += (absDf3 - this.sweepDamp3) * (absDf3 > this.sweepDamp3 ? 0.35 : 0.06);

      const pitchComp = clamp(Math.pow(150 / Math.max(40, pitchHz), 0.48), 0.62, 1.85);
      const targetComp =
        !isLocus && !isTapClosure
          ? clamp(
              Math.pow(500 / Math.max(200, tunedF1), 0.78) *
                Math.pow(Math.max(350, scaledF2 - tunedF1) / 850, 0.30) *
                pitchComp,
              0.45,
              3.60,
            )
          : 1.0;
      this.currComp += (targetComp - this.currComp) * alpha;

      const targetGain = hasPhoneme
        ? isLocus
          ? clamp(voicing, 0, 1) * 0.18
          : isTapClosure
            ? clamp(voicing, 0, 1) * 0.42
            : clamp(voicing, 0, 1) * (isNasal ? 0.58 : 1.0)
        : 0.0;
      const gainAlpha = isTapR ? 0.13 : 0.038;
      this.currGain += (targetGain - this.currGain) * gainAlpha;
      const targetD2 = 0.72 - 0.30 * clamp((effectiveTractScale - 1.05) / 0.25, 0, 1);
      this.currD2Coeff += (targetD2 - this.currD2Coeff) * 0.026;
      this.updateCoefficients();
    }
    this.controlCounter++;

    // 2-stage lip radiation & higher-pole spectral pre-emphasis (relaxed slightly for deep Bass tracts)
    const d1 = glottal - 0.96 * this.prevGlot;
    this.prevGlot = glottal;
    const d2 = d1 - this.currD2Coeff * this.prevD1;
    this.prevD1 = d1;

    let y1 = this.b0_1 * d2 - this.a1_1 * this.y1_1 - this.a2_1 * this.y1_2;
    if (y1 > -1e-20 && y1 < 1e-20) y1 = 0;
    this.y1_2 = this.y1_1;
    this.y1_1 = y1;

    let y2 = this.b0_2 * y1 - this.a1_2 * this.y2_1 - this.a2_2 * this.y2_2;
    if (y2 > -1e-20 && y2 < 1e-20) y2 = 0;
    this.y2_2 = this.y2_1;
    this.y2_1 = y2;

    let y3 = this.b0_3 * y2 - this.a1_3 * this.y3_1 - this.a2_3 * this.y3_2;
    if (y3 > -1e-20 && y3 < 1e-20) y3 = 0;
    this.y3_2 = this.y3_1;
    this.y3_1 = y3;

    let y4 = this.b0_4 * y3 - this.a1_4 * this.y4_1 - this.a2_4 * this.y4_2;
    if (y4 > -1e-20 && y4 < 1e-20) y4 = 0;
    this.y4_2 = this.y4_1;
    this.y4_1 = y4;

    let y5 = this.b0_5 * y4 - this.a1_5 * this.y5_1 - this.a2_5 * this.y5_2;
    if (y5 > -1e-20 && y5 < 1e-20) y5 = 0;
    this.y5_2 = this.y5_1;
    this.y5_1 = y5;

    const out = y5 * 8.8 * this.currGain * this.currComp;
    if (!Number.isFinite(out)) return 0;
    return out > 1.5 ? 1.5 : out < -1.5 ? -1.5 : out;
  }
}
