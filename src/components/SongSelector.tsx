import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileAudio,
  Music2,
} from 'lucide-react';
import { LanguageCode } from '../dsp/types';
import { ChoirSong } from '../sequencer/ChoirScheduler';

interface SongSelectorProps {
  songs: ChoirSong[];
  activeSongId: string;
  language: LanguageCode;
  isPlaying: boolean;
  onSelectSong: (songId: string) => void;
  onTriggerImportMidi: () => void;
}

export function computeSongDurationSeconds(song: ChoirSong): number {
  let maxBeats = 0;
  for (const track of song.tracks) {
    for (const note of track.notes) {
      const endBeat = note.startBeat + note.durationBeats;
      if (endBeat > maxBeats) {
        maxBeats = endBeat;
      }
    }
  }
  const safeBpm = Math.max(1, song.bpm || 90);
  return (maxBeats * 60) / safeBpm;
}

export function formatShortDuration(seconds: number): string {
  const totalSec = Math.max(0, Math.round(seconds));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function getLyricPreview(song: ChoirSong, language: LanguageCode): string {
  const raw =
    language === 'no' && song.norwegianLyrics ? song.norwegianLyrics : song.lyrics;
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.replace(/-/g, '').replace(/\s+/g, ' ').trim())
    .filter((line) => line.length > 0);
  if (lines.length === 0) return '';
  if (lines[0].length < 24 && lines.length > 1) {
    return `${lines[0]} · ${lines[1]}`;
  }
  return lines[0];
}

export const SongSelector: React.FC<SongSelectorProps> = ({
  songs,
  activeSongId,
  language,
  isPlaying,
  onSelectSong,
  onTriggerImportMidi,
}) => {
  const [open, setOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const activeIndex = useMemo(() => {
    const idx = songs.findIndex((s) => s.id === activeSongId);
    return idx >= 0 ? idx : 0;
  }, [songs, activeSongId]);

  const activeSong = songs[activeIndex] ?? songs[0];

  const activeDurationLabel = useMemo(
    () => (activeSong ? formatShortDuration(computeSongDurationSeconds(activeSong)) : '0:00'),
    [activeSong],
  );

  // Close on outside click/tap
  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (ev: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(ev.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [open]);

  // Keep active highlighted item scrolled into view when navigating via keyboard
  useEffect(() => {
    if (!open) return;
    const el = optionRefs.current[highlightedIndex];
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ block: 'nearest' });
    }
  }, [open, highlightedIndex]);

  const openMenu = () => {
    setHighlightedIndex(activeIndex);
    setOpen(true);
  };

  const toggleMenu = () => {
    if (open) {
      setOpen(false);
    } else {
      openMenu();
    }
  };

  const commitSelection = (songId: string) => {
    if (songId !== activeSongId) {
      onSelectSong(songId);
    }
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleStepSong = (delta: -1 | 1) => {
    if (songs.length <= 1) return;
    const nextIdx = (activeIndex + delta + songs.length) % songs.length;
    onSelectSong(songs[nextIdx].id);
  };

  const handleKeyDown = (ev: React.KeyboardEvent<HTMLDivElement>) => {
    if (!open) {
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
        if ((ev.target as HTMLElement) === triggerRef.current) {
          ev.preventDefault();
          openMenu();
        }
      }
      return;
    }

    if (ev.key === 'Escape') {
      ev.preventDefault();
      ev.stopPropagation();
      setOpen(false);
      triggerRef.current?.focus();
      return;
    }

    if (ev.key === 'ArrowDown') {
      ev.preventDefault();
      ev.stopPropagation();
      setHighlightedIndex((prev) => (prev + 1) % Math.max(1, songs.length));
      return;
    }

    if (ev.key === 'ArrowUp') {
      ev.preventDefault();
      ev.stopPropagation();
      setHighlightedIndex((prev) => (prev - 1 + songs.length) % Math.max(1, songs.length));
      return;
    }

    if (ev.key === 'Home') {
      ev.preventDefault();
      ev.stopPropagation();
      setHighlightedIndex(0);
      return;
    }

    if (ev.key === 'End') {
      ev.preventDefault();
      ev.stopPropagation();
      setHighlightedIndex(Math.max(0, songs.length - 1));
      return;
    }

    if (ev.key === 'Enter' || ev.key === ' ') {
      const target = ev.target as HTMLElement | null;
      if (target?.dataset.importMidiBtn === 'true') {
        return;
      }
      ev.preventDefault();
      ev.stopPropagation();
      const chosen = songs[highlightedIndex];
      if (chosen) {
        commitSelection(chosen.id);
      }
    }
  };

  const isActiveMidi = activeSong?.id.startsWith('midi-') ?? false;

  return (
    <div
      ref={containerRef}
      data-song-menu="true"
      onKeyDown={handleKeyDown}
      className="relative flex items-center w-full sm:w-auto"
    >
      <div
        className={`w-full sm:w-auto flex items-stretch studio-inset rounded-lg transition ${
          open ? 'border-[#00f0ff]/45 shadow-[0_0_18px_rgba(0,240,255,0.14)]' : 'hover:border-white/25'
        }`}
      >
        <button
          ref={triggerRef}
          id="select-demo-song"
          type="button"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls="song-selector-listbox"
          aria-label={`Select Choir Arrangement: ${activeSong?.title ?? ''}`}
          onClick={toggleMenu}
          className="flex-1 min-w-0 flex items-center gap-2.5 px-2.5 py-2 sm:py-1.5 text-left rounded-l-lg hover:bg-white/[0.03] focus:outline-none cursor-pointer"
        >
          <span className="relative flex items-center justify-center w-6 h-6 rounded-md bg-[#0b1018] border border-white/10 shrink-0">
            {isActiveMidi ? (
              <FileAudio className="w-3.5 h-3.5 text-[#ffb020]" />
            ) : (
              <Music2 className="w-3.5 h-3.5 text-[#00f0ff]" />
            )}
            {isPlaying && (
              <span
                aria-hidden="true"
                className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#00f0ff] shadow-[0_0_6px_#00f0ff] animate-pulse"
              />
            )}
          </span>

          <div className="min-w-0 flex-1 sm:flex-none sm:min-w-[160px] sm:max-w-[230px] flex flex-col leading-tight">
            <span className="text-xs sm:text-sm font-semibold text-[#eef5ff] truncate">
              {activeSong?.title ?? 'Select Song'}
            </span>
            {activeSong && (
              <span className="font-mono text-[10px] text-[#7f8fa8] truncate">
                {activeSong.bpm} BPM · {activeDurationLabel} · {activeSong.tracks.length}V
              </span>
            )}
          </div>

          <ChevronDown
            className={`w-3.5 h-3.5 text-[#7f8fa8] shrink-0 transition-transform duration-150 ${
              open ? 'rotate-180 text-[#00f0ff]' : ''
            }`}
          />
        </button>

        <div className="flex items-center border-l border-white/10 px-0.5 shrink-0">
          <button
            id="btn-prev-song"
            type="button"
            disabled={songs.length <= 1}
            onClick={() => handleStepSong(-1)}
            title="Previous song"
            aria-label="Previous song"
            className="p-2.5 sm:p-1.5 rounded-md text-[#8fa1bc] hover:text-[#00f0ff] hover:bg-white/[0.05] disabled:opacity-35 disabled:pointer-events-none transition cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            id="btn-next-song"
            type="button"
            disabled={songs.length <= 1}
            onClick={() => handleStepSong(1)}
            title="Next song"
            aria-label="Next song"
            className="p-2.5 sm:p-1.5 rounded-md text-[#8fa1bc] hover:text-[#00f0ff] hover:bg-white/[0.05] disabled:opacity-35 disabled:pointer-events-none transition cursor-pointer"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {open && (
        <div
          className="absolute left-0 right-0 sm:right-auto top-full mt-2 z-40 sm:w-[420px] studio-surface song-menu-popover rounded-xl border border-[#00f0ff]/30 shadow-[0_20px_50px_rgba(0,0,0,0.78)] backdrop-blur-md overflow-hidden"
        >
          {/* Header strip */}
          <div className="flex items-center justify-between px-3.5 py-2 border-b border-white/10 bg-[#05070a]/65">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[10px] tracking-wider uppercase text-[#7f8fa8]">
                CHOIR ARRANGEMENTS
              </span>
              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#00f0ff]/12 text-[#00f0ff] border border-[#00f0ff]/25">
                {songs.length} SONGS
              </span>
            </div>
            <span
              className={`font-mono text-[10px] px-1.5 py-0.5 rounded border ${
                language === 'no'
                  ? 'bg-[#00e5a0]/12 text-[#00e5a0] border-[#00e5a0]/30'
                  : 'bg-[#00f0ff]/10 text-[#00f0ff] border-[#00f0ff]/25'
              }`}
            >
              {language.toUpperCase()}
            </span>
          </div>

          {/* Scrollable song list */}
          <div
            id="song-selector-listbox"
            role="listbox"
            aria-label="Choir Arrangements"
            className="max-h-[min(60dvh,440px)] overflow-y-auto overscroll-contain p-2 flex flex-col gap-1.5"
          >
            {songs.map((song, idx) => {
              const isActive = song.id === activeSongId;
              const isHighlighted = idx === highlightedIndex;
              const isMidi = song.id.startsWith('midi-');
              const duration = formatShortDuration(computeSongDurationSeconds(song));
              const preview = getLyricPreview(song, language);

              return (
                <button
                  key={song.id}
                  ref={(el) => {
                    optionRefs.current[idx] = el;
                  }}
                  type="button"
                  role="option"
                  aria-selected={isActive}
                  onMouseEnter={() => setHighlightedIndex(idx)}
                  onClick={() => commitSelection(song.id)}
                  className={`w-full text-left rounded-lg px-3 py-2.5 border transition cursor-pointer flex flex-col gap-1 ${
                    isActive
                      ? 'bg-[#00f0ff]/10 border-[#00f0ff]/45 shadow-[0_0_16px_rgba(0,240,255,0.12)]'
                      : isHighlighted
                        ? 'bg-white/[0.06] border-white/20'
                        : 'bg-[#0b1018]/60 border-white/[0.06] hover:bg-white/[0.04] hover:border-white/15'
                  }`}
                >
                  {/* Top row: status + title + BPM/duration */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-5 h-5 rounded flex items-center justify-center shrink-0">
                        {isActive && isPlaying ? (
                          <span
                            aria-hidden="true"
                            className="inline-flex items-end gap-[2px] h-3"
                          >
                            <span
                              className="w-[2.5px] h-full rounded-full bg-[#00f0ff] song-eq-bar"
                              style={{ animationDelay: '0ms' }}
                            />
                            <span
                              className="w-[2.5px] h-full rounded-full bg-[#00f0ff] song-eq-bar"
                              style={{ animationDelay: '180ms' }}
                            />
                            <span
                              className="w-[2.5px] h-full rounded-full bg-[#00f0ff] song-eq-bar"
                              style={{ animationDelay: '340ms' }}
                            />
                          </span>
                        ) : isActive ? (
                          <Check className="w-3.5 h-3.5 text-[#00f0ff]" />
                        ) : (
                          <span className="font-mono text-[10px] text-[#5e708b]">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                        )}
                      </span>

                      <span
                        className={`text-xs sm:text-sm font-semibold truncate ${
                          isActive ? 'text-[#eef5ff]' : 'text-[#d6e4f7]'
                        }`}
                      >
                        {song.title}
                      </span>

                      {isMidi && (
                        <span className="font-mono text-[9px] uppercase px-1.5 py-0.5 rounded bg-[#ffb020]/15 text-[#ffb020] border border-[#ffb020]/30 shrink-0">
                          MIDI
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0 font-mono text-[10px] text-[#8fa1bc]">
                      <span className="px-1.5 py-0.5 rounded bg-[#05070a]/70 border border-white/10 text-[#b7c7de]">
                        {song.bpm} BPM
                      </span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Clock className="w-3 h-3 text-[#6d7f9b]" />
                        {duration}
                      </span>
                    </div>
                  </div>

                  {/* Second row: subtitle */}
                  <div className="pl-7 text-[11px] text-[#9fb1ca] truncate">
                    {song.subtitle}
                  </div>

                  {/* Third row: lyric preview + voice dots & language badge */}
                  <div className="pl-7 flex items-center justify-between gap-2 pt-0.5">
                    <span className="text-[11px] italic text-[#6f829e] truncate">
                      {preview ? `“${preview}”` : ''}
                    </span>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="inline-flex items-center gap-0.5" aria-hidden="true">
                        {song.tracks.map((tr, tIdx) => (
                          <span
                            key={`${song.id}-v-${tr.config.id}-${tIdx}`}
                            className="w-1.5 h-1.5 rounded-full"
                            style={{ backgroundColor: tr.config.color }}
                          />
                        ))}
                      </span>
                      <span className="font-mono text-[10px] text-[#7f8fa8]">
                        {song.tracks.length}V
                      </span>
                      {song.norwegianLyrics && (
                        <span className="font-mono text-[9px] px-1 py-0.5 rounded bg-[#00e5a0]/10 text-[#00e5a0] border border-[#00e5a0]/25">
                          EN/NO
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Footer strip */}
          <div className="flex items-center justify-between gap-2 px-3 py-2 border-t border-white/10 bg-[#05070a]/70">
            <button
              type="button"
              data-import-midi-btn="true"
              onClick={() => {
                setOpen(false);
                onTriggerImportMidi();
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium text-[#d6e4f7] hover:text-[#ffb020] bg-[#111824] hover:bg-[#182233] border border-white/10 hover:border-[#ffb020]/35 transition cursor-pointer"
            >
              <FileAudio className="w-3.5 h-3.5 text-[#ffb020]" />
              Import MIDI (.mid)...
            </button>

            <span className="hidden sm:inline font-mono text-[10px] text-[#60718b]">
              ↑↓ · Enter · Esc
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
