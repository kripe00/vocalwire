import React from 'react';
import { Pause, Play, RotateCcw, Sliders, Volume2 } from 'lucide-react';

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
  formantSpread: number;
  onChangeFormantSpread: (val: number) => void;
  genderShift: number;
  onChangeGenderShift: (val: number) => void;
  reverbMix: number;
  onChangeReverbMix: (val: number) => void;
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
  formantSpread,
  onChangeFormantSpread,
  genderShift,
  onChangeGenderShift,
  reverbMix,
  onChangeReverbMix,
  masterGain,
  onChangeMasterGain,
}) => {
  return (
    <section
      aria-label="Transport and Global DSP Controls"
      className="studio-surface rounded-xl px-4 py-3.5 flex flex-col gap-3.5"
    >
      {/* Top row: Transport buttons + timeline scrubber */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <button
            id="btn-play-pause"
            type="button"
            onClick={onTogglePlay}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold border transition cursor-pointer ${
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
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#111824] hover:bg-[#1a2436] text-[#9fb1ca] hover:text-[#eef5ff] border border-white/10 transition cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-w-[200px] flex items-center gap-3 studio-inset rounded-lg px-3 py-1.5">
          <span
            id="timecode-current"
            className="font-mono text-xs text-[#00f0ff] tabular-nums w-14 text-right"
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
            className="studio-slider flex-1"
          />

          <span
            id="timecode-duration"
            className="font-mono text-xs text-[#7f8fa8] tabular-nums w-14"
          >
            {formatTime(durationSamples, sampleRate)}
          </span>
        </div>
      </div>

      {/* Bottom row: 5 Global Acoustic Sliders */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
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

        <div className="studio-inset rounded-lg px-3 py-2 flex flex-col gap-1 col-span-2 sm:col-span-1">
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
