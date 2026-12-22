import { InstrumentType, LanguageCode, VoiceConfig, clamp } from '../dsp/types';
import { OutfitThemeId } from '../visualizer/blobOutfits';
import { ChoirSong, VocaliseMode } from './ChoirScheduler';
import { HarmonyMode } from './harmonyModes';

export type SpacePresetId = 'dry' | 'chamber' | 'hall' | 'cathedral' | 'abyss';
export type StylePresetId = 'natural' | 'straight' | 'operatic' | 'glissando' | 'robotic' | 'breathy';
export type ChoirPresetId =
  | 'standard'
  | 'male'
  | 'oktavist'
  | 'red-army'
  | 'cathedral'
  | 'bright'
  | 'opera'
  | 'whisper'
  | 'robot';

export type EnsemblePresetId =
  | 'choir'
  | 'lead-piano'
  | 'lead-strings'
  | 'folk-band'
  | 'chamber-inst'
  | 'organ-inst'
  | 'folk-inst'
  | 'synth-inst'
  | 'custom';

export const ENSEMBLE_PRESET_OPTIONS: ReadonlyArray<{
  id: Exclude<EnsemblePresetId, 'custom'>;
  label: string;
  description: string;
  hasVocals: boolean;
}> = [
  { id: 'choir', label: 'Pure Choir', description: 'All tracks sing with the physical vocal tract', hasVocals: true },
  { id: 'lead-piano', label: 'Lead + Piano', description: 'Lead voice sings over warm piano, strings, and bass', hasVocals: true },
  { id: 'lead-strings', label: 'Lead + Strings', description: 'Lead voice sings with a lush bowed string ensemble', hasVocals: true },
  { id: 'folk-band', label: 'Folk Band', description: 'Lead voice with accordion, plucked guitar/harp, and strings', hasVocals: true },
  { id: 'chamber-inst', label: 'Chamber Inst', description: 'Pure instrumental string & piano chamber ensemble (no vocals)', hasVocals: false },
  { id: 'organ-inst', label: 'Pipe Organ', description: 'Pure instrumental church organ & bells arrangement (no vocals)', hasVocals: false },
  { id: 'folk-inst', label: 'Folk Inst', description: 'Pure instrumental accordion, flute, plucked & bass (no vocals)', hasVocals: false },
  { id: 'synth-inst', label: 'Synthwave', description: 'Pure instrumental analog synth, bells & brass (no vocals)', hasVocals: false },
];

function roleFallbackInstrument(cfg: VoiceConfig, idx: number, total: number): InstrumentType {
  if (cfg.role === 'BASS' || cfg.role === 'SUB' || idx === 0) return 'strings';
  if (cfg.role === 'LEAD' || idx === total - 1) return 'flute';
  if (idx === 1) return 'piano';
  if (idx === 2) return 'plucked';
  return 'strings';
}

export function applyEnsemblePreset(
  configs: VoiceConfig[],
  preset: EnsemblePresetId,
): VoiceConfig[] {
  const total = configs.length;
  if (preset === 'custom') return configs.map((c) => ({ ...c }));

  return configs.map((cfg, idx) => {
    const isLead = cfg.role === 'LEAD' || idx === total - 1;
    const isBass = cfg.role === 'BASS' || cfg.role === 'SUB' || (total > 1 && idx === 0);
    let instrument: InstrumentType = 'vocal';

    switch (preset) {
      case 'choir':
        instrument = 'vocal';
        break;
      case 'lead-piano':
        instrument = isLead ? 'vocal' : isBass ? 'strings' : idx % 2 === 1 ? 'piano' : 'plucked';
        break;
      case 'lead-strings':
        instrument = isLead ? 'vocal' : 'strings';
        break;
      case 'folk-band':
        instrument = isLead
          ? 'vocal'
          : isBass
            ? 'plucked'
            : idx === 1
              ? 'accordion'
              : idx === 2
                ? 'plucked'
                : 'flute';
        break;
      case 'chamber-inst':
        instrument = isLead ? 'flute' : isBass ? 'strings' : idx % 2 === 1 ? 'piano' : 'strings';
        break;
      case 'organ-inst':
        instrument = isLead ? 'bells' : 'organ';
        break;
      case 'folk-inst':
        instrument = isLead
          ? 'accordion'
          : isBass
            ? 'strings'
            : idx === 1
              ? 'plucked'
              : idx === 2
                ? 'flute'
                : 'accordion';
        break;
      case 'synth-inst':
        instrument = isLead ? 'bells' : isBass ? 'synth' : idx % 2 === 1 ? 'synth' : 'brass';
        break;
    }

    return {
      ...cfg,
      instrument,
    };
  });
}

export function toggleEnsembleVocals(
  configs: VoiceConfig[],
  withVocals: boolean,
): VoiceConfig[] {
  const total = configs.length;
  if (withVocals) {
    // Restore Lead to vocal (or all if only 1 track)
    return configs.map((cfg, idx) => {
      const isLead = cfg.role === 'LEAD' || idx === total - 1;
      if (isLead || total === 1) {
        return { ...cfg, instrument: 'vocal' as InstrumentType };
      }
      return { ...cfg };
    });
  }
  return configs.map((cfg, idx) => {
    const cur = cfg.instrument ?? 'vocal';
    if (cur !== 'vocal') return { ...cfg };
    return { ...cfg, instrument: roleFallbackInstrument(cfg, idx, total) };
  });
}

export interface SpacePresetParams {
  reverbMix: number;
  reverbDecay: number;
  reverbDamping: number;
}

export const SPACE_PRESET_OPTIONS: ReadonlyArray<{
  id: SpacePresetId;
  label: string;
  description: string;
  params: SpacePresetParams;
}> = [
  {
    id: 'dry',
    label: 'Dry Studio',
    description: 'Intimate close-miked studio booth with minimal room reflections',
    params: { reverbMix: 0.08, reverbDecay: 0.48, reverbDamping: 0.62 },
  },
  {
    id: 'chamber',
    label: 'Chamber',
    description: 'Warm wooden recital hall with crisp clarity and short tail',
    params: { reverbMix: 0.26, reverbDecay: 0.74, reverbDamping: 0.46 },
  },
  {
    id: 'hall',
    label: 'Concert Hall',
    description: 'Balanced symphonic choral hall acoustics',
    params: { reverbMix: 0.38, reverbDecay: 0.855, reverbDamping: 0.36 },
  },
  {
    id: 'cathedral',
    label: 'Cathedral',
    description: 'High stone vaults with soaring decay and luminous shimmer',
    params: { reverbMix: 0.66, reverbDecay: 0.925, reverbDamping: 0.24 },
  },
  {
    id: 'abyss',
    label: 'Abyss',
    description: 'Vast cavernous subterranean reverb with dark endless sustain',
    params: { reverbMix: 0.78, reverbDecay: 0.94, reverbDamping: 0.14 },
  },
];

export function getSpacePresetParams(id: SpacePresetId): SpacePresetParams {
  return SPACE_PRESET_OPTIONS.find((opt) => opt.id === id)?.params ?? SPACE_PRESET_OPTIONS[2].params;
}

export interface StylePresetParams {
  vibratoDepth: number;
  jitterDepth: number;
  pitchGlideSpeed: number;
  breathiness: number;
}

export const STYLE_PRESET_OPTIONS: ReadonlyArray<{
  id: StylePresetId;
  label: string;
  description: string;
  params: StylePresetParams;
}> = [
  {
    id: 'natural',
    label: 'Natural',
    description: 'Expressive human choral vibrato, organic micro-jitter, and smooth portamento',
    params: { vibratoDepth: 1.0, jitterDepth: 1.0, pitchGlideSpeed: 78, breathiness: 1.0 },
  },
  {
    id: 'straight',
    label: 'Straight',
    description: 'Zero vibrato renaissance / Gregorian straight-tone lock for pure intervals',
    params: { vibratoDepth: 0.0, jitterDepth: 0.45, pitchGlideSpeed: 96, breathiness: 0.9 },
  },
  {
    id: 'operatic',
    label: 'Operatic',
    description: 'Wide dramatic classical vibrato and rich sustained phrasing',
    params: { vibratoDepth: 2.35, jitterDepth: 1.0, pitchGlideSpeed: 50, breathiness: 1.0 },
  },
  {
    id: 'glissando',
    label: 'Glissando',
    description: 'Dreamy slow pitch glides bending between notes like vocal brass',
    params: { vibratoDepth: 1.35, jitterDepth: 0.85, pitchGlideSpeed: 18, breathiness: 1.15 },
  },
  {
    id: 'robotic',
    label: 'Robotic',
    description: 'Hard quantized synth-step pitch transitions with zero vibrato or jitter',
    params: { vibratoDepth: 0.0, jitterDepth: 0.0, pitchGlideSpeed: 380, breathiness: 0.35 },
  },
  {
    id: 'breathy',
    label: 'Breathy',
    description: 'Airy whispered glottal turbulence with soft intimate presence',
    params: { vibratoDepth: 0.65, jitterDepth: 1.15, pitchGlideSpeed: 64, breathiness: 3.2 },
  },
];

export function getStylePresetParams(id: StylePresetId): StylePresetParams {
  return STYLE_PRESET_OPTIONS.find((opt) => opt.id === id)?.params ?? STYLE_PRESET_OPTIONS[0].params;
}

export const CHOIR_PRESET_OPTIONS: ReadonlyArray<{
  id: ChoirPresetId;
  label: string;
  description: string;
}> = [
  { id: 'standard', label: 'Standard', description: "Balanced ensemble defaults from the song's arrangement" },
  { id: 'male', label: 'Male Choir', description: 'Deep male choir with elongated vocal tracts (-3 st) and chest resonance' },
  { id: 'oktavist', label: 'Oktavist', description: 'Massive Slavic sub-bass choir (-5 st) with extra-long vocal tracts and straight tone' },
  { id: 'red-army', label: 'Red Army', description: 'Commanding Red Army Oktavist choir (-2 st), heavy Russian accent, and bold brassy chest resonance' },
  { id: 'cathedral', label: 'Cathedral', description: 'Soaring Gregorian cathedral reverberation, straight tone, and warm vowel blend' },
  { id: 'bright', label: 'Bright Choir', description: 'Elevated angelic upper choir (+4 st) with shortened vocal tracts' },
  { id: 'opera', label: 'Opera', description: 'Full-throated dramatic opera chorus with lush vibrato and crisp diction' },
  { id: 'whisper', label: 'Whisper', description: 'Soft, intimate breathy choral ensemble with relaxed glottal tenseness' },
  { id: 'robot', label: 'Robot', description: 'Tight dry synthetic vocoder-like choir with quantized pitch steps' },
];

export interface AppliedChoirPreset {
  formantSpread: number;
  genderShift: number;
  reverbMix: number;
  reverbDecay: number;
  reverbDamping: number;
  dictionClarity: number;
  globalPitchSemitones: number;
  vibratoDepth: number;
  jitterDepth: number;
  pitchGlideSpeed: number;
  breathiness: number;
  spacePreset: SpacePresetId;
  stylePreset: StylePresetId;
  voiceConfigs: VoiceConfig[];
  language?: LanguageCode;
  outfitTheme?: OutfitThemeId;
}

export interface SurpriseCombo {
  id: string;
  name: string;
  preset: ChoirPresetId;
  harmony: HarmonyMode;
  space: SpacePresetId;
  style: StylePresetId;
  vocalise: VocaliseMode;
}

export const SURPRISE_COMBOS: ReadonlyArray<SurpriseCombo> = [
  { id: 'gothic-abyss', name: 'Gothic Abyss', preset: 'oktavist', harmony: 'key-flip', space: 'abyss', style: 'straight', vocalise: 'text' },
  { id: 'cyber-vocoder', name: 'Cyber Vocoder', preset: 'robot', harmony: 'fifths', space: 'dry', style: 'robotic', vocalise: 'text' },
  { id: 'cathedral-round', name: 'Cathedral Round', preset: 'cathedral', harmony: 'canon', space: 'cathedral', style: 'glissando', vocalise: 'backing-ooh' },
  { id: 'ghostly-lullaby', name: 'Ghostly Lullaby', preset: 'whisper', harmony: 'drone', space: 'abyss', style: 'breathy', vocalise: 'ooh' },
  { id: 'grand-opera', name: 'Grand Opera', preset: 'opera', harmony: 'original', space: 'hall', style: 'operatic', vocalise: 'text' },
  { id: 'viking-chant', name: 'Viking Chant', preset: 'male', harmony: 'drone', space: 'cathedral', style: 'straight', vocalise: 'text' },
  { id: 'angelic-echo', name: 'Angelic Echo', preset: 'bright', harmony: 'canon', space: 'cathedral', style: 'glissando', vocalise: 'aah' },
  { id: 'dark-hum', name: 'Dark Hum', preset: 'oktavist', harmony: 'key-flip', space: 'chamber', style: 'breathy', vocalise: 'hmm' },
];

/**
 * Computes a complete deterministic global DSP + per-voice VoiceRack configuration
 * from a song's baseline tracks so switching presets never accumulates drift.
 */
export function buildChoirPresetState(song: ChoirSong, preset: ChoirPresetId): AppliedChoirPreset {
  const baseConfigs = song.tracks.map((t) => ({
    ...t.config,
    pitchShiftSemitones: t.config.pitchShiftSemitones ?? 0,
    instrument: t.config.instrument ?? 'vocal',
  }));

  if (preset === 'standard') {
    const spacePreset: SpacePresetId = 'hall';
    const stylePreset: StylePresetId = 'natural';
    const space = getSpacePresetParams(spacePreset);
    const style = getStylePresetParams(stylePreset);
    return {
      formantSpread: 1.0,
      genderShift: 0.0,
      reverbMix: song.reverbMix,
      reverbDecay: space.reverbDecay,
      reverbDamping: space.reverbDamping,
      dictionClarity: 0.75,
      globalPitchSemitones: 0,
      ...style,
      spacePreset,
      stylePreset,
      voiceConfigs: baseConfigs,
    };
  }

  if (preset === 'male') {
    const spacePreset: SpacePresetId = 'hall';
    const stylePreset: StylePresetId = 'natural';
    const space = getSpacePresetParams(spacePreset);
    const style = getStylePresetParams(stylePreset);
    return {
      formantSpread: 1.18,
      genderShift: 0.10,
      reverbMix: 0.44,
      reverbDecay: space.reverbDecay,
      reverbDamping: space.reverbDamping,
      dictionClarity: 0.72,
      globalPitchSemitones: -3,
      ...style,
      spacePreset,
      stylePreset,
      voiceConfigs: baseConfigs.map((cfg) => {
        const isBass = cfg.role === 'BASS' || cfg.role === 'SUB';
        const tractLengthScale = isBass
          ? clamp(cfg.tractLengthScale + 0.10, 1.32, 1.42)
          : clamp(cfg.tractLengthScale + 0.08, 0.94, 1.30);
        return {
          ...cfg,
          tractLengthScale,
          baseTenseness: 0.74,
          pitchShiftSemitones: 0,
        };
      }),
    };
  }

  if (preset === 'oktavist') {
    const spacePreset: SpacePresetId = 'cathedral';
    const stylePreset: StylePresetId = 'straight';
    const space = getSpacePresetParams(spacePreset);
    const style = getStylePresetParams(stylePreset);
    return {
      formantSpread: 1.28,
      genderShift: 0.14,
      reverbMix: 0.56,
      reverbDecay: space.reverbDecay,
      reverbDamping: space.reverbDamping,
      dictionClarity: 0.68,
      globalPitchSemitones: -5,
      ...style,
      spacePreset,
      stylePreset,
      voiceConfigs: baseConfigs.map((cfg) => {
        const isBass = cfg.role === 'BASS' || cfg.role === 'SUB';
        const tractLengthScale = isBass
          ? clamp(cfg.tractLengthScale + 0.14, 1.38, 1.46)
          : clamp(cfg.tractLengthScale + 0.10, 0.96, 1.34);
        return {
          ...cfg,
          tractLengthScale,
          baseTenseness: 0.82,
          pitchShiftSemitones: 0,
        };
      }),
    };
  }

  if (preset === 'red-army') {
    const spacePreset: SpacePresetId = 'hall';
    const stylePreset: StylePresetId = 'natural';
    const space = getSpacePresetParams(spacePreset);
    const style = getStylePresetParams(stylePreset);
    return {
      formantSpread: 1.08,
      genderShift: 0.06,
      reverbMix: 0.52,
      reverbDecay: space.reverbDecay,
      reverbDamping: space.reverbDamping,
      dictionClarity: 0.85,
      globalPitchSemitones: -2,
      ...style,
      spacePreset,
      stylePreset,
      language: 'ru',
      outfitTheme: 'red-army',
      voiceConfigs: baseConfigs.map((cfg) => {
        const isBass = cfg.role === 'BASS' || cfg.role === 'SUB';
        const isLead = cfg.role === 'LEAD';
        const gainMult = isBass ? 1.10 : isLead ? 1.05 : 1.0;
        return {
          ...cfg,
          tractLengthScale: clamp(cfg.tractLengthScale + 0.04, 1.02, 1.35),
          baseTenseness: clamp(cfg.baseTenseness + 0.06, 0.70, 0.80),
          gain: clamp(Number((cfg.gain * gainMult).toFixed(2)), 0.2, 1.30),
          pitchShiftSemitones: 0,
        };
      }),
    };
  }

  if (preset === 'cathedral') {
    const spacePreset: SpacePresetId = 'cathedral';
    const stylePreset: StylePresetId = 'straight';
    const space = getSpacePresetParams(spacePreset);
    const style = getStylePresetParams(stylePreset);
    return {
      formantSpread: 1.24,
      genderShift: 0.04,
      reverbMix: 0.68,
      reverbDecay: space.reverbDecay,
      reverbDamping: space.reverbDamping,
      dictionClarity: 0.56,
      globalPitchSemitones: 0,
      ...style,
      spacePreset,
      stylePreset,
      voiceConfigs: baseConfigs.map((cfg) => {
        const isBass = cfg.role === 'BASS' || cfg.role === 'SUB';
        return {
          ...cfg,
          tractLengthScale: isBass ? clamp(cfg.tractLengthScale + 0.06, 1.28, 1.38) : cfg.tractLengthScale,
          baseTenseness: 0.60,
          pitchShiftSemitones: 0,
        };
      }),
    };
  }

  if (preset === 'bright') {
    const spacePreset: SpacePresetId = 'chamber';
    const stylePreset: StylePresetId = 'natural';
    const space = getSpacePresetParams(spacePreset);
    const style = getStylePresetParams(stylePreset);
    return {
      formantSpread: 1.10,
      genderShift: -0.11,
      reverbMix: 0.48,
      reverbDecay: space.reverbDecay,
      reverbDamping: space.reverbDamping,
      dictionClarity: 0.80,
      globalPitchSemitones: 4,
      ...style,
      spacePreset,
      stylePreset,
      voiceConfigs: baseConfigs.map((cfg) => ({
        ...cfg,
        tractLengthScale: clamp(cfg.tractLengthScale - 0.10, 0.80, 1.16),
        baseTenseness: 0.58,
        pitchShiftSemitones: 0,
      })),
    };
  }

  if (preset === 'opera') {
    const spacePreset: SpacePresetId = 'hall';
    const stylePreset: StylePresetId = 'operatic';
    const space = getSpacePresetParams(spacePreset);
    const style = getStylePresetParams(stylePreset);
    return {
      formantSpread: 1.16,
      genderShift: 0.02,
      reverbMix: 0.46,
      reverbDecay: space.reverbDecay,
      reverbDamping: space.reverbDamping,
      dictionClarity: 0.84,
      globalPitchSemitones: 0,
      ...style,
      spacePreset,
      stylePreset,
      voiceConfigs: baseConfigs.map((cfg) => ({
        ...cfg,
        baseTenseness: 0.76,
        pitchShiftSemitones: 0,
      })),
    };
  }

  if (preset === 'whisper') {
    const spacePreset: SpacePresetId = 'cathedral';
    const stylePreset: StylePresetId = 'breathy';
    const space = getSpacePresetParams(spacePreset);
    const style = getStylePresetParams(stylePreset);
    return {
      formantSpread: 1.05,
      genderShift: -0.04,
      reverbMix: 0.58,
      reverbDecay: space.reverbDecay,
      reverbDamping: space.reverbDamping,
      dictionClarity: 0.48,
      globalPitchSemitones: 0,
      ...style,
      spacePreset,
      stylePreset,
      voiceConfigs: baseConfigs.map((cfg) => ({
        ...cfg,
        baseTenseness: 0.22,
        pitchShiftSemitones: 0,
      })),
    };
  }

  // preset === 'robot'
  const spacePreset: SpacePresetId = 'dry';
  const stylePreset: StylePresetId = 'robotic';
  const space = getSpacePresetParams(spacePreset);
  const style = getStylePresetParams(stylePreset);
  return {
    formantSpread: 0.85,
    genderShift: -0.02,
    reverbMix: 0.08,
    reverbDecay: space.reverbDecay,
    reverbDamping: space.reverbDamping,
    dictionClarity: 0.92,
    globalPitchSemitones: 0,
    ...style,
    spacePreset,
    stylePreset,
    voiceConfigs: baseConfigs.map((cfg) => ({
      ...cfg,
      baseTenseness: 0.90,
      pitchShiftSemitones: 0,
    })),
  };
}
