import { ArticulatorTarget, PhonemeCode, cloneTarget } from '../dsp/types';

export interface PhonemeDefinition {
  code: PhonemeCode;
  category: 'silence' | 'vowel' | 'diphthong' | 'nasal' | 'liquid' | 'fricative' | 'stop' | 'affricate';
  target: ArticulatorTarget;
  endTarget?: ArticulatorTarget;
}

function defTarget(overrides: Partial<ArticulatorTarget>): ArticulatorTarget {
  return {
    tongueIndex: 22.0,
    tongueDiameter: 1.55,
    jawOpening: 0.55,
    lipAperture: 1.2,
    lipProtrusion: 0.1,
    velum: 0.02,
    constrictionIndex: 24.0,
    constrictionDiameter: 3.0,
    voicing: 1.0,
    tenseness: 0.65,
    frication: 0.0,
    plosiveBurst: 0.0,
    pitchHz: 146.83,
    ...overrides,
  };
}

export const PHONEME_TABLE: Record<PhonemeCode, PhonemeDefinition> = {
  SIL: {
    code: 'SIL',
    category: 'silence',
    target: defTarget({
      tongueIndex: 22.0,
      tongueDiameter: 1.5,
      jawOpening: 0.28,
      lipAperture: 0.65,
      velum: 0.03,
      voicing: 0.0,
      tenseness: 0.5,
    }),
  },

  // === MONOPHTHONGS ===
  IY: {
    code: 'IY',
    category: 'vowel',
    target: defTarget({
      tongueIndex: 29.0,
      tongueDiameter: 0.52,
      jawOpening: 0.22,
      lipAperture: 1.99,
      lipProtrusion: 0.0,
    }),
  },
  IH: {
    code: 'IH',
    category: 'vowel',
    target: defTarget({
      tongueIndex: 30.0,
      tongueDiameter: 1.15,
      jawOpening: 0.30,
      lipAperture: 1.50,
      lipProtrusion: 0.0,
    }),
  },
  EH: {
    code: 'EH',
    category: 'vowel',
    target: defTarget({
      tongueIndex: 27.7,
      tongueDiameter: 1.50,
      jawOpening: 0.80,
      lipAperture: 1.87,
      lipProtrusion: 0.0,
    }),
  },
  AE: {
    code: 'AE',
    category: 'vowel',
    target: defTarget({
      tongueIndex: 24.5,
      tongueDiameter: 1.75,
      jawOpening: 0.75,
      lipAperture: 2.50,
      lipProtrusion: 0.0,
      constrictionIndex: 11.0,
      constrictionDiameter: 1.35,
    }),
  },
  AA: {
    code: 'AA',
    category: 'vowel',
    target: defTarget({
      tongueIndex: 16.5,
      tongueDiameter: 0.42,
      jawOpening: 0.65,
      lipAperture: 2.10,
      lipProtrusion: 0.0,
    }),
  },
  AO: {
    code: 'AO',
    category: 'vowel',
    target: defTarget({
      tongueIndex: 17.2,
      tongueDiameter: 0.47,
      jawOpening: 0.41,
      lipAperture: 1.17,
      lipProtrusion: 0.47,
    }),
  },
  UH: {
    code: 'UH',
    category: 'vowel',
    target: defTarget({
      tongueIndex: 15.9,
      tongueDiameter: 0.59,
      jawOpening: 0.58,
      lipAperture: 0.70,
      lipProtrusion: 0.47,
    }),
  },
  UW: {
    code: 'UW',
    category: 'vowel',
    target: defTarget({
      tongueIndex: 21.2,
      tongueDiameter: 0.56,
      jawOpening: 0.30,
      lipAperture: 0.60,
      lipProtrusion: 0.86,
    }),
  },
  AH: {
    code: 'AH',
    category: 'vowel',
    target: defTarget({
      tongueIndex: 21.0,
      tongueDiameter: 1.20,
      jawOpening: 0.79,
      lipAperture: 1.25,
      lipProtrusion: 0.08,
    }),
  },
  ER: {
    code: 'ER',
    category: 'vowel',
    target: defTarget({
      tongueIndex: 15.8,
      tongueDiameter: 1.05,
      jawOpening: 0.54,
      lipAperture: 1.05,
      lipProtrusion: 0.49,
      constrictionIndex: 31.5,
      constrictionDiameter: 0.68,
    }),
  },

  // === NORWEGIAN MONOPHTHONGS ===
  YY: {
    code: 'YY',
    category: 'vowel',
    target: defTarget({
      tongueIndex: 31.4,
      tongueDiameter: 0.67,
      jawOpening: 0.20,
      lipAperture: 1.16,
      lipProtrusion: 0.60,
    }),
  },
  OE: {
    code: 'OE',
    category: 'vowel',
    target: defTarget({
      tongueIndex: 28.7,
      tongueDiameter: 1.33,
      jawOpening: 0.38,
      lipAperture: 1.12,
      lipProtrusion: 0.65,
    }),
  },
  UU: {
    code: 'UU',
    category: 'vowel',
    target: defTarget({
      tongueIndex: 28.4,
      tongueDiameter: 0.74,
      jawOpening: 0.27,
      lipAperture: 0.93,
      lipProtrusion: 0.82,
    }),
  },
  OO: {
    code: 'OO',
    category: 'vowel',
    target: defTarget({
      tongueIndex: 22.3,
      tongueDiameter: 0.46,
      jawOpening: 0.20,
      lipAperture: 0.78,
      lipProtrusion: 0.95,
    }),
  },
  EE: {
    code: 'EE',
    category: 'vowel',
    target: defTarget({
      tongueIndex: 28.8,
      tongueDiameter: 0.78,
      jawOpening: 0.32,
      lipAperture: 1.85,
      lipProtrusion: 0.0,
    }),
  },
  OA: {
    code: 'OA',
    category: 'vowel',
    target: defTarget({
      tongueIndex: 18.2,
      tongueDiameter: 0.45,
      jawOpening: 0.34,
      lipAperture: 0.92,
      lipProtrusion: 0.76,
    }),
  },
  SCH: {
    code: 'SCH',
    category: 'vowel',
    target: defTarget({
      tongueIndex: 24.5,
      tongueDiameter: 1.38,
      jawOpening: 0.44,
      lipAperture: 1.30,
      lipProtrusion: 0.08,
    }),
  },

  // === DIPHTHONGS (dual-target) ===
  EY: {
    code: 'EY',
    category: 'diphthong',
    target: defTarget({
      tongueIndex: 27.7,
      tongueDiameter: 1.48,
      jawOpening: 0.76,
      lipAperture: 1.85,
      lipProtrusion: 0.0,
    }),
    endTarget: defTarget({
      tongueIndex: 29.5,
      tongueDiameter: 0.65,
      jawOpening: 0.25,
      lipAperture: 1.85,
      lipProtrusion: 0.0,
    }),
  },
  AY: {
    code: 'AY',
    category: 'diphthong',
    target: defTarget({
      tongueIndex: 16.8,
      tongueDiameter: 0.48,
      jawOpening: 0.72,
      lipAperture: 2.10,
      lipProtrusion: 0.0,
    }),
    endTarget: defTarget({
      tongueIndex: 29.8,
      tongueDiameter: 0.82,
      jawOpening: 0.28,
      lipAperture: 1.72,
      lipProtrusion: 0.0,
    }),
  },
  OY: {
    code: 'OY',
    category: 'diphthong',
    target: defTarget({
      tongueIndex: 17.2,
      tongueDiameter: 0.48,
      jawOpening: 0.44,
      lipAperture: 1.15,
      lipProtrusion: 0.50,
    }),
    endTarget: defTarget({
      tongueIndex: 29.8,
      tongueDiameter: 0.82,
      jawOpening: 0.28,
      lipAperture: 1.72,
      lipProtrusion: 0.0,
    }),
  },
  OW: {
    code: 'OW',
    category: 'diphthong',
    target: defTarget({
      tongueIndex: 17.5,
      tongueDiameter: 0.56,
      jawOpening: 0.52,
      lipAperture: 1.05,
      lipProtrusion: 0.45,
    }),
    endTarget: defTarget({
      tongueIndex: 21.2,
      tongueDiameter: 0.56,
      jawOpening: 0.30,
      lipAperture: 0.60,
      lipProtrusion: 0.86,
    }),
  },
  AW: {
    code: 'AW',
    category: 'diphthong',
    target: defTarget({
      tongueIndex: 18.0,
      tongueDiameter: 0.65,
      jawOpening: 0.78,
      lipAperture: 2.15,
      lipProtrusion: 0.0,
    }),
    endTarget: defTarget({
      tongueIndex: 21.0,
      tongueDiameter: 0.58,
      jawOpening: 0.32,
      lipAperture: 0.62,
      lipProtrusion: 0.84,
    }),
  },
  EI: {
    code: 'EI',
    category: 'diphthong',
    target: defTarget({
      tongueIndex: 25.5,
      tongueDiameter: 1.65,
      jawOpening: 0.72,
      lipAperture: 2.15,
      lipProtrusion: 0.0,
    }),
    endTarget: defTarget({
      tongueIndex: 29.4,
      tongueDiameter: 0.58,
      jawOpening: 0.24,
      lipAperture: 1.92,
      lipProtrusion: 0.0,
    }),
  },
  AU: {
    code: 'AU',
    category: 'diphthong',
    target: defTarget({
      tongueIndex: 22.5,
      tongueDiameter: 1.45,
      jawOpening: 0.75,
      lipAperture: 2.05,
      lipProtrusion: 0.0,
    }),
    endTarget: defTarget({
      tongueIndex: 28.4,
      tongueDiameter: 0.74,
      jawOpening: 0.27,
      lipAperture: 0.93,
      lipProtrusion: 0.82,
    }),
  },
  OEY: {
    code: 'OEY',
    category: 'diphthong',
    target: defTarget({
      tongueIndex: 28.4,
      tongueDiameter: 1.35,
      jawOpening: 0.40,
      lipAperture: 1.12,
      lipProtrusion: 0.65,
    }),
    endTarget: defTarget({
      tongueIndex: 31.4,
      tongueDiameter: 0.67,
      jawOpening: 0.20,
      lipAperture: 1.16,
      lipProtrusion: 0.60,
    }),
  },

  // === NASALS ===
  M: {
    code: 'M',
    category: 'nasal',
    target: defTarget({
      tongueIndex: 22.0,
      tongueDiameter: 1.5,
      jawOpening: 0.24,
      lipAperture: 0.04,
      velum: 0.62,
      constrictionIndex: 42.0,
      constrictionDiameter: 0.04,
      voicing: 1.0,
      tenseness: 0.58,
    }),
  },
  N: {
    code: 'N',
    category: 'nasal',
    target: defTarget({
      tongueIndex: 33.5,
      tongueDiameter: 0.95,
      jawOpening: 0.3,
      lipAperture: 0.9,
      velum: 0.62,
      constrictionIndex: 37.5,
      constrictionDiameter: 0.04,
      voicing: 1.0,
      tenseness: 0.58,
    }),
  },
  NG: {
    code: 'NG',
    category: 'nasal',
    target: defTarget({
      tongueIndex: 20.5,
      tongueDiameter: 0.55,
      jawOpening: 0.34,
      lipAperture: 1.0,
      velum: 0.64,
      constrictionIndex: 21.0,
      constrictionDiameter: 0.04,
      voicing: 1.0,
      tenseness: 0.58,
    }),
  },

  // === LIQUIDS & GLIDES ===
  L: {
    code: 'L',
    category: 'liquid',
    target: defTarget({
      tongueIndex: 24.0,
      tongueDiameter: 1.45,
      jawOpening: 0.38,
      lipAperture: 1.25,
      lipProtrusion: 0.05,
      velum: 0.02,
      constrictionIndex: 37.5,
      constrictionDiameter: 0.52,
      voicing: 1.0,
      tenseness: 0.62,
    }),
  },
  LL: {
    code: 'LL',
    category: 'liquid',
    target: defTarget({
      tongueIndex: 31.0,
      tongueDiameter: 1.18,
      jawOpening: 0.34,
      lipAperture: 1.35,
      lipProtrusion: 0.02,
      velum: 0.02,
      constrictionIndex: 38.0,
      constrictionDiameter: 0.48,
      voicing: 1.0,
      tenseness: 0.62,
    }),
  },
  R: {
    code: 'R',
    category: 'liquid',
    target: defTarget({
      tongueIndex: 13.6,
      tongueDiameter: 1.26,
      jawOpening: 0.52,
      lipAperture: 0.78,
      lipProtrusion: 0.60,
      constrictionIndex: 31.5,
      constrictionDiameter: 0.60,
      voicing: 1.0,
      tenseness: 0.62,
    }),
  },
  RR: {
    code: 'RR',
    category: 'liquid',
    target: defTarget({
      tongueIndex: 34.0,
      tongueDiameter: 0.95,
      jawOpening: 0.36,
      lipAperture: 1.15,
      lipProtrusion: 0.10,
      constrictionIndex: 37.5,
      constrictionDiameter: 0.42,
      voicing: 0.95,
      tenseness: 0.62,
    }),
  },
  W: {
    code: 'W',
    category: 'liquid',
    target: defTarget({
      tongueIndex: 21.2,
      tongueDiameter: 0.54,
      jawOpening: 0.26,
      lipAperture: 0.45,
      lipProtrusion: 0.92,
      voicing: 1.0,
      tenseness: 0.60,
    }),
  },
  Y: {
    code: 'Y',
    category: 'liquid',
    target: defTarget({
      tongueIndex: 29.5,
      tongueDiameter: 0.46,
      jawOpening: 0.22,
      lipAperture: 1.80,
      lipProtrusion: 0.0,
      voicing: 1.0,
      tenseness: 0.62,
    }),
  },

  // === FRICATIVES ===
  S: {
    code: 'S',
    category: 'fricative',
    target: defTarget({
      tongueIndex: 34.0,
      tongueDiameter: 0.9,
      jawOpening: 0.26,
      lipAperture: 0.85,
      constrictionIndex: 37.5,
      constrictionDiameter: 0.24,
      voicing: 0.0,
      tenseness: 0.35,
      frication: 0.95,
    }),
  },
  Z: {
    code: 'Z',
    category: 'fricative',
    target: defTarget({
      tongueIndex: 34.0,
      tongueDiameter: 0.9,
      jawOpening: 0.26,
      lipAperture: 0.85,
      constrictionIndex: 37.5,
      constrictionDiameter: 0.26,
      voicing: 0.58,
      tenseness: 0.58,
      frication: 0.72,
    }),
  },
  SH: {
    code: 'SH',
    category: 'fricative',
    target: defTarget({
      tongueIndex: 30.0,
      tongueDiameter: 0.88,
      jawOpening: 0.28,
      lipAperture: 0.72,
      lipProtrusion: 0.55,
      constrictionIndex: 32.0,
      constrictionDiameter: 0.28,
      voicing: 0.0,
      tenseness: 0.35,
      frication: 1.0,
    }),
  },
  ZH: {
    code: 'ZH',
    category: 'fricative',
    target: defTarget({
      tongueIndex: 30.0,
      tongueDiameter: 0.88,
      jawOpening: 0.28,
      lipAperture: 0.72,
      lipProtrusion: 0.55,
      constrictionIndex: 32.0,
      constrictionDiameter: 0.3,
      voicing: 0.58,
      tenseness: 0.56,
      frication: 0.74,
    }),
  },
  KJ: {
    code: 'KJ',
    category: 'fricative',
    target: defTarget({
      tongueIndex: 30.5,
      tongueDiameter: 0.65,
      jawOpening: 0.28,
      lipAperture: 1.15,
      lipProtrusion: 0.05,
      constrictionIndex: 30.5,
      constrictionDiameter: 0.24,
      voicing: 0.0,
      tenseness: 0.35,
      frication: 0.92,
    }),
  },
  F: {
    code: 'F',
    category: 'fricative',
    target: defTarget({
      tongueIndex: 23.0,
      tongueDiameter: 1.45,
      jawOpening: 0.28,
      lipAperture: 0.28,
      constrictionIndex: 41.0,
      constrictionDiameter: 0.26,
      voicing: 0.0,
      tenseness: 0.35,
      frication: 0.58,
    }),
  },
  V: {
    code: 'V',
    category: 'fricative',
    target: defTarget({
      tongueIndex: 23.0,
      tongueDiameter: 1.45,
      jawOpening: 0.28,
      lipAperture: 0.3,
      constrictionIndex: 41.0,
      constrictionDiameter: 0.28,
      voicing: 0.56,
      tenseness: 0.58,
      frication: 0.42,
    }),
  },
  TH: {
    code: 'TH',
    category: 'fricative',
    target: defTarget({
      tongueIndex: 35.5,
      tongueDiameter: 0.95,
      jawOpening: 0.3,
      lipAperture: 0.88,
      constrictionIndex: 39.5,
      constrictionDiameter: 0.32,
      voicing: 0.0,
      tenseness: 0.35,
      frication: 0.54,
    }),
  },
  DH: {
    code: 'DH',
    category: 'fricative',
    target: defTarget({
      tongueIndex: 35.5,
      tongueDiameter: 0.95,
      jawOpening: 0.3,
      lipAperture: 0.88,
      constrictionIndex: 39.5,
      constrictionDiameter: 0.34,
      voicing: 0.56,
      tenseness: 0.58,
      frication: 0.34,
    }),
  },
  HH: {
    code: 'HH',
    category: 'fricative',
    target: defTarget({
      tongueIndex: 22.0,
      tongueDiameter: 1.5,
      jawOpening: 0.52,
      lipAperture: 1.18,
      constrictionIndex: 8.0,
      constrictionDiameter: 1.4,
      voicing: 0.05,
      tenseness: 0.12,
      frication: 0.55,
    }),
  },

  // === STOPS ===
  P: {
    code: 'P',
    category: 'stop',
    target: defTarget({
      tongueIndex: 22.0,
      tongueDiameter: 1.45,
      jawOpening: 0.2,
      lipAperture: 0.03,
      constrictionIndex: 42.5,
      constrictionDiameter: 0.03,
      voicing: 0.0,
      tenseness: 0.35,
      plosiveBurst: 0.85,
    }),
  },
  B: {
    code: 'B',
    category: 'stop',
    target: defTarget({
      tongueIndex: 22.0,
      tongueDiameter: 1.45,
      jawOpening: 0.22,
      lipAperture: 0.03,
      constrictionIndex: 42.5,
      constrictionDiameter: 0.03,
      voicing: 0.72,
      tenseness: 0.52,
      plosiveBurst: 0.62,
    }),
  },
  T: {
    code: 'T',
    category: 'stop',
    target: defTarget({
      tongueIndex: 34.5,
      tongueDiameter: 0.85,
      jawOpening: 0.26,
      lipAperture: 0.85,
      constrictionIndex: 37.5,
      constrictionDiameter: 0.03,
      voicing: 0.0,
      tenseness: 0.35,
      plosiveBurst: 0.92,
    }),
  },
  D: {
    code: 'D',
    category: 'stop',
    target: defTarget({
      tongueIndex: 34.5,
      tongueDiameter: 0.85,
      jawOpening: 0.28,
      lipAperture: 0.85,
      constrictionIndex: 37.5,
      constrictionDiameter: 0.03,
      voicing: 0.76,
      tenseness: 0.54,
      plosiveBurst: 0.68,
    }),
  },
  K: {
    code: 'K',
    category: 'stop',
    target: defTarget({
      tongueIndex: 21.0,
      tongueDiameter: 0.45,
      jawOpening: 0.36,
      lipAperture: 1.0,
      constrictionIndex: 21.5,
      constrictionDiameter: 0.03,
      voicing: 0.0,
      tenseness: 0.35,
      plosiveBurst: 0.9,
    }),
  },
  G: {
    code: 'G',
    category: 'stop',
    target: defTarget({
      tongueIndex: 21.0,
      tongueDiameter: 0.45,
      jawOpening: 0.38,
      lipAperture: 1.0,
      constrictionIndex: 21.5,
      constrictionDiameter: 0.03,
      voicing: 0.76,
      tenseness: 0.54,
      plosiveBurst: 0.65,
    }),
  },

  // === AFFRICATES ===
  CH: {
    code: 'CH',
    category: 'affricate',
    target: defTarget({
      tongueIndex: 31.0,
      tongueDiameter: 0.78,
      jawOpening: 0.28,
      lipAperture: 0.72,
      lipProtrusion: 0.55,
      constrictionIndex: 32.5,
      constrictionDiameter: 0.14,
      voicing: 0.0,
      tenseness: 0.35,
      frication: 0.92,
      plosiveBurst: 0.82,
    }),
  },
  JH: {
    code: 'JH',
    category: 'affricate',
    target: defTarget({
      tongueIndex: 31.0,
      tongueDiameter: 0.78,
      jawOpening: 0.28,
      lipAperture: 0.72,
      lipProtrusion: 0.55,
      constrictionIndex: 32.5,
      constrictionDiameter: 0.16,
      voicing: 0.84,
      tenseness: 0.54,
      frication: 0.72,
      plosiveBurst: 0.65,
    }),
  },
};

export const VALID_PHONEMES = new Set<PhonemeCode>(Object.keys(PHONEME_TABLE) as PhonemeCode[]);

export function isVowelPhoneme(code: PhonemeCode): boolean {
  const cat = PHONEME_TABLE[code]?.category;
  return cat === 'vowel' || cat === 'diphthong';
}

export function isDiphthongPhoneme(code: PhonemeCode): boolean {
  return PHONEME_TABLE[code]?.category === 'diphthong';
}

export function isStopPhoneme(code: PhonemeCode): boolean {
  const cat = PHONEME_TABLE[code]?.category;
  return cat === 'stop' || cat === 'affricate';
}

export function isNasalPhoneme(code: PhonemeCode): boolean {
  return PHONEME_TABLE[code]?.category === 'nasal';
}

export function buildTargetForPhoneme(
  code: PhonemeCode,
  pitchHz: number,
  coarticulateVowel?: PhonemeCode,
): { target: ArticulatorTarget; endTarget?: ArticulatorTarget } {
  const def = PHONEME_TABLE[code] ?? PHONEME_TABLE.AH;
  const target = cloneTarget(def.target);
  target.pitchHz = pitchHz;

  // Coarticulate consonants toward the upcoming vowel tongue & lip shape
  if (def.category !== 'vowel' && def.category !== 'diphthong' && def.category !== 'silence' && coarticulateVowel) {
    const vDef = PHONEME_TABLE[coarticulateVowel];
    if (vDef) {
      if (def.code === 'HH') {
        target.tongueIndex = vDef.target.tongueIndex;
        target.tongueDiameter = vDef.target.tongueDiameter;
        target.jawOpening = vDef.target.jawOpening;
        target.lipAperture = vDef.target.lipAperture;
        target.lipProtrusion = vDef.target.lipProtrusion;
      } else if (def.code === 'M' || def.code === 'P' || def.code === 'B' || def.code === 'F' || def.code === 'V') {
        // Bilabials and labiodentals pre-shape the tongue and jaw inside the mouth to the upcoming vowel
        target.tongueIndex = vDef.target.tongueIndex;
        target.tongueDiameter = vDef.target.tongueDiameter;
        target.jawOpening = vDef.target.jawOpening;
        target.lipProtrusion = vDef.target.lipProtrusion;
      } else {
        target.tongueIndex = target.tongueIndex * 0.65 + vDef.target.tongueIndex * 0.35;
        target.tongueDiameter = target.tongueDiameter * 0.65 + vDef.target.tongueDiameter * 0.35;
      }
    }
  }

  let endTarget: ArticulatorTarget | undefined;
  if (def.endTarget) {
    endTarget = cloneTarget(def.endTarget);
    endTarget.pitchHz = pitchHz;
  }

  return { target, endTarget };
}
