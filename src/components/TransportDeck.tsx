import React, { useState } from 'react';
import { ChevronDown, Pause, Play, RotateCcw, Sliders, Volume2 } from 'lucide-react';

interface TransportDeckProps {
  isPlaying: boolean;
  onTogglePlay: () => void;
  onStop: () => void;
  samplePosition: number;
  durationSamples: number;
  sampleRate: number;
  onSeek: (samplePosition: number) => void;
  bpm: number;
  onChangeBpm: (bpm: number) => void;
  globalPitch: number;
  onChangeGlobalPitch: (semitones: number) => void;
  formantSpread: number;
  onChangeFormantSpread: (val: number) => void;
  genderShift: number;
  onChangeGenderShift: (val: number) => void;
  reverbMix: number;
  onChangeReverbMix: (val: number) => void;
  dictionClarity: number;
  onChangeDictionClarity: (val: number) => void;
  masterGain: number;
  onChangeMasterGain: (val: number) => void;
}

function formatTime(samples: number, sr: number): string {
  const sec = Math.max(0, samples / Math.max(sr, 1));
  const mins = Math.floor(sec / 60);
  const rem = sec - mins * 60;
  return `${String(mins).padStart(2, '0')}:${rem.toFixed(1).padStart(4, '0')}`;
}

export const TransportDeck: React.FC<TransportDeckProps> = ({
  isPlaying,
  onTogglePlay,
  onStop,
  samplePosition,
  durationSamples,
  sampleRate,
  onSeek,
  bpm,
  onChangeBpm,
  globalPitch,
  onChangeGlobalPitch,
  formantSpread,
  onChangeFormantSpread,
  genderShift,
  onChangeGenderShift,
  reverbMix,
  onChangeReverbMix,
  dictionClarity,
  onChangeDictionClarity,
  masterGain,
  onChangeMasterGain,
}) => {
  const [showMobileControls, setShowMobileControls] = useState(false);

  return (
    <section
      aria-label="Transport and Global DSP Controls"
      className="studio-surface rounded-xl px-3 py-3 sm:px-4 sm:py-3.5 flex flex-col gap-3 sm:gap-3.5"
    >
      {/* Top row: Transport buttons + timeline scrubber */}
      <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
        <div className="w-full sm:w-auto flex items-center gap-2">
          <button
            id="btn-play-pause"
            type="button"
            onClick={onTogglePlay}
            className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2.5 sm:py-2 min-h-[44px] sm:min-h-0 rounded-lg text-sm font-semibold border transition cursor-pointer ${
              isPlaying
                ? 'bg-[#ff2e93]/20 text-[#ff2e93] border-[#ff2e93]/50 shadow-[0_0_16px_rgba(255,46,147,0.22)]'
                : 'bg-[#00f0ff]/20 text-[#00f0ff] border-[#00f0ff]/55 shadow-[0_0_16px_rgba(0,240,255,0.22)]'
            }`}
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            {isPlaying ? 'Pause' : 'Sing'}
          </button>

          <button
            id="btn-stop"
            type="button"
            onClick={onStop}
            title="Stop & Rewind"
            aria-label="Stop and Rewind"
            className="inline-flex items-center justify-center w-11 h-11 sm:w-9 sm:h-9 rounded-lg bg-[#111824] hover:bg-[#1a2436] text-[#9fb1ca] hover:text-[#eef5ff] border border-white/10 transition cursor-pointer shrink-0"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>

        <div className="w-full sm:w-auto sm:flex-1 min-w-0 flex items-center gap-2 sm:gap-3 studio-inset rounded-lg px-2.5 sm:px-3 py-1.5">
          <span
            id="timecode-current"
            className="font-mono text-xs text-[#00f0ff] tabular-nums w-11 sm:w-14 text-right shrink-0"
          >
            {formatTime(samplePosition, sampleRate)}
          </span>

          <input
            id="slider-timeline"
            aria-label="Playback Timeline"
            type="range"
            min={0}
            max={Math.max(1, durationSamples)}
            step={800}
            value={Math.min(samplePosition, durationSamples)}
            onChange={(e) => onSeek(Number(e.target.value))}
            className="studio-slider flex-1 min-w-0"
          />

          <span
            id="timecode-duration"
            className="font-mono text-xs text-[#7f8fa8] tabular-nums w-11 sm:w-14 shrink-0"
          >
            {formatTime(durationSamples, sampleRate)}
          </span>
        </div>
      </div>

      {/* Mobile collapsible toggle for global DSP controls */}
      <button
        id="btn-toggle-mobile-controls"
        type="button"
        aria-expanded={showMobileControls}
        onClick={() => setShowMobileControls((prev) => !prev)}
        className="sm:hidden w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg studio-inset text-xs font-mono text-[#b7c7de] hover:border-[#00f0ff]/35 transition cursor-pointer"
      >
        <span className="flex items-center gap-2 min-w-0 truncate">
          <Sliders className="w-3.5 h-3.5 text-[#00f0ff] shrink-0" />
          <span className="truncate">
            Studio Controls · {bpm} BPM · {globalPitch >= 0 ? `+${globalPitch}` : globalPitch}st ·{' '}
            {Math.round(reverbMix * 100)}% Rev
          </span>
        </span>
        <ChevronDown
          className={`w-4 h-4 text-[#7f8fa8] shrink-0 transition-transform duration-150 ${
            showMobileControls ? 'rotate-180 text-[#00f0ff]' : ''
          }`}
        />
      </button>

      {/* Bottom row: 7 Global Acoustic Sliders */}
      <div
        className={`${
          showMobileControls ? 'grid' : 'hidden'
        } sm:grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 sm:gap-3`}
      >
        <div className="studio-inset rounded-lg px-3 py-2 flex flex-col gap-1">
          <div className="flex items-center justify-between text-[11px] font-mono">
            <span className="text-[#8fa1bc]">TEMPO BPM</span>
            <span id="val-bpm" className="text-[#00f0ff] font-semibold">
              {bpm}
            </span>
          </div>
          <input
            id="slider-bpm"
            aria-label="Tempo BPM"
            type="range"
            min={48}
            max={160}
            step={1}
            value={bpm}
            onChange={(e) => onChangeBpm(Number(e.target.value))}
            className="studio-slider w-full"
          />
        </div>

        <div className="studio-inset rounded-lg px-3 py-2 flex flex-col gap-1">
          <div className="flex items-center justify-between text-[11px] font-mono">
            <span className="text-[#8fa1bc]">KEY / PITCH</span>
            <span id="val-global-pitch" className="text-[#00e5a0] font-semibold">
              {globalPitch > 0 ? `+${globalPitch} st` : `${globalPitch} st`}
            </span>
          </div>
          <input
            id="slider-global-pitch"
            aria-label="Global Song Pitch Shift"
            type="range"
            min={-12}
            max={12}
            step={1}
            value={globalPitch}
            onChange={(e) => onChangeGlobalPitch(Number(e.target.value))}
            className="studio-slider slider-emerald w-full"
          />
        </div>

        <div className="studio-inset rounded-lg px-3 py-2 flex flex-col gap-1">
          <div className="flex items-center justify-between text-[11px] font-mono">
            <span className="text-[#8fa1bc]">FORMANT SPREAD</span>
            <span id="val-formant-spread" className="text-[#00e5a0] font-semibold">
              {formantSpread.toFixed(2)}x
            </span>
          </div>
          <input
            id="slider-formant-spread"
            aria-label="Choir Formant Spread"
            type="range"
            min={0.4}
            max={1.6}
            step={0.02}
            value={formantSpread}
            onChange={(e) => onChangeFormantSpread(Number(e.target.value))}
            className="studio-slider slider-emerald w-full"
          />
        </div>

        <div className="studio-inset rounded-lg px-3 py-2 flex flex-col gap-1">
          <div className="flex items-center justify-between text-[11px] font-mono">
            <span className="text-[#8fa1bc] flex items-center gap-1">
              <Sliders className="w-3 h-3 text-[#ff2e93]" /> GENDER SHIFT
            </span>
            <span id="val-gender-shift" className="text-[#ff2e93] font-semibold">
              {genderShift >= 0 ? `+${(genderShift * 100).toFixed(0)}%` : `${(genderShift * 100).toFixed(0)}%`}
            </span>
          </div>
          <input
            id="slider-gender-shift"
            aria-label="Choir Gender Formant Shift"
            type="range"
            min={-0.14}
            max={0.14}
            step={0.01}
            value={genderShift}
            onChange={(e) => onChangeGenderShift(Number(e.target.value))}
            className="studio-slider slider-magenta w-full"
          />
        </div>

        <div className="studio-inset rounded-lg px-3 py-2 flex flex-col gap-1">
          <div className="flex items-center justify-between text-[11px] font-mono">
            <span className="text-[#8fa1bc]">FDN HALL REVERB</span>
            <span id="val-reverb" className="text-[#ffb020] font-semibold">
              {Math.round(reverbMix * 100)}%
            </span>
          </div>
          <input
            id="slider-reverb"
            aria-label="FDN Hall Reverb Mix"
            type="range"
            min={0}
            max={0.75}
            step={0.01}
            value={reverbMix}
            onChange={(e) => onChangeReverbMix(Number(e.target.value))}
            className="studio-slider slider-amber w-full"
          />
        </div>

        <div className="studio-inset rounded-lg px-3 py-2 flex flex-col gap-1">
          <div className="flex items-center justify-between text-[11px] font-mono">
            <span className="text-[#8fa1bc]">DICTION CLARITY</span>
            <span id="val-diction-clarity" className="text-[#00e5a0] font-semibold">
              {Math.round(dictionClarity * 100)}%
            </span>
          </div>
          <input
            id="slider-diction-clarity"
            aria-label="Choir Diction Clarity"
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={dictionClarity}
            onChange={(e) => onChangeDictionClarity(Number(e.target.value))}
            className="studio-slider slider-emerald w-full"
          />
        </div>

        <div className="col-span-2 sm:col-span-1 studio-inset rounded-lg px-3 py-2 flex flex-col gap-1">
          <div className="flex items-center justify-between text-[11px] font-mono">
            <span className="text-[#8fa1bc] flex items-center gap-1">
              <Volume2 className="w-3 h-3 text-[#00f0ff]" /> MASTER
            </span>
            <span id="val-master-gain" className="text-[#00f0ff] font-semibold">
              {Math.round(masterGain * 100)}%
            </span>
          </div>
          <input
            id="slider-master-gain"
            aria-label="Master Volume"
            type="range"
            min={0}
            max={1.25}
            step={0.01}
            value={masterGain}
            onChange={(e) => onChangeMasterGain(Number(e.target.value))}
            className="studio-slider w-full"
          />
        </div>
      </div>
    </section>
  );
};
