import { VoiceConfig, clamp } from '../dsp/types';
import { ChoirSong } from './ChoirScheduler';

export type ChoirPresetId = 'standard' | 'male' | 'cathedral' | 'bright' | 'whisper';

export const CHOIR_PRESET_OPTIONS: ReadonlyArray<{
  id: ChoirPresetId;
  label: string;
  description: string;
}> = [
  { id: 'standard', label: 'Standard', description: "Balanced ensemble defaults from the song's arrangement" },
  { id: 'male', label: 'Mannekor', description: 'Deep Oktavist male choir with elongated vocal tracts and rich chest tone' },
  { id: 'cathedral', label: 'Katedral', description: 'Spacious Gregorian cathedral reverb, soft diction, and warm resonance' },
  { id: 'bright', label: 'Lyst kor', description: 'Elevated angelic upper choir with shortened tracts and higher key' },
  { id: 'whisper', label: 'Hviskende', description: 'Soft, intimate breathy choral ensemble with relaxed glottal tenseness' },
];

export interface AppliedChoirPreset {
  formantSpread: number;
  genderShift: number;
  reverbMix: number;
  dictionClarity: number;
  globalPitchSemitones: number;
  voiceConfigs: VoiceConfig[];
}

/**
 * Computes a complete deterministic global DSP + per-voice VoiceRack configuration
 * from a song's baseline tracks so switching presets never accumulates drift.
 */
export function buildChoirPresetState(song: ChoirSong, preset: ChoirPresetId): AppliedChoirPreset {
  const baseConfigs = song.tracks.map((t) => ({
    ...t.config,
    pitchShiftSemitones: t.config.pitchShiftSemitones ?? 0,
  }));

  if (preset === 'standard') {
    return {
      formantSpread: 1.0,
      genderShift: 0.0,
      reverbMix: song.reverbMix,
      dictionClarity: 0.75,
      globalPitchSemitones: 0,
      voiceConfigs: baseConfigs,
    };
  }

  if (preset === 'male') {
    return {
      formantSpread: 1.18,
      genderShift: 0.10,
      reverbMix: 0.44,
      dictionClarity: 0.72,
      globalPitchSemitones: -3,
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

  if (preset === 'cathedral') {
    return {
      formantSpread: 1.24,
      genderShift: 0.04,
      reverbMix: 0.68,
      dictionClarity: 0.56,
      globalPitchSemitones: 0,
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
    return {
      formantSpread: 1.10,
      genderShift: -0.11,
      reverbMix: 0.48,
      dictionClarity: 0.80,
      globalPitchSemitones: 4,
      voiceConfigs: baseConfigs.map((cfg) => ({
        ...cfg,
        tractLengthScale: clamp(cfg.tractLengthScale - 0.10, 0.80, 1.16),
        baseTenseness: 0.58,
        pitchShiftSemitones: 0,
      })),
    };
  }

  // preset === 'whisper'
  return {
    formantSpread: 1.05,
    genderShift: -0.04,
    reverbMix: 0.58,
    dictionClarity: 0.48,
    globalPitchSemitones: 0,
    voiceConfigs: baseConfigs.map((cfg) => ({
      ...cfg,
      baseTenseness: 0.28,
      pitchShiftSemitones: 0,
    })),
  };
}
