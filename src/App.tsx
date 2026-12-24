import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AudioEngineController } from './audio/AudioEngineController';
import { ChoirStage } from './components/ChoirStage';
import { ExportModal } from './components/ExportModal';
import { HeaderBar } from './components/HeaderBar';
import { LyricsPanel } from './components/LyricsPanel';
import { MainStageMode, PianoStage } from './components/PianoStage';
import { TransportDeck } from './components/TransportDeck';
import { VoiceRack, VoiceRackItemState } from './components/VoiceRack';
import { DEFAULT_SAMPLE_RATE, InstrumentType, LanguageCode, MetronomeMode, clamp } from './dsp/types';
import {
  ExportProgress,
  ExportResult,
  exportChoirVideo,
  getExportVideoProfile,
  triggerBlobDownload,
} from './export/Mp4Exporter';
import { ChoirSong, VocaliseMode, compileChoirScore } from './sequencer/ChoirScheduler';
import {
  ChoirPresetId,
  EnsemblePresetId,
  SURPRISE_COMBOS,
  SpacePresetId,
  StylePresetId,
  applyEnsemblePreset,
  buildChoirPresetState,
  getSpacePresetParams,
  getStylePresetParams,
  toggleEnsembleVocals,
} from './sequencer/choirPresets';
import { DEMO_SONGS } from './sequencer/demoSongs';
import { HarmonyMode, applyHarmonyMode } from './sequencer/harmonyModes';
import { importMidiToChoirSong } from './sequencer/midiImporter';
import { StageViewMode } from './visualizer/HeadCanvasRenderer';
import { OutfitThemeId, resolveOutfitTheme } from './visualizer/blobOutfits';

const IMPORTED_SONGS_STORAGE_KEY = 'vocalwire:imported-songs:v1';

function loadStoredImportedSongs(): ChoirSong[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(IMPORTED_SONGS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is ChoirSong =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof item.id === 'string' &&
        item.id.startsWith('midi-') &&
        typeof item.title === 'string' &&
        typeof item.bpm === 'number' &&
        typeof item.lyrics === 'string' &&
        Array.isArray(item.tracks) &&
        item.tracks.length > 0,
    );
  } catch {
    return [];
  }
}

function saveStoredImportedSongs(songs: ChoirSong[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(IMPORTED_SONGS_STORAGE_KEY, JSON.stringify(songs));
  } catch {
    // Ignore storage quota / private-mode errors
  }
}

export const App: React.FC = () => {
  const controllerRef = useRef<AudioEngineController | null>(null);
  if (!controllerRef.current) {
    controllerRef.current = new AudioEngineController();
  }
  const controller = controllerRef.current;

  const [importedSongs, setImportedSongs] = useState<ChoirSong[]>(() => loadStoredImportedSongs());
  const songs = useMemo(() => [...DEMO_SONGS, ...importedSongs], [importedSongs]);
  const [activeSongId, setActiveSongId] = useState<string>(
    DEMO_SONGS.find((s) => s.id === 'loch-lomond')?.id ?? DEMO_SONGS[0].id,
  );
  const activeSong = useMemo(
    () => songs.find((s) => s.id === activeSongId) ?? songs[0],
    [songs, activeSongId],
  );

  const initialLang: LanguageCode = activeSong.defaultLanguage ?? 'en';
  const [bpm, setBpm] = useState<number>(activeSong.bpm);
  const [language, setLanguage] = useState<LanguageCode>(initialLang);
  const [lyrics, setLyrics] = useState<string>(
    initialLang === 'no' && activeSong.norwegianLyrics ? activeSong.norwegianLyrics : activeSong.lyrics,
  );
  const [formantSpread, setFormantSpread] = useState<number>(1.0);
  const [genderShift, setGenderShift] = useState<number>(0.0);
  const [reverbMix, setReverbMix] = useState<number>(activeSong.reverbMix);
  const [masterGain, setMasterGain] = useState<number>(0.85);
  const [dictionClarity, setDictionClarity] = useState<number>(0.75);
  const [globalPitchSemitones, setGlobalPitchSemitones] = useState<number>(0);
  const [harmonyMode, setHarmonyMode] = useState<HarmonyMode>('original');
  const [choirPreset, setChoirPreset] = useState<ChoirPresetId>('standard');
  const [ensemblePreset, setEnsemblePreset] = useState<EnsemblePresetId>('choir');
  const [spacePreset, setSpacePreset] = useState<SpacePresetId>('hall');
  const [stylePreset, setStylePreset] = useState<StylePresetId>('natural');
  const [vocaliseMode, setVocaliseMode] = useState<VocaliseMode>('text');
  const [activeSurpriseName, setActiveSurpriseName] = useState<string | null>(null);
  const surpriseIndexRef = useRef<number>(0);

  const [voiceConfigs, setVoiceConfigs] = useState(activeSong.tracks.map((t) => ({ ...t.config })));
  const [isPlaying, setIsPlaying] = useState(false);
  const [samplePosition, setSamplePosition] = useState(0);
  const [audioMode, setAudioMode] = useState<'idle' | 'worklet' | 'script'>('idle');
  const [audioSampleRate, setAudioSampleRate] = useState<number>(DEFAULT_SAMPLE_RATE);
  const [midiError, setMidiError] = useState<string | null>(null);
  const [stageViewMode, setStageViewMode] = useState<StageViewMode>('3d');
  const [pianoModeOpen, setPianoModeOpen] = useState<boolean>(false);
  const [outfitTheme, setOutfitTheme] = useState<OutfitThemeId>('auto');
  const [metronomeMode, setMetronomeMode] = useState<MetronomeMode>('visual');
  const [mobileTab, setMobileTab] = useState<'lyrics' | 'voices'>('lyrics');

  // Export modal state
  const [exportOpen, setExportOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState<ExportProgress | null>(null);
  const [exportResult, setExportResult] = useState<ExportResult | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const exportAbortRef = useRef<AbortController | null>(null);

  const effectiveSong = useMemo(
    () => applyHarmonyMode(activeSong, harmonyMode),
    [activeSong, harmonyMode],
  );

  const compiledScore = useMemo(() => {
    const score = compileChoirScore(
      effectiveSong,
      bpm,
      lyrics,
      audioSampleRate,
      language,
      vocaliseMode,
    );
    // Preserve user voice rack overrides onto compiled score tracks
    score.tracks.forEach((tr, idx) => {
      if (voiceConfigs[idx]) {
        tr.config = { ...voiceConfigs[idx] };
      }
    });
    return score;
  }, [effectiveSong, bpm, lyrics, voiceConfigs, audioSampleRate, language, vocaliseMode]);

  // Sync local UI controls when a built-in song definition updates via Vite HMR
  const prevActiveSongRef = useRef<ChoirSong>(activeSong);
  useEffect(() => {
    const prevSong = prevActiveSongRef.current;
    if (prevSong === activeSong) return;
    prevActiveSongRef.current = activeSong;
    if (activeSong.id.startsWith('midi-')) return;

    if (prevSong.id === activeSong.id) {
      setBpm(activeSong.bpm);
      setReverbMix(activeSong.reverbMix);
      setVoiceConfigs(activeSong.tracks.map((t) => ({ ...t.config })));

      const trimmedLyrics = lyrics.trim();
      const matchesPrevEn = trimmedLyrics === prevSong.lyrics.trim();
      const matchesPrevNo =
        prevSong.norwegianLyrics !== undefined &&
        trimmedLyrics === prevSong.norwegianLyrics.trim();
      if (matchesPrevEn || matchesPrevNo) {
        setLyrics(
          language === 'no' && activeSong.norwegianLyrics
            ? activeSong.norwegianLyrics
            : activeSong.lyrics,
        );
      }
    }
  }, [activeSong, lyrics, language]);

  // Persist user edits to lyrics, BPM, and language on imported MIDI songs
  useEffect(() => {
    if (!activeSongId.startsWith('midi-')) return;
    setImportedSongs((prev) => {
      let changed = false;
      const next = prev.map((song) => {
        if (song.id !== activeSongId) return song;
        if (
          song.lyrics === lyrics &&
          song.bpm === bpm &&
          (song.defaultLanguage ?? 'en') === language
        ) {
          return song;
        }
        changed = true;
        return {
          ...song,
          lyrics,
          bpm,
          defaultLanguage: language,
        };
      });
      if (!changed) return prev;
      saveStoredImportedSongs(next);
      return next;
    });
  }, [activeSongId, lyrics, bpm, language]);

  // Sync score into audio controller whenever arrangement, BPM, or lyrics change
  const prevSongIdRef = useRef<string>(activeSong.id);
  const prevSongObjRef = useRef<ChoirSong>(activeSong);
  useEffect(() => {
    const isSameSong =
      prevSongIdRef.current === activeSong.id &&
      (activeSong.id.startsWith('midi-') || prevSongObjRef.current === activeSong);
    prevSongIdRef.current = activeSong.id;
    prevSongObjRef.current = activeSong;
    controller.loadScore(compiledScore, isSameSong);
    if (!isSameSong) {
      setSamplePosition(0);
      setIsPlaying(false);
    }
  }, [controller, compiledScore, activeSong]);

  // Sync global DSP params
  const spaceParams = useMemo(() => getSpacePresetParams(spacePreset), [spacePreset]);
  const styleParams = useMemo(() => getStylePresetParams(stylePreset), [stylePreset]);

  useEffect(() => {
    controller.setParams({
      formantSpread,
      genderShift,
      reverbMix,
      reverbDecay: spaceParams.reverbDecay,
      reverbDamping: spaceParams.reverbDamping,
      masterGain,
      dictionClarity,
      globalPitchSemitones,
      vibratoDepth: styleParams.vibratoDepth,
      jitterDepth: styleParams.jitterDepth,
      breathiness: styleParams.breathiness,
      pitchGlideSpeed: styleParams.pitchGlideSpeed,
      metronomeClick: metronomeMode === 'click',
    });
  }, [
    controller,
    formantSpread,
    genderShift,
    reverbMix,
    spaceParams,
    styleParams,
    masterGain,
    dictionClarity,
    globalPitchSemitones,
    metronomeMode,
  ]);

  // Poll UI playback timecode & backend mode smoothly (throttled ~15Hz for samplePosition on mobile)
  useEffect(() => {
    controller.onAudioBackendReady = (mode) => {
      setAudioMode(mode);
      setAudioSampleRate(controller.getSampleRate());
    };
    controller.onPlaybackEnded = () => setIsPlaying(false);

    let rafId = 0;
    let lastPosSyncMs = 0;
    let prevPlaying = controller.getLatestTelemetry().isPlaying;
    let prevMode = controller.getBackendMode();

    const syncUi = (nowMs: number) => {
      const snap = controller.getLatestTelemetry();
      const mode = controller.getBackendMode();

      if (snap.isPlaying !== prevPlaying) {
        prevPlaying = snap.isPlaying;
        setIsPlaying(snap.isPlaying);
        setSamplePosition(snap.samplePosition);
        lastPosSyncMs = nowMs;
      } else if (!snap.isPlaying || nowMs - lastPosSyncMs >= 65) {
        setSamplePosition((prev) => (prev === snap.samplePosition ? prev : snap.samplePosition));
        lastPosSyncMs = nowMs;
      }

      if (mode !== prevMode) {
        prevMode = mode;
        setAudioMode(mode);
      }

      rafId = requestAnimationFrame(syncUi);
    };
    rafId = requestAnimationFrame(syncUi);

    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [controller]);

  useEffect(() => {
    return () => {
      controller.dispose();
    };
  }, [controller]);

  const handleSelectSong = useCallback(
    (songId: string) => {
      const found = songs.find((s) => s.id === songId);
      if (!found) return;
      controller.stop();
      setMidiError(null);
      const nextLang: LanguageCode = found.defaultLanguage ?? 'en';
      setActiveSongId(found.id);
      setBpm(found.bpm);
      setLanguage(nextLang);
      setLyrics(nextLang === 'no' && found.norwegianLyrics ? found.norwegianLyrics : found.lyrics);
      setReverbMix(found.reverbMix);
      setVoiceConfigs(found.tracks.map((t) => ({ ...t.config })));
      setChoirPreset('standard');
      setEnsemblePreset(
        found.tracks.every((t) => (t.config.instrument ?? 'vocal') === 'vocal') ? 'choir' : 'custom',
      );
      setSpacePreset('hall');
      setStylePreset('natural');
      setActiveSurpriseName(null);
      setIsPlaying(false);
      setSamplePosition(0);
    },
    [songs, controller],
  );

  const handleChangeLanguage = useCallback(
    (nextLang: LanguageCode) => {
      setLanguage(nextLang);
      const isDefaultEn = lyrics.trim() === activeSong.lyrics.trim();
      const isDefaultNo =
        activeSong.norwegianLyrics !== undefined &&
        lyrics.trim() === activeSong.norwegianLyrics.trim();
      if (nextLang === 'no' && isDefaultEn && activeSong.norwegianLyrics) {
        setLyrics(activeSong.norwegianLyrics);
      } else if (nextLang !== 'no' && isDefaultNo) {
        setLyrics(activeSong.lyrics);
      }
    },
    [activeSong, lyrics],
  );

  const handleImportMidi = useCallback(
    async (file: File) => {
      try {
        setMidiError(null);
        const buf = await file.arrayBuffer();
        const cleanTargetTitle = (
          file.name.replace(/\.(mid|midi|kar)$/i, '').replace(/[_-]+/g, ' ').trim() ||
          'Imported Choir MIDI'
        ).toLowerCase();
        const existing = importedSongs.find(
          (s) => s.title.trim().toLowerCase() === cleanTargetTitle,
        );
        const fallbackLyrics = existing
          ? activeSongId === existing.id
            ? lyrics
            : existing.lyrics
          : lyrics;
        const imported = importMidiToChoirSong(buf, file.name, fallbackLyrics);
        const usedExtractedLyrics = imported.lyrics !== fallbackLyrics;
        const nextLang: LanguageCode = usedExtractedLyrics
          ? 'en'
          : existing?.defaultLanguage ?? language;
        const storedSong: ChoirSong = {
          ...imported,
          id: existing ? existing.id : imported.id,
          defaultLanguage: nextLang,
        };

        controller.stop();
        setImportedSongs((prev) => {
          const matchIdx = prev.findIndex(
            (s) => s.title.trim().toLowerCase() === cleanTargetTitle,
          );
          const next =
            matchIdx >= 0
              ? prev.map((s, idx) => (idx === matchIdx ? storedSong : s))
              : [...prev, storedSong];
          saveStoredImportedSongs(next);
          return next;
        });
        setActiveSongId(storedSong.id);
        setBpm(storedSong.bpm);
        setLanguage(nextLang);
        setLyrics(storedSong.lyrics);
        setReverbMix(storedSong.reverbMix);
        setVoiceConfigs(storedSong.tracks.map((t) => ({ ...t.config })));
        setChoirPreset('standard');
        setEnsemblePreset(
          storedSong.tracks.every((t) => (t.config.instrument ?? 'vocal') === 'vocal') ? 'choir' : 'custom',
        );
        setSpacePreset('hall');
        setStylePreset('natural');
        setActiveSurpriseName(null);
        setIsPlaying(false);
        setSamplePosition(0);
      } catch (err) {
        setMidiError(err instanceof Error ? err.message : 'Failed to parse MIDI file.');
      }
    },
    [activeSongId, controller, importedSongs, lyrics, language],
  );

  const handleDeleteImportedSong = useCallback(
    (songId: string) => {
      setImportedSongs((prev) => {
        const next = prev.filter((s) => s.id !== songId);
        saveStoredImportedSongs(next);
        return next;
      });
      if (songId === activeSongId) {
        const fallback = DEMO_SONGS.find((s) => s.id === 'loch-lomond') ?? DEMO_SONGS[0];
        const nextLang: LanguageCode = fallback.defaultLanguage ?? 'en';
        controller.stop();
        setMidiError(null);
        setActiveSongId(fallback.id);
        setBpm(fallback.bpm);
        setLanguage(nextLang);
        setLyrics(nextLang === 'no' && fallback.norwegianLyrics ? fallback.norwegianLyrics : fallback.lyrics);
        setReverbMix(fallback.reverbMix);
        setVoiceConfigs(fallback.tracks.map((t) => ({ ...t.config })));
        setIsPlaying(false);
        setSamplePosition(0);
      }
    },
    [activeSongId, controller],
  );

  const handleTogglePlay = useCallback(() => {
    if (controller.getLatestTelemetry().isPlaying) {
      controller.pause();
      setIsPlaying(false);
    } else {
      setIsPlaying(true);
      void controller.play().catch(() => {
        setIsPlaying(false);
      });
    }
  }, [controller]);

  const handleStop = useCallback(() => {
    controller.stop();
    setIsPlaying(false);
    setSamplePosition(0);
  }, [controller]);

  const handleSeek = useCallback(
    (pos: number) => {
      controller.seek(pos);
      setSamplePosition(pos);
    },
    [controller],
  );

  // Spacebar shortcut for Play/Pause everywhere except active text entry
  useEffect(() => {
    const nonTextInputTypes = new Set(['range', 'button', 'checkbox', 'radio', 'submit', 'reset', 'file']);
    const onKeyDown = (ev: KeyboardEvent) => {
      if ((ev.code === 'Space' || ev.key === ' ') && !ev.metaKey && !ev.ctrlKey && !ev.altKey) {
        const target = ev.target as HTMLElement | null;
        const tag = target?.tagName;
        if (tag === 'TEXTAREA' || target?.isContentEditable) {
          return;
        }
        if (tag === 'INPUT') {
          const inputType = (target as HTMLInputElement).type?.toLowerCase() ?? 'text';
          if (!nonTextInputTypes.has(inputType)) {
            return;
          }
        }
        ev.preventDefault();
        ev.stopPropagation();
        if (ev.repeat) return;
        handleTogglePlay();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [handleTogglePlay]);

  const handleToggleMute = useCallback(
    (idx: number) => {
      setVoiceConfigs((prev) =>
        prev.map((v, i) => {
          if (i !== idx) return v;
          const muted = !v.muted;
          controller.setVoiceControl({ voiceIndex: idx, muted });
          return { ...v, muted };
        }),
      );
    },
    [controller],
  );

  const handleToggleSolo = useCallback(
    (idx: number) => {
      setVoiceConfigs((prev) =>
        prev.map((v, i) => {
          if (i !== idx) return v;
          const solo = !v.solo;
          controller.setVoiceControl({ voiceIndex: idx, solo });
          return { ...v, solo };
        }),
      );
    },
    [controller],
  );

  const handleChangeTractScale = useCallback(
    (idx: number, tractLengthScale: number) => {
      setVoiceConfigs((prev) =>
        prev.map((v, i) => {
          if (i !== idx) return v;
          controller.setVoiceControl({ voiceIndex: idx, tractLengthScale });
          return { ...v, tractLengthScale };
        }),
      );
    },
    [controller],
  );

  const handleChangePan = useCallback(
    (idx: number, pan: number) => {
      setVoiceConfigs((prev) =>
        prev.map((v, i) => {
          if (i !== idx) return v;
          controller.setVoiceControl({ voiceIndex: idx, pan });
          return { ...v, pan };
        }),
      );
    },
    [controller],
  );

  const handleChangeTenseness = useCallback(
    (idx: number, baseTenseness: number) => {
      setVoiceConfigs((prev) =>
        prev.map((v, i) => {
          if (i !== idx) return v;
          controller.setVoiceControl({ voiceIndex: idx, baseTenseness });
          return { ...v, baseTenseness };
        }),
      );
    },
    [controller],
  );

  const handleChangePitchShift = useCallback(
    (idx: number, pitchShiftSemitones: number) => {
      setVoiceConfigs((prev) =>
        prev.map((v, i) => {
          if (i !== idx) return v;
          controller.setVoiceControl({ voiceIndex: idx, pitchShiftSemitones });
          return { ...v, pitchShiftSemitones };
        }),
      );
    },
    [controller],
  );

  const hasVocalVoices = useMemo(
    () => voiceConfigs.some((v) => (v.instrument ?? 'vocal') === 'vocal'),
    [voiceConfigs],
  );

  const handleChangeInstrument = useCallback(
    (idx: number, instrument: InstrumentType) => {
      setEnsemblePreset('custom');
      setVoiceConfigs((prev) =>
        prev.map((v, i) => {
          if (i !== idx) return v;
          controller.setVoiceControl({ voiceIndex: idx, instrument });
          return { ...v, instrument };
        }),
      );
      setActiveSurpriseName(null);
    },
    [controller],
  );

  const handleSelectEnsemblePreset = useCallback(
    (preset: EnsemblePresetId) => {
      setEnsemblePreset(preset);
      setVoiceConfigs((prev) => {
        const next = applyEnsemblePreset(prev, preset);
        next.forEach((cfg, idx) => {
          controller.setVoiceControl({
            voiceIndex: idx,
            instrument: cfg.instrument ?? 'vocal',
          });
        });
        return next;
      });
      setActiveSurpriseName(null);
    },
    [controller],
  );

  const handleToggleAllVocals = useCallback(() => {
    setEnsemblePreset('custom');
    setVoiceConfigs((prev) => {
      const currentlyHasVocals = prev.some((v) => (v.instrument ?? 'vocal') === 'vocal');
      const next = toggleEnsembleVocals(prev, !currentlyHasVocals);
      next.forEach((cfg, idx) => {
        controller.setVoiceControl({
          voiceIndex: idx,
          instrument: cfg.instrument ?? 'vocal',
        });
      });
      return next;
    });
    setActiveSurpriseName(null);
  }, [controller]);

  const handleChangeHarmonyMode = useCallback((mode: HarmonyMode) => {
    setHarmonyMode(mode);
    setActiveSurpriseName(null);
  }, []);

  const handleChangeVocaliseMode = useCallback((mode: VocaliseMode) => {
    setVocaliseMode(mode);
    setActiveSurpriseName(null);
  }, []);

  const handleSelectSpacePreset = useCallback((space: SpacePresetId) => {
    setSpacePreset(space);
    setReverbMix(getSpacePresetParams(space).reverbMix);
    setActiveSurpriseName(null);
  }, []);

  const handleSelectStylePreset = useCallback((style: StylePresetId) => {
    setStylePreset(style);
    setActiveSurpriseName(null);
  }, []);

  const applyPresetToState = useCallback(
    (presetId: ChoirPresetId) => {
      const nextState = buildChoirPresetState(activeSong, presetId);
      setChoirPreset(presetId);
      setSpacePreset(nextState.spacePreset);
      setStylePreset(nextState.stylePreset);
      setFormantSpread(nextState.formantSpread);
      setGenderShift(nextState.genderShift);
      setReverbMix(nextState.reverbMix);
      setDictionClarity(nextState.dictionClarity);
      setGlobalPitchSemitones(nextState.globalPitchSemitones);
      setVoiceConfigs(nextState.voiceConfigs);
      if (nextState.language) {
        handleChangeLanguage(nextState.language);
      }
      if (nextState.outfitTheme) {
        setOutfitTheme(nextState.outfitTheme);
      }
      nextState.voiceConfigs.forEach((cfg, idx) => {
        controller.setVoiceControl({
          voiceIndex: idx,
          tractLengthScale: cfg.tractLengthScale,
          baseTenseness: cfg.baseTenseness,
          pitchShiftSemitones: cfg.pitchShiftSemitones ?? 0,
        });
      });
    },
    [activeSong, controller, handleChangeLanguage],
  );

  const handleSelectChoirPreset = useCallback(
    (presetId: ChoirPresetId) => {
      applyPresetToState(presetId);
      setActiveSurpriseName(null);
    },
    [applyPresetToState],
  );

  const handleTriggerSurprise = useCallback(() => {
    const combo = SURPRISE_COMBOS[surpriseIndexRef.current % SURPRISE_COMBOS.length];
    surpriseIndexRef.current += 1;
    applyPresetToState(combo.preset);
    setHarmonyMode(combo.harmony);
    setSpacePreset(combo.space);
    setReverbMix(getSpacePresetParams(combo.space).reverbMix);
    setStylePreset(combo.style);
    setVocaliseMode(combo.vocalise);
    setActiveSurpriseName(combo.name);
  }, [applyPresetToState]);

  const resolvedOutfitTheme = useMemo(
    () => resolveOutfitTheme(activeSong.id, activeSong.title, outfitTheme),
    [activeSong.id, activeSong.title, outfitTheme],
  );

  const handleCycleMetronomeMode = useCallback(() => {
    setMetronomeMode((prev) =>
      prev === 'off' ? 'visual' : prev === 'visual' ? 'click' : 'off',
    );
  }, []);

  const handleChangeStageMode = useCallback(
    (mode: MainStageMode) => {
      if (mode === 'piano') {
        setPianoModeOpen(true);
      } else {
        controller.setPlaybackMuteMask(null);
        controller.keyboardAllNotesOff();
        setPianoModeOpen(false);
        setStageViewMode(mode);
      }
    },
    [controller],
  );

  const handleResetPerformance = useCallback(() => {
    setHarmonyMode('original');
    setVocaliseMode('text');
    setOutfitTheme('auto');
    setEnsemblePreset('choir');
    applyPresetToState('standard');
    activeSong.tracks.forEach((t, idx) => {
      controller.setVoiceControl({
        voiceIndex: idx,
        instrument: t.config.instrument ?? 'vocal',
      });
    });
    handleChangeLanguage(activeSong.defaultLanguage ?? 'en');
    setActiveSurpriseName(null);
  }, [activeSong, applyPresetToState, controller, handleChangeLanguage]);

  const voiceRackItems: VoiceRackItemState[] = useMemo(() => {
    return voiceConfigs.map((v) => {
      const isBass = v.role === 'BASS' || v.role === 'SUB';
      const unify = 1.0 - dictionClarity * (isBass ? 0.08 : 0.20);
      return {
        ...v,
        effectiveScale: clamp(
          1.0 + (v.tractLengthScale - 1.0) * formantSpread * unify + genderShift,
          0.72,
          1.50,
        ),
      };
    });
  }, [voiceConfigs, formantSpread, genderShift, dictionClarity]);

  const handleStartExport = useCallback(async () => {
    controller.pause();
    setIsPlaying(false);
    setExportOpen(true);
    setIsExporting(true);
    setExportResult(null);
    setExportError(null);
    const profile = getExportVideoProfile();
    setExportProgress({
      frame: 0,
      totalFrames: Math.ceil(
        (compiledScore.durationSamples + DEFAULT_SAMPLE_RATE * 1.5) / profile.samplesPerFrame,
      ),
      percent: 0,
      phase: 'probing',
      codecLabel: 'Initializing WebCodecs...',
      width: profile.width,
      height: profile.height,
      fps: profile.fps,
      samplesPerFrame: profile.samplesPerFrame,
    });

    const abortCtrl = new AbortController();
    exportAbortRef.current = abortCtrl;

    try {
      const result = await exportChoirVideo({
        score: compiledScore,
        globalParams: {
          formantSpread,
          genderShift,
          reverbMix,
          reverbDecay: spaceParams.reverbDecay,
          reverbDamping: spaceParams.reverbDamping,
          masterGain,
          dictionClarity,
          globalPitchSemitones,
          vibratoDepth: styleParams.vibratoDepth,
          jitterDepth: styleParams.jitterDepth,
          breathiness: styleParams.breathiness,
          pitchGlideSpeed: styleParams.pitchGlideSpeed,
          metronomeClick: metronomeMode === 'click',
        },
        voiceOverrides: voiceConfigs.map((v) => ({
          muted: v.muted,
          solo: v.solo,
          tractLengthScale: v.tractLengthScale,
          pan: v.pan,
          baseTenseness: v.baseTenseness,
          gain: v.gain,
          pitchShiftSemitones: v.pitchShiftSemitones ?? 0,
          instrument: v.instrument ?? 'vocal',
        })),
        viewMode: stageViewMode,
        outfitTheme,
        metronomeMode,
        onProgress: setExportProgress,
        signal: abortCtrl.signal,
      });
      setExportResult(result);
      triggerBlobDownload(result.blob, result.filename);
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        setExportOpen(false);
      } else {
        setExportError(err instanceof Error ? err.message : String(err));
      }
    } finally {
      setIsExporting(false);
      exportAbortRef.current = null;
    }
  }, [
    controller,
    compiledScore,
    formantSpread,
    genderShift,
    reverbMix,
    spaceParams,
    styleParams,
    masterGain,
    dictionClarity,
    globalPitchSemitones,
    voiceConfigs,
    stageViewMode,
    outfitTheme,
    metronomeMode,
  ]);

  const handleCancelExport = useCallback(() => {
    exportAbortRef.current?.abort();
  }, []);

  return (
    <div className="min-h-[100dvh] bg-[#05070a] text-[#e6edf7]">
      <div className="max-w-[1440px] mx-auto px-3 sm:px-5 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] flex flex-col gap-3 sm:gap-3.5">
        <HeaderBar
          songs={songs}
          activeSongId={activeSong.id}
          language={language}
          isPlaying={isPlaying}
          onSelectSong={handleSelectSong}
          onImportMidi={handleImportMidi}
          onDeleteImportedSong={handleDeleteImportedSong}
          onStartExport={handleStartExport}
          isExporting={isExporting}
          audioMode={audioMode}
          sampleRate={audioSampleRate}
          voiceCount={compiledScore.tracks.length}
          midiError={midiError}
        />

        <main className="flex flex-col gap-3.5">
          {pianoModeOpen ? (
            <PianoStage
              controller={controller}
              score={compiledScore}
              isPlaying={isPlaying}
              samplePosition={samplePosition}
              globalPitchSemitones={globalPitchSemitones}
              onChangeStageMode={handleChangeStageMode}
              onTogglePlay={handleTogglePlay}
              onStop={handleStop}
              onSeek={handleSeek}
            />
          ) : (
            <ChoirStage
              controller={controller}
              score={compiledScore}
              isPlaying={isPlaying}
              viewMode={stageViewMode}
              outfitTheme={outfitTheme}
              metronomeMode={metronomeMode}
              onChangeViewMode={setStageViewMode}
              onOpenPianoMode={() => handleChangeStageMode('piano')}
              onToggleMute={handleToggleMute}
              onToggleSolo={handleToggleSolo}
              voiceStates={voiceConfigs}
            />
          )}

          <TransportDeck
            isPlaying={isPlaying}
            onTogglePlay={handleTogglePlay}
            onStop={handleStop}
            metronomeMode={metronomeMode}
            onCycleMetronomeMode={handleCycleMetronomeMode}
            beatsPerMeasure={compiledScore.beatsPerMeasure ?? 4}
            samplePosition={samplePosition}
            durationSamples={compiledScore.durationSamples}
            sampleRate={compiledScore.sampleRate}
            onSeek={handleSeek}
            bpm={bpm}
            onChangeBpm={setBpm}
            globalPitch={globalPitchSemitones}
            onChangeGlobalPitch={setGlobalPitchSemitones}
            formantSpread={formantSpread}
            onChangeFormantSpread={setFormantSpread}
            genderShift={genderShift}
            onChangeGenderShift={setGenderShift}
            reverbMix={reverbMix}
            onChangeReverbMix={setReverbMix}
            dictionClarity={dictionClarity}
            onChangeDictionClarity={setDictionClarity}
            masterGain={masterGain}
            onChangeMasterGain={setMasterGain}
          />

          {/* Mobile segmented tab switcher between Lyrics & Voice Mixer */}
          <div
            role="tablist"
            aria-label="Mobile Studio Panels"
            className="sm:hidden grid grid-cols-2 gap-1.5 studio-surface rounded-xl p-1.5"
          >
            <button
              id="btn-mobile-tab-lyrics"
              type="button"
              role="tab"
              aria-selected={mobileTab === 'lyrics'}
              onClick={() => setMobileTab('lyrics')}
              className={`py-2 px-3 rounded-lg text-xs font-semibold transition cursor-pointer ${
                mobileTab === 'lyrics'
                  ? 'bg-[#5b9bd5]/18 text-[#9ac7ee] border border-[#5b9bd5]/40'
                  : 'text-[#8fa1bc] hover:text-[#eef5ff] border border-transparent'
              }`}
            >
              Lyrics &amp; Phonemes
            </button>
            <button
              id="btn-mobile-tab-voices"
              type="button"
              role="tab"
              aria-selected={mobileTab === 'voices'}
              onClick={() => setMobileTab('voices')}
              className={`py-2 px-3 rounded-lg text-xs font-semibold transition cursor-pointer ${
                mobileTab === 'voices'
                  ? 'bg-[#5b9bd5]/18 text-[#9ac7ee] border border-[#5b9bd5]/40'
                  : 'text-[#8fa1bc] hover:text-[#eef5ff] border border-transparent'
              }`}
            >
              Voice Mixer ({voiceConfigs.length}V)
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
            <div className={`lg:col-span-5 ${mobileTab === 'lyrics' ? 'block' : 'hidden sm:block'}`}>
              <LyricsPanel
                song={activeSong}
                bpm={bpm}
                lyrics={lyrics}
                language={language}
                hasVocalVoices={hasVocalVoices}
                vocaliseMode={vocaliseMode}
                onChangeVocaliseMode={handleChangeVocaliseMode}
                onChangeLanguage={handleChangeLanguage}
                onChangeLyrics={setLyrics}
                onResetLyrics={() =>
                  setLyrics(
                    language === 'no' && activeSong.norwegianLyrics
                      ? activeSong.norwegianLyrics
                      : activeSong.lyrics,
                  )
                }
              />
            </div>

            <div className={`lg:col-span-7 ${mobileTab === 'voices' ? 'block' : 'hidden sm:block'}`}>
              <VoiceRack
                voices={voiceRackItems}
                ensemblePreset={ensemblePreset}
                hasVocalVoices={hasVocalVoices}
                onSelectEnsemblePreset={handleSelectEnsemblePreset}
                onToggleAllVocals={handleToggleAllVocals}
                onChangeInstrument={handleChangeInstrument}
                harmonyMode={harmonyMode}
                onChangeHarmonyMode={handleChangeHarmonyMode}
                choirPreset={choirPreset}
                onSelectChoirPreset={handleSelectChoirPreset}
                spacePreset={spacePreset}
                onSelectSpacePreset={handleSelectSpacePreset}
                stylePreset={stylePreset}
                onSelectStylePreset={handleSelectStylePreset}
                outfitTheme={outfitTheme}
                resolvedOutfitTheme={resolvedOutfitTheme}
                onSelectOutfitTheme={setOutfitTheme}
                activeSurpriseName={activeSurpriseName}
                onTriggerSurprise={handleTriggerSurprise}
                onResetPerformance={handleResetPerformance}
                onToggleMute={handleToggleMute}
                onToggleSolo={handleToggleSolo}
                onChangeTractScale={handleChangeTractScale}
                onChangePitchShift={handleChangePitchShift}
                onChangePan={handleChangePan}
                onChangeTenseness={handleChangeTenseness}
              />
            </div>
          </div>
        </main>
      </div>

      <ExportModal
        isOpen={exportOpen}
        isExporting={isExporting}
        progress={exportProgress}
        result={exportResult}
        error={exportError}
        onCancel={handleCancelExport}
        onClose={() => setExportOpen(false)}
      />
    </div>
  );
};

export default App;
