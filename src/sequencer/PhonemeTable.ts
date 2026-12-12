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
      tongueIndex: 30.5,
      tongueDiameter: 0.48,
      jawOpening: 0.30,
      lipAperture: 1.25,
      lipProtrusion: 0.0,
    }),
  },
  IH: {
    code: 'IH',
    category: 'vowel',
    target: defTarget({
      tongueIndex: 29.0,
      tongueDiameter: 0.96,
      jawOpening: 0.44,
      lipAperture: 1.24,
      lipProtrusion: 0.05,
    }),
  },
  EH: {
    code: 'EH',
    category: 'vowel',
    target: defTarget({
      tongueIndex: 27.0,
      tongueDiameter: 1.22,
      jawOpening: 0.62,
      lipAperture: 1.38,
      lipProtrusion: 0.05,
    }),
  },
  AE: {
    code: 'AE',
    category: 'vowel',
    target: defTarget({
      tongueIndex: 23.0,
      tongueDiameter: 1.48,
      jawOpening: 0.82,
      lipAperture: 1.58,
      lipProtrusion: 0.04,
    }),
  },
  AA: {
    code: 'AA',
    category: 'vowel',
    target: defTarget({
      tongueIndex: 15.8,
      tongueDiameter: 0.65,
      jawOpening: 0.88,
      lipAperture: 1.45,
      lipProtrusion: 0.05,
    }),
  },
  AO: {
    code: 'AO',
    category: 'vowel',
    target: defTarget({
      tongueIndex: 16.0,
      tongueDiameter: 0.84,
      jawOpening: 0.68,
      lipAperture: 0.88,
      lipProtrusion: 0.55,
    }),
  },
  UH: {
    code: 'UH',
    category: 'vowel',
    target: defTarget({
      tongueIndex: 19.5,
      tongueDiameter: 1.05,
      jawOpening: 0.44,
      lipAperture: 0.72,
      lipProtrusion: 0.45,
    }),
  },
  UW: {
    code: 'UW',
    category: 'vowel',
    target: defTarget({
      tongueIndex: 18.0,
      tongueDiameter: 0.78,
      jawOpening: 0.36,
      lipAperture: 0.42,
      lipProtrusion: 0.82,
    }),
  },
  AH: {
    code: 'AH',
    category: 'vowel',
    target: defTarget({
      tongueIndex: 21.0,
      tongueDiameter: 1.52,
      jawOpening: 0.58,
      lipAperture: 1.25,
      lipProtrusion: 0.1,
    }),
  },
  ER: {
    code: 'ER',
    category: 'vowel',
    target: defTarget({
      tongueIndex: 25.5,
      tongueDiameter: 1.15,
      jawOpening: 0.46,
      lipAperture: 0.82,
      lipProtrusion: 0.45,
      constrictionIndex: 33.5,
      constrictionDiameter: 0.88,
    }),
  },

  // === DIPHTHONGS (dual-target) ===
  EY: {
    code: 'EY',
    category: 'diphthong',
    target: defTarget({
      tongueIndex: 27.5,
      tongueDiameter: 1.12,
      jawOpening: 0.58,
      lipAperture: 1.32,
      lipProtrusion: 0.05,
    }),
    endTarget: defTarget({
      tongueIndex: 31.5,
      tongueDiameter: 0.66,
      jawOpening: 0.36,
      lipAperture: 1.16,
      lipProtrusion: 0.0,
    }),
  },
  AY: {
    code: 'AY',
    category: 'diphthong',
    target: defTarget({
      tongueIndex: 15.5,
      tongueDiameter: 0.74,
      jawOpening: 0.86,
      lipAperture: 1.66,
      lipProtrusion: 0.05,
    }),
    endTarget: defTarget({
      tongueIndex: 30.8,
      tongueDiameter: 0.72,
      jawOpening: 0.38,
      lipAperture: 1.18,
      lipProtrusion: 0.0,
    }),
  },
  OY: {
    code: 'OY',
    category: 'diphthong',
    target: defTarget({
      tongueIndex: 16.2,
      tongueDiameter: 0.85,
      jawOpening: 0.64,
      lipAperture: 0.82,
      lipProtrusion: 0.62,
    }),
    endTarget: defTarget({
      tongueIndex: 31.0,
      tongueDiameter: 0.72,
      jawOpening: 0.38,
      lipAperture: 1.18,
      lipProtrusion: 0.0,
    }),
  },
  OW: {
    code: 'OW',
    category: 'diphthong',
    target: defTarget({
      tongueIndex: 17.5,
      tongueDiameter: 0.94,
      jawOpening: 0.56,
      lipAperture: 0.78,
      lipProtrusion: 0.58,
    }),
    endTarget: defTarget({
      tongueIndex: 18.2,
      tongueDiameter: 0.78,
      jawOpening: 0.36,
      lipAperture: 0.44,
      lipProtrusion: 0.84,
    }),
  },
  AW: {
    code: 'AW',
    category: 'diphthong',
    target: defTarget({
      tongueIndex: 15.5,
      tongueDiameter: 0.76,
      jawOpening: 0.84,
      lipAperture: 1.62,
      lipProtrusion: 0.08,
    }),
    endTarget: defTarget({
      tongueIndex: 18.2,
      tongueDiameter: 0.8,
      jawOpening: 0.36,
      lipAperture: 0.46,
      lipProtrusion: 0.8,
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
      tongueIndex: 33.0,
      tongueDiameter: 0.92,
      jawOpening: 0.42,
      lipAperture: 1.15,
      velum: 0.02,
      constrictionIndex: 36.5,
      constrictionDiameter: 0.72,
      voicing: 1.0,
      tenseness: 0.62,
    }),
  },
  R: {
    code: 'R',
    category: 'liquid',
    target: defTarget({
      tongueIndex: 25.0,
      tongueDiameter: 1.05,
      jawOpening: 0.42,
      lipAperture: 0.78,
      lipProtrusion: 0.52,
      constrictionIndex: 32.5,
      constrictionDiameter: 0.78,
      voicing: 1.0,
      tenseness: 0.62,
    }),
  },
  W: {
    code: 'W',
    category: 'liquid',
    target: defTarget({
      tongueIndex: 18.0,
      tongueDiameter: 0.74,
      jawOpening: 0.3,
      lipAperture: 0.34,
      lipProtrusion: 0.88,
      voicing: 1.0,
      tenseness: 0.6,
    }),
  },
  Y: {
    code: 'Y',
    category: 'liquid',
    target: defTarget({
      tongueIndex: 32.0,
      tongueDiameter: 0.52,
      jawOpening: 0.3,
      lipAperture: 1.12,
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
      voicing: 0.88,
      tenseness: 0.58,
      frication: 0.78,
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
      frication: 0.92,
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
      voicing: 0.88,
      tenseness: 0.56,
      frication: 0.72,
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
      frication: 0.78,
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
      voicing: 0.88,
      tenseness: 0.58,
      frication: 0.62,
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
      frication: 0.68,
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
      voicing: 0.86,
      tenseness: 0.58,
      frication: 0.52,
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
      constrictionIndex: 10.0,
      constrictionDiameter: 0.62,
      voicing: 0.12,
      tenseness: 0.14,
      frication: 0.45,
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

  // Coarticulate consonants slightly toward the upcoming vowel tongue & lip shape
  if (def.category !== 'vowel' && def.category !== 'diphthong' && def.category !== 'silence' && coarticulateVowel) {
    const vDef = PHONEME_TABLE[coarticulateVowel];
    if (vDef) {
      if (def.code !== 'M' && def.code !== 'P' && def.code !== 'B') {
        target.tongueIndex = target.tongueIndex * 0.72 + vDef.target.tongueIndex * 0.28;
        target.tongueDiameter = target.tongueDiameter * 0.75 + vDef.target.tongueDiameter * 0.25;
      } else {
        // Bilabials pre-shape the tongue inside the mouth completely to the next vowel!
        target.tongueIndex = vDef.target.tongueIndex;
        target.tongueDiameter = vDef.target.tongueDiameter;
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
