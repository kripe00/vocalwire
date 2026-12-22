import React from 'react';
import { RotateCcw, Shuffle } from 'lucide-react';
import { INSTRUMENT_OPTIONS, isInstrumentVoice } from '../dsp/instrumentCatalog';
import { InstrumentType, VoiceConfig } from '../dsp/types';
import {
  CHOIR_PRESET_OPTIONS,
  ChoirPresetId,
  ENSEMBLE_PRESET_OPTIONS,
  EnsemblePresetId,
  SPACE_PRESET_OPTIONS,
  STYLE_PRESET_OPTIONS,
  SpacePresetId,
  StylePresetId,
} from '../sequencer/choirPresets';
import { HARMONY_MODE_OPTIONS, HarmonyMode } from '../sequencer/harmonyModes';
import {
  OUTFIT_THEME_OPTIONS,
  OutfitThemeId,
  ResolvedOutfitTheme,
} from '../visualizer/blobOutfits';

export interface VoiceRackItemState extends VoiceConfig {
  effectiveScale: number;
}

interface VoiceRackProps {
  voices: VoiceRackItemState[];
  ensemblePreset?: EnsemblePresetId;
  hasVocalVoices?: boolean;
  onSelectEnsemblePreset?: (preset: EnsemblePresetId) => void;
  onToggleAllVocals?: () => void;
  onChangeInstrument?: (index: number, instrument: InstrumentType) => void;
  harmonyMode?: HarmonyMode;
  onChangeHarmonyMode?: (mode: HarmonyMode) => void;
  choirPreset?: ChoirPresetId;
  onSelectChoirPreset?: (preset: ChoirPresetId) => void;
  spacePreset?: SpacePresetId;
  onSelectSpacePreset?: (space: SpacePresetId) => void;
  stylePreset?: StylePresetId;
  onSelectStylePreset?: (style: StylePresetId) => void;
  outfitTheme?: OutfitThemeId;
  resolvedOutfitTheme?: ResolvedOutfitTheme;
  onSelectOutfitTheme?: (theme: OutfitThemeId) => void;
  activeSurpriseName?: string | null;
  onTriggerSurprise?: () => void;
  onResetPerformance?: () => void;
  onToggleMute: (index: number) => void;
  onToggleSolo: (index: number) => void;
  onChangeTractScale: (index: number, scale: number) => void;
  onChangePitchShift: (index: number, semitones: number) => void;
  onChangePan: (index: number, pan: number) => void;
  onChangeTenseness: (index: number, tenseness: number) => void;
}

function formatPan(pan: number): string {
  if (Math.abs(pan) < 0.04) return 'C';
  return pan < 0 ? `L${Math.round(Math.abs(pan) * 100)}` : `R${Math.round(pan * 100)}`;
}

export const VoiceRack: React.FC<VoiceRackProps> = ({
  voices,
  ensemblePreset = 'choir',
  hasVocalVoices = true,
  onSelectEnsemblePreset,
  onToggleAllVocals,
  onChangeInstrument,
  harmonyMode = 'original',
  onChangeHarmonyMode,
  choirPreset = 'standard',
  onSelectChoirPreset,
  spacePreset = 'hall',
  onSelectSpacePreset,
  stylePreset = 'natural',
  onSelectStylePreset,
  outfitTheme = 'auto',
  resolvedOutfitTheme,
  onSelectOutfitTheme,
  activeSurpriseName = null,
  onTriggerSurprise,
  onResetPerformance,
  onToggleMute,
  onToggleSolo,
  onChangeTractScale,
  onChangePitchShift,
  onChangePan,
  onChangeTenseness,
}) => {
  return (
    <section
      aria-label="Per-Voice Vocal Tract Mixer"
      className="studio-surface rounded-xl p-3 sm:p-4 flex flex-col gap-3"
    >
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-col">
            <h2 className="text-sm font-semibold tracking-wide text-[#eef5ff]">
              Choir Voice Architecture
            </h2>
            <span className="hidden sm:inline font-mono text-[10px] text-[#7f8fa8]">
              TRACT LENGTH · PITCH · STEREO FIELD · GLOTTAL TENSENESS
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {activeSurpriseName && (
              <span
                id="badge-surprise-combo"
                className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#c9964c]/18 text-[#e4bf82] border border-[#c9964c]/35"
              >
                {activeSurpriseName}
              </span>
            )}
            {onTriggerSurprise && (
              <button
                id="btn-surprise-combo"
                type="button"
                title="Cycle curated dramatic choir combinations (Preset + Harmony + Space + Style + Vocalise)"
                onClick={onTriggerSurprise}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold bg-[#c9964c]/18 hover:bg-[#c9964c]/28 text-[#e4bf82] border border-[#c9964c]/40 transition cursor-pointer"
              >
                <Shuffle className="w-3 h-3" />
                Surprise
              </button>
            )}
            {onResetPerformance && (
              <button
                id="btn-reset-performance"
                type="button"
                title="Reset harmony, preset, acoustic space, singing style, and vocalise to defaults"
                onClick={onResetPerformance}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-mono text-[#9fb1ca] hover:text-[#eef5ff] bg-[#111824] hover:bg-[#192334] border border-white/10 transition cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            )}
          </div>
        </div>

        {(onSelectEnsemblePreset || onToggleAllVocals) && (
          <div className="flex flex-wrap items-center justify-end gap-1.5">
            <span className="font-mono text-[10px] tracking-wider text-[#7f8fa8]">ENSEMBLE</span>
            <div
              role="group"
              aria-label="Ensemble Instrumentation Preset"
              className="flex flex-wrap items-center gap-1 rounded-lg bg-[#0b1018] border border-white/10 p-1"
            >
              {onToggleAllVocals && (
                <button
                  id="btn-toggle-vocals"
                  type="button"
                  title={hasVocalVoices ? 'Switch all vocal tracks to instruments' : 'Restore singing vocals on lead track'}
                  aria-pressed={hasVocalVoices}
                  onClick={onToggleAllVocals}
                  className={`px-2 py-1 rounded text-[11px] font-mono border transition cursor-pointer mr-1 ${
                    hasVocalVoices
                      ? 'bg-[#c9964c]/22 text-[#e4bf82] border-[#c9964c]/45 font-semibold'
                      : 'bg-[#1a2230] text-[#9fb1ca] border-white/15 hover:text-[#eef5ff]'
                  }`}
                >
                  {hasVocalVoices ? 'Vocals: ON' : 'Vocals: OFF'}
                </button>
              )}
              {onSelectEnsemblePreset &&
                ENSEMBLE_PRESET_OPTIONS.map((opt) => {
                  const active = ensemblePreset === opt.id;
                  return (
                    <button
                      key={opt.id}
                      id={`btn-ensemble-${opt.id}`}
                      type="button"
                      title={opt.description}
                      aria-pressed={active}
                      onClick={() => onSelectEnsemblePreset(opt.id)}
                      className={`px-2 py-1 rounded text-[11px] font-mono border transition cursor-pointer ${
                        active
                          ? 'bg-[#5b9bd5]/22 text-[#9ac7ee] border-[#5b9bd5]/45 font-semibold'
                          : 'bg-transparent text-[#8fa1bc] border-transparent hover:text-[#eef5ff] hover:bg-white/5'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
            </div>
          </div>
        )}

        {onChangeHarmonyMode && (
          <div className="flex flex-wrap items-center justify-end gap-1.5">
            <span className="font-mono text-[10px] tracking-wider text-[#7f8fa8]">HARMONY</span>
            <div
              role="group"
              aria-label="Choir Harmony Mode"
              className="flex flex-wrap items-center gap-1 rounded-lg bg-[#0b1018] border border-white/10 p-1"
            >
              {HARMONY_MODE_OPTIONS.map((opt) => {
                const active = harmonyMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    id={`btn-harmony-${opt.id}`}
                    type="button"
                    title={opt.description}
                    aria-pressed={active}
                    onClick={() => onChangeHarmonyMode(opt.id)}
                    className={`px-2 py-1 rounded text-[11px] font-mono border transition cursor-pointer ${
                      active
                        ? 'bg-[#5b9bd5]/20 text-[#9ac7ee] border-[#5b9bd5]/45 font-semibold'
                        : 'bg-transparent text-[#8fa1bc] border-transparent hover:text-[#eef5ff] hover:bg-white/5'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {onSelectChoirPreset && (
          <div className="flex flex-wrap items-center justify-end gap-1.5">
            <span className="font-mono text-[10px] tracking-wider text-[#7f8fa8]">PRESET</span>
            <div
              role="group"
              aria-label="Choir Ensemble Preset"
              className="flex flex-wrap items-center gap-1 rounded-lg bg-[#0b1018] border border-white/10 p-1"
            >
              {CHOIR_PRESET_OPTIONS.map((opt) => {
                const active = choirPreset === opt.id;
                return (
                  <button
                    key={opt.id}
                    id={`btn-preset-${opt.id}`}
                    type="button"
                    title={opt.description}
                    aria-pressed={active}
                    onClick={() => onSelectChoirPreset(opt.id)}
                    className={`px-2 py-1 rounded text-[11px] font-mono border transition cursor-pointer ${
                      active
                        ? 'bg-[#5ea88a]/20 text-[#88cfb2] border-[#5ea88a]/45 font-semibold'
                        : 'bg-transparent text-[#8fa1bc] border-transparent hover:text-[#eef5ff] hover:bg-white/5'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {(onSelectSpacePreset || onSelectStylePreset) && (
          <div className="flex flex-wrap items-center justify-end gap-2">
            {onSelectSpacePreset && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-[10px] tracking-wider text-[#7f8fa8]">SPACE</span>
                <div
                  role="group"
                  aria-label="Acoustic Space Preset"
                  className="flex flex-wrap items-center gap-1 rounded-lg bg-[#0b1018] border border-white/10 p-1"
                >
                  {SPACE_PRESET_OPTIONS.map((opt) => {
                    const active = spacePreset === opt.id;
                    return (
                      <button
                        key={opt.id}
                        id={`btn-space-${opt.id}`}
                        type="button"
                        title={opt.description}
                        aria-pressed={active}
                        onClick={() => onSelectSpacePreset(opt.id)}
                        className={`px-2 py-1 rounded text-[11px] font-mono border transition cursor-pointer ${
                          active
                            ? 'bg-[#7c8ce0]/20 text-[#b7c3f8] border-[#7c8ce0]/45 font-semibold'
                            : 'bg-transparent text-[#8fa1bc] border-transparent hover:text-[#eef5ff] hover:bg-white/5'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {onSelectStylePreset && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-[10px] tracking-wider text-[#7f8fa8]">STYLE</span>
                <div
                  role="group"
                  aria-label="Choir Singing Style"
                  className="flex flex-wrap items-center gap-1 rounded-lg bg-[#0b1018] border border-white/10 p-1"
                >
                  {STYLE_PRESET_OPTIONS.map((opt) => {
                    const active = stylePreset === opt.id;
                    return (
                      <button
                        key={opt.id}
                        id={`btn-style-${opt.id}`}
                        type="button"
                        title={opt.description}
                        aria-pressed={active}
                        onClick={() => onSelectStylePreset(opt.id)}
                        className={`px-2 py-1 rounded text-[11px] font-mono border transition cursor-pointer ${
                          active
                            ? 'bg-[#c4687a]/20 text-[#e6a0ae] border-[#c4687a]/45 font-semibold'
                            : 'bg-transparent text-[#8fa1bc] border-transparent hover:text-[#eef5ff] hover:bg-white/5'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {onSelectOutfitTheme && (
          <div className="flex flex-wrap items-center justify-end gap-1.5">
            <span className="font-mono text-[10px] tracking-wider text-[#7f8fa8]">OUTFIT</span>
            <div
              role="group"
              aria-label="Choir Costume Theme"
              className="flex flex-wrap items-center gap-1 rounded-lg bg-[#0b1018] border border-white/10 p-1"
            >
              {OUTFIT_THEME_OPTIONS.map((opt) => {
                const active = outfitTheme === opt.id;
                const resolvedLabel =
                  opt.id === 'auto' && resolvedOutfitTheme && resolvedOutfitTheme !== 'none'
                    ? `Auto (${resolvedOutfitTheme.charAt(0).toUpperCase()}${resolvedOutfitTheme.slice(1)})`
                    : opt.label;
                return (
                  <button
                    key={opt.id}
                    id={`btn-outfit-${opt.id}`}
                    type="button"
                    title={opt.description}
                    aria-pressed={active}
                    onClick={() => onSelectOutfitTheme(opt.id)}
                    className={`px-2 py-1 rounded text-[11px] font-mono border transition cursor-pointer ${
                      active
                        ? 'bg-[#c9964c]/22 text-[#e4bf82] border-[#c9964c]/45 font-semibold'
                        : 'bg-transparent text-[#8fa1bc] border-transparent hover:text-[#eef5ff] hover:bg-white/5'
                    }`}
                  >
                    {resolvedLabel}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
        {voices.map((v, idx) => {
          const isInst = isInstrumentVoice(v.instrument);
          return (
          <div
            key={v.id}
            className="studio-inset rounded-lg px-3 py-2.5 flex flex-col gap-2"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{
                    backgroundColor: v.color,
                  }}
                />
                <span className="text-xs font-semibold text-[#eef5ff] truncate">
                  {v.name}
                </span>
                <span className="font-mono text-[10px] text-[#7f8fa8]">
                  {v.effectiveScale.toFixed(2)}x
                </span>
              </div>

              <div className="flex items-center gap-1">
                <button
                  id={`btn-rack-solo-${idx}`}
                  type="button"
                  onClick={() => onToggleSolo(idx)}
                  className={`min-w-[32px] min-h-[30px] sm:min-w-0 sm:min-h-0 sm:px-1.5 sm:py-0.5 rounded text-[10px] font-mono font-bold border transition cursor-pointer ${
                    v.solo
                      ? 'bg-[#c9964c]/22 text-[#e4bf82] border-[#c9964c]/45'
                      : 'bg-[#111824] text-[#7f8fa8] border-white/10 hover:text-[#eef5ff]'
                  }`}
                >
                  S
                </button>
                <button
                  id={`btn-rack-mute-${idx}`}
                  type="button"
                  onClick={() => onToggleMute(idx)}
                  className={`min-w-[32px] min-h-[30px] sm:min-w-0 sm:min-h-0 sm:px-1.5 sm:py-0.5 rounded text-[10px] font-mono font-bold border transition cursor-pointer ${
                    v.muted
                      ? 'bg-[#c4687a]/22 text-[#e6a0ae] border-[#c4687a]/45'
                      : 'bg-[#111824] text-[#7f8fa8] border-white/10 hover:text-[#eef5ff]'
                  }`}
                >
                  M
                </button>
              </div>
            </div>

            {onChangeInstrument && (
              <div className="flex items-center gap-1.5">
                <label
                  htmlFor={`select-voice-instrument-${idx}`}
                  className="font-mono text-[10px] text-[#7f8fa8] shrink-0"
                >
                  INST
                </label>
                <select
                  id={`select-voice-instrument-${idx}`}
                  aria-label={`${v.name} Instrument`}
                  value={v.instrument ?? 'vocal'}
                  onChange={(e) => onChangeInstrument(idx, e.target.value as InstrumentType)}
                  className="w-full min-w-0 rounded bg-[#0b1018] border border-white/12 px-2 py-1 text-[11px] font-mono text-[#dce9fb] focus:outline-none focus:border-[#5b9bd5]/60 cursor-pointer"
                >
                  {INSTRUMENT_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-3 gap-y-2 sm:gap-2 text-[10px] font-mono">
              <div className="flex flex-col gap-0.5">
                <div className="flex justify-between text-[#7f8fa8]">
                  <span>{isInst ? 'TONE' : 'TRACT'}</span>
                  <span className="text-[#cfe6ff]">{v.tractLengthScale.toFixed(2)}</span>
                </div>
                <input
                  id={`slider-voice-tract-${idx}`}
                  aria-label={`${v.name} ${isInst ? 'Tone Brightness' : 'Tract Length'}`}
                  type="range"
                  min={0.80}
                  max={1.45}
                  step={0.01}
                  value={v.tractLengthScale}
                  onChange={(e) => onChangeTractScale(idx, Number(e.target.value))}
                  className="studio-slider w-full"
                />
              </div>

              <div className="flex flex-col gap-0.5">
                <div className="flex justify-between text-[#7f8fa8]">
                  <span>PITCH</span>
                  <span className="text-[#cfe6ff]">
                    {(v.pitchShiftSemitones ?? 0) > 0
                      ? `+${v.pitchShiftSemitones ?? 0}st`
                      : `${v.pitchShiftSemitones ?? 0}st`}
                  </span>
                </div>
                <input
                  id={`slider-voice-pitch-${idx}`}
                  aria-label={`${v.name} Pitch Shift`}
                  type="range"
                  min={-24}
                  max={12}
                  step={1}
                  value={v.pitchShiftSemitones ?? 0}
                  onChange={(e) => onChangePitchShift(idx, Number(e.target.value))}
                  className="studio-slider slider-sage w-full"
                />
              </div>

              <div className="flex flex-col gap-0.5">
                <div className="flex justify-between text-[#7f8fa8]">
                  <span>PAN</span>
                  <span className="text-[#cfe6ff]">{formatPan(v.pan)}</span>
                </div>
                <input
                  id={`slider-voice-pan-${idx}`}
                  aria-label={`${v.name} Pan`}
                  type="range"
                  min={-1}
                  max={1}
                  step={0.05}
                  value={v.pan}
                  onChange={(e) => onChangePan(idx, Number(e.target.value))}
                  className="studio-slider slider-ochre w-full"
                />
              </div>

              <div className="flex flex-col gap-0.5">
                <div className="flex justify-between text-[#7f8fa8]">
                  <span>{isInst ? 'EXPR' : 'TENSE'}</span>
                  <span className="text-[#cfe6ff]">{Math.round(v.baseTenseness * 100)}%</span>
                </div>
                <input
                  id={`slider-voice-tense-${idx}`}
                  aria-label={`${v.name} ${isInst ? 'Instrument Expression' : 'Glottal Tenseness'}`}
                  type="range"
                  min={0.25}
                  max={0.92}
                  step={0.01}
                  value={v.baseTenseness}
                  onChange={(e) => onChangeTenseness(idx, Number(e.target.value))}
                  className="studio-slider slider-rose w-full"
                />
              </div>
            </div>
          </div>
          );
        })}
      </div>
    </section>
  );
};
