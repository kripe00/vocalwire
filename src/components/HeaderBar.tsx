import React, { useRef } from 'react';
import { Film, FileAudio, Music2, Radio } from 'lucide-react';
import { ChoirSong } from '../sequencer/ChoirScheduler';

interface HeaderBarProps {
  songs: ChoirSong[];
  activeSongId: string;
  onSelectSong: (songId: string) => void;
  onImportMidi: (file: File) => void;
  onStartExport: () => void;
  isExporting: boolean;
  audioMode: 'idle' | 'worklet' | 'script';
  voiceCount: number;
  midiError: string | null;
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  songs,
  activeSongId,
  onSelectSong,
  onImportMidi,
  onStartExport,
  isExporting,
  audioMode,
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

  const backendLabel =
    audioMode === 'worklet'
      ? 'AUDIOWORKLET 48kHz'
      : audioMode === 'script'
        ? 'DSP THREAD 48kHz'
        : '48kHz · 44-SEG WAVEGUIDE';

  return (
    <header className="studio-surface rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3.5">
        <div className="w-9 h-9 rounded-lg bg-[#00f0ff]/12 border border-[#00f0ff]/35 flex items-center justify-center shadow-[0_0_18px_rgba(0,240,255,0.2)]">
          <Radio className="w-5 h-5 text-[#00f0ff]" />
        </div>
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-lg sm:text-xl font-bold tracking-tight text-[#eef5ff]">
              VocalWire
            </h1>
            <span className="font-mono text-[10px] tracking-wider uppercase px-2 py-0.5 rounded bg-[#00f0ff]/10 text-[#00f0ff] border border-[#00f0ff]/25">
              {voiceCount}V PHYSICAL CHOIR
            </span>
          </div>
          <p className="font-mono text-[11px] text-[#7f8fa8] tracking-wide">
            {backendLabel} · ZERO SAMPLES · ZERO NEURAL NETS
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        {midiError && (
          <span
            id="midi-error-badge"
            className="font-mono text-xs text-[#ff2e93] bg-[#ff2e93]/10 border border-[#ff2e93]/30 px-2.5 py-1 rounded-lg"
          >
            {midiError}
          </span>
        )}

        <div className="flex items-center gap-1.5 studio-inset rounded-lg px-2.5 py-1.5">
          <Music2 className="w-3.5 h-3.5 text-[#00f0ff] shrink-0" />
          <label htmlFor="select-demo-song" className="sr-only">
            Select Choir Arrangement
          </label>
          <select
            id="select-demo-song"
            value={activeSongId}
            onChange={(e) => onSelectSong(e.target.value)}
            className="bg-transparent text-xs sm:text-sm font-medium text-[#e6edf7] focus:outline-none cursor-pointer pr-1"
          >
            {songs.map((s) => (
              <option key={s.id} value={s.id} className="bg-[#0b1018] text-[#e6edf7]">
                {s.title}
              </option>
            ))}
          </select>
        </div>

        <input
          ref={fileInputRef}
          id="input-midi-file"
          type="file"
          accept=".mid,.midi"
          onChange={handleFileChange}
          className="hidden"
        />
        <button
          id="btn-import-midi"
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium bg-[#111824] hover:bg-[#182233] text-[#d6e4f7] border border-white/10 hover:border-[#00f0ff]/40 transition cursor-pointer"
        >
          <FileAudio className="w-3.5 h-3.5 text-[#ffb020]" />
          Import MIDI
        </button>

        <button
          id="btn-export-mp4"
          type="button"
          disabled={isExporting}
          onClick={onStartExport}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold bg-[#00f0ff]/15 hover:bg-[#00f0ff]/25 text-[#00f0ff] border border-[#00f0ff]/45 shadow-[0_0_16px_rgba(0,240,255,0.18)] disabled:opacity-45 transition cursor-pointer"
        >
          <Film className="w-3.5 h-3.5" />
          Render MP4 (1080p 60fps)
        </button>
      </div>
    </header>
  );
};
