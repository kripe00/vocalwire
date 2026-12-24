export const DEFAULT_SAMPLE_RATE = 48000;
export const TRACT_SEGMENTS = 44;
export const NOSE_SEGMENTS = 28;
export const NOSE_START = 17;
export const MAX_VOICES = 6;

/**
 * Packed telemetry layout per voice (stride = 160 floats):
 * [0..43]    diameters (44)
 * [44..71]   noseDiameters (28)
 * [72..115]  pressures (44)
 * [116..143] nosePressures (28)
 * [144] velum
 * [145] jawOpening
 * [146] lipAperture
 * [147] lipProtrusion
 * [148] tongueIndex
 * [149] tongueDiameter
 * [150] constrictionIndex
 * [151] constrictionDiameter
 * [152] pitchHz
 * [153] voicing
 * [154] tenseness
 * [155] glottalEnergy
 * [156] turbulenceEnergy
 * [157] turbulenceIndex
 * [158] tractLengthScale
 * [159] midiNote
 */
export const TELEMETRY_STRIDE = 160;

export type LanguageCode = 'en' | 'ie' | 'sc' | 'ru' | 'no';
export type MetronomeMode = 'off' | 'visual' | 'click';
export type InstrumentType =
  | 'vocal'
  | 'piano'
  | 'strings'
  | 'organ'
  | 'plucked'
  | 'flute'
  | 'brass'
  | 'accordion'
  | 'synth'
  | 'bells';

export type KeyboardVocalVowel = 'ooh' | 'aah' | 'hmm';

export interface KeyboardConfigUpdate {
  instrument?: InstrumentType;
  vocalVowel?: KeyboardVocalVowel;
  gain?: number;
  sustain?: boolean;
}

export type PhonemeCode =
  | 'SIL'
  // Monophthongs (English)
  | 'IY'
  | 'IH'
  | 'EH'
  | 'AE'
  | 'AA'
  | 'AO'
  | 'UH'
  | 'UW'
  | 'AH'
  | 'ER'
  // Norwegian Monophthongs
  | 'YY'
  | 'OE'
  | 'UU'
  | 'OO'
  | 'EE'
  | 'OA'
  | 'SCH'
  // Diphthongs
  | 'EY'
  | 'AY'
  | 'OY'
  | 'OW'
  | 'AW'
  | 'EI'
  | 'AU'
  | 'OEY'
  // Nasals
  | 'M'
  | 'N'
  | 'NG'
  // Liquids / Glides
  | 'L'
  | 'LL'
  | 'R'
  | 'RR'
  | 'W'
  | 'Y'
  // Fricatives
  | 'S'
  | 'Z'
  | 'SH'
  | 'ZH'
  | 'KJ'
  | 'F'
  | 'V'
  | 'TH'
  | 'DH'
  | 'HH'
  // Stops
  | 'P'
  | 'B'
  | 'T'
  | 'D'
  | 'K'
  | 'G'
  // Affricates
  | 'CH'
  | 'JH';

export interface ArticulatorTarget {
  tongueIndex: number;
  tongueDiameter: number;
  jawOpening: number;
  lipAperture: number;
  lipProtrusion: number;
  velum: number;
  constrictionIndex: number;
  constrictionDiameter: number;
  voicing: number;
  tenseness: number;
  frication: number;
  plosiveBurst: number;
  pitchHz: number;
}

export interface VoiceConfig {
  id: string;
  name: string;
  role: string;
  tractLengthScale: number;
  pan: number;
  color: string;
  baseTenseness: number;
  gain: number;
  muted: boolean;
  solo: boolean;
  pitchShiftSemitones?: number;
  instrument?: InstrumentType;
}

export interface CompiledNoteEvent {
  startSample: number;
  endSample: number;
  midiNote: number;
  velocity: number;
}

export interface PhonemeSpan {
  startSample: number;
  endSample: number;
  phoneme: PhonemeCode;
  target: ArticulatorTarget;
  endTarget?: ArticulatorTarget;
  syllable: string;
  word: string;
  midiNote: number;
  isOnset: boolean;
  isCoda: boolean;
  isRelease?: boolean;
  gainScale?: number;
  isWordStart?: boolean;
  isWordEnd?: boolean;
}

export interface CompiledVoiceTrack {
  config: VoiceConfig;
  spans: PhonemeSpan[];
  noteEvents?: CompiledNoteEvent[];
}

export interface LyricWordEvent {
  startSample: number;
  endSample: number;
  word: string;
  phraseIndex: number;
  wordIndexInPhrase: number;
}

export interface CompiledChoirScore {
  songId: string;
  title: string;
  bpm: number;
  beatsPerMeasure?: number;
  sampleRate: number;
  durationSamples: number;
  reverbMix: number;
  tracks: CompiledVoiceTrack[];
  lyricEvents: LyricWordEvent[];
  phrases: string[][];
}

export interface VoiceTelemetry {
  voiceId: string;
  name: string;
  role: string;
  color: string;
  muted: boolean;
  solo: boolean;
  diameters: Float32Array;
  noseDiameters: Float32Array;
  pressures: Float32Array;
  nosePressures: Float32Array;
  velum: number;
  jawOpening: number;
  lipAperture: number;
  lipProtrusion: number;
  tongueIndex: number;
  tongueDiameter: number;
  constrictionIndex: number;
  constrictionDiameter: number;
  pitchHz: number;
  voicing: number;
  tenseness: number;
  glottalEnergy: number;
  turbulenceEnergy: number;
  turbulenceIndex: number;
  tractLengthScale: number;
  midiNote: number;
  activePhoneme: string;
  activeSyllable: string;
  activeWord: string;
  instrument: InstrumentType;
}

export interface ManualPokePayload {
  voiceIndex: number;
  active: boolean;
  tongueIndex: number;
  tongueDiameter: number;
  lipAperture: number;
  pitchHz: number;
  voicing: number;
  tenseness: number;
  velum?: number;
}

export interface EngineGlobalParams {
  formantSpread: number;
  genderShift: number;
  reverbMix: number;
  reverbDecay?: number;
  reverbDamping?: number;
  masterGain: number;
  dictionClarity: number;
  globalPitchSemitones?: number;
  vibratoDepth?: number;
  jitterDepth?: number;
  breathiness?: number;
  pitchGlideSpeed?: number;
  metronomeClick?: boolean;
}

export function clamp(val: number, min: number, max: number): number {
  return val < min ? min : val > max ? max : val;
}

export function flushDenormal(x: number): number {
  if (!Number.isFinite(x)) return 0;
  return x > -1e-20 && x < 1e-20 ? 0 : x;
}

export function createDefaultTarget(pitchHz = 146.83): ArticulatorTarget {
  return {
    tongueIndex: 22.0,
    tongueDiameter: 1.55,
    jawOpening: 0.52,
    lipAperture: 1.15,
    lipProtrusion: 0.12,
    velum: 0.02,
    constrictionIndex: 24.0,
    constrictionDiameter: 3.0,
    voicing: 0.0,
    tenseness: 0.62,
    frication: 0.0,
    plosiveBurst: 0.0,
    pitchHz,
  };
}

export function cloneTarget(src: ArticulatorTarget): ArticulatorTarget {
  return {
    tongueIndex: src.tongueIndex,
    tongueDiameter: src.tongueDiameter,
    jawOpening: src.jawOpening,
    lipAperture: src.lipAperture,
    lipProtrusion: src.lipProtrusion,
    velum: src.velum,
    constrictionIndex: src.constrictionIndex,
    constrictionDiameter: src.constrictionDiameter,
    voicing: src.voicing,
    tenseness: src.tenseness,
    frication: src.frication,
    plosiveBurst: src.plosiveBurst,
    pitchHz: src.pitchHz,
  };
}

export function createVoiceTelemetry(config?: Partial<VoiceConfig>): VoiceTelemetry {
  return {
    voiceId: config?.id ?? 'voice-0',
    name: config?.name ?? 'Voice',
    role: config?.role ?? 'CHOIR',
    color: config?.color ?? '#00f0ff',
    muted: config?.muted ?? false,
    solo: config?.solo ?? false,
    diameters: new Float32Array(TRACT_SEGMENTS),
    noseDiameters: new Float32Array(NOSE_SEGMENTS),
    pressures: new Float32Array(TRACT_SEGMENTS),
    nosePressures: new Float32Array(NOSE_SEGMENTS),
    velum: 0.02,
    jawOpening: 0.45,
    lipAperture: 1.1,
    lipProtrusion: 0.1,
    tongueIndex: 22,
    tongueDiameter: 1.5,
    constrictionIndex: 24,
    constrictionDiameter: 3.0,
    pitchHz: 146.83,
    voicing: 0,
    tenseness: 0.6,
    glottalEnergy: 0,
    turbulenceEnergy: 0,
    turbulenceIndex: 34,
    tractLengthScale: config?.tractLengthScale ?? 1.0,
    midiNote: 0,
    activePhoneme: 'SIL',
    activeSyllable: '',
    activeWord: '',
    instrument: config?.instrument ?? 'vocal',
  };
}

export function packTelemetry(
  src: VoiceTelemetry,
  out: Float32Array,
  voiceIndex: number,
): void {
  const base = voiceIndex * TELEMETRY_STRIDE;
  out.set(src.diameters, base);
  out.set(src.noseDiameters, base + 44);
  out.set(src.pressures, base + 72);
  out.set(src.nosePressures, base + 116);
  out[base + 144] = src.velum;
  out[base + 145] = src.jawOpening;
  out[base + 146] = src.lipAperture;
  out[base + 147] = src.lipProtrusion;
  out[base + 148] = src.tongueIndex;
  out[base + 149] = src.tongueDiameter;
  out[base + 150] = src.constrictionIndex;
  out[base + 151] = src.constrictionDiameter;
  out[base + 152] = src.pitchHz;
  out[base + 153] = src.voicing;
  out[base + 154] = src.tenseness;
  out[base + 155] = src.glottalEnergy;
  out[base + 156] = src.turbulenceEnergy;
  out[base + 157] = src.turbulenceIndex;
  out[base + 158] = src.tractLengthScale;
  out[base + 159] = src.midiNote;
}

export function unpackTelemetry(
  packed: Float32Array,
  voiceIndex: number,
  dst: VoiceTelemetry,
): void {
  const base = voiceIndex * TELEMETRY_STRIDE;
  if (base + TELEMETRY_STRIDE > packed.length) return;
  dst.diameters.set(packed.subarray(base, base + 44));
  dst.noseDiameters.set(packed.subarray(base + 44, base + 72));
  dst.pressures.set(packed.subarray(base + 72, base + 116));
  dst.nosePressures.set(packed.subarray(base + 116, base + 144));
  dst.velum = packed[base + 144];
  dst.jawOpening = packed[base + 145];
  dst.lipAperture = packed[base + 146];
  dst.lipProtrusion = packed[base + 147];
  dst.tongueIndex = packed[base + 148];
  dst.tongueDiameter = packed[base + 149];
  dst.constrictionIndex = packed[base + 150];
  dst.constrictionDiameter = packed[base + 151];
  dst.pitchHz = packed[base + 152];
  dst.voicing = packed[base + 153];
  dst.tenseness = packed[base + 154];
  dst.glottalEnergy = packed[base + 155];
  dst.turbulenceEnergy = packed[base + 156];
  dst.turbulenceIndex = packed[base + 157];
  dst.tractLengthScale = packed[base + 158];
  dst.midiNote = packed[base + 159];
}
