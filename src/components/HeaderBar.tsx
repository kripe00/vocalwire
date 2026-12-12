import React, { useRef } from 'react';
import { Film, FileAudio, Radio } from 'lucide-react';
import { LanguageCode } from '../dsp/types';
import { ChoirSong } from '../sequencer/ChoirScheduler';
import { SongSelector } from './SongSelector';

interface HeaderBarProps {
  songs: ChoirSong[];
  activeSongId: string;
  language: LanguageCode;
  isPlaying: boolean;
  onSelectSong: (songId: string) => void;
  onImportMidi: (file: File) => void;
  onStartExport: () => void;
  isExporting: boolean;
  audioMode: 'idle' | 'worklet' | 'script';
  sampleRate?: number;
  voiceCount: number;
  midiError: string | null;
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  songs,
  activeSongId,
  language,
  isPlaying,
  onSelectSong,
  onImportMidi,
  onStartExport,
  isExporting,
  audioMode,
  sampleRate = 48000,
  voiceCount,
  midiError,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (ev: React.ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    if (file) {
      onImportMidi(file);
    }
    ev.target.value = '';
  };

  const srLabel = `${Math.round((sampleRate / 1000) * 10) / 10}kHz`;
  const backendLabel =
    audioMode === 'worklet'
      ? `AUDIOWORKLET ${srLabel}`
      : audioMode === 'script'
        ? `DSP THREAD ${srLabel}`
        : `${srLabel} · 44-SEG WAVEGUIDE`;

  return (
    <header className="relative z-30 studio-surface rounded-xl px-3 py-2.5 sm:px-4 sm:py-3 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
      <div className="flex items-center gap-3 sm:gap-3.5 min-w-0">
        <div className="w-9 h-9 rounded-lg bg-[#00f0ff]/12 border border-[#00f0ff]/35 flex items-center justify-center shrink-0 shadow-[0_0_18px_rgba(0,240,255,0.2)]">
          <Radio className="w-5 h-5 text-[#00f0ff]" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2 sm:gap-2.5">
            <h1 className="text-lg sm:text-xl font-bold tracking-tight text-[#eef5ff]">
              VocalWire
            </h1>
            <span className="font-mono text-[10px] tracking-wider uppercase px-2 py-0.5 rounded bg-[#00f0ff]/10 text-[#00f0ff] border border-[#00f0ff]/25 shrink-0">
              {voiceCount}V PHYSICAL CHOIR
            </span>
          </div>
          <p className="font-mono text-[11px] text-[#7f8fa8] tracking-wide truncate">
            {backendLabel}
            <span className="hidden sm:inline"> · ZERO SAMPLES · ZERO NEURAL NETS</span>
          </p>
        </div>
      </div>

      <div className="w-full sm:w-auto flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 sm:gap-2.5">
        {midiError && (
          <span
            id="midi-error-badge"
            className="font-mono text-xs text-[#ff2e93] bg-[#ff2e93]/10 border border-[#ff2e93]/30 px-2.5 py-1 rounded-lg"
          >
            {midiError}
          </span>
        )}

        <SongSelector
          songs={songs}
          activeSongId={activeSongId}
          language={language}
          isPlaying={isPlaying}
          onSelectSong={onSelectSong}
          onTriggerImportMidi={() => fileInputRef.current?.click()}
        />

        <input
          ref={fileInputRef}
          id="input-midi-file"
          type="file"
          accept=".mid,.midi"
          onChange={handleFileChange}
          className="hidden"
        />
        <div className="grid grid-cols-2 sm:flex items-center gap-2">
          <button
            id="btn-import-midi"
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 min-h-[38px] sm:min-h-0 rounded-lg text-xs sm:text-sm font-medium bg-[#111824] hover:bg-[#182233] text-[#d6e4f7] border border-white/10 hover:border-[#00f0ff]/40 transition cursor-pointer"
          >
            <FileAudio className="w-3.5 h-3.5 text-[#ffb020] shrink-0" />
            Import MIDI
          </button>

          <button
            id="btn-export-mp4"
            type="button"
            disabled={isExporting}
            onClick={onStartExport}
            className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2 sm:py-1.5 min-h-[38px] sm:min-h-0 rounded-lg text-xs sm:text-sm font-semibold bg-[#00f0ff]/15 hover:bg-[#00f0ff]/25 text-[#00f0ff] border border-[#00f0ff]/45 shadow-[0_0_16px_rgba(0,240,255,0.18)] disabled:opacity-45 transition cursor-pointer"
          >
            <Film className="w-3.5 h-3.5 shrink-0" />
            <span className="sm:hidden">Export MP4</span>
            <span className="hidden sm:inline">Render MP4 (1080p 60fps)</span>
          </button>
        </div>
      </div>
    </header>
  );
};
