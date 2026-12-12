import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AudioEngineController } from './audio/AudioEngineController';
import { ChoirStage } from './components/ChoirStage';
import { ExportModal } from './components/ExportModal';
import { HeaderBar } from './components/HeaderBar';
import { LyricsPanel } from './components/LyricsPanel';
import { TransportDeck } from './components/TransportDeck';
import { VoiceRack, VoiceRackItemState } from './components/VoiceRack';
import { DEFAULT_SAMPLE_RATE, clamp } from './dsp/types';
import {
  ExportProgress,
  ExportResult,
  exportChoirVideo,
  triggerBlobDownload,
} from './export/Mp4Exporter';
import { ChoirSong, compileChoirScore } from './sequencer/ChoirScheduler';
import { DEMO_SONGS } from './sequencer/demoSongs';
import { importMidiToChoirSong } from './sequencer/midiImporter';

export const App: React.FC = () => {
  const controllerRef = useRef<AudioEngineController | null>(null);
  if (!controllerRef.current) {
    controllerRef.current = new AudioEngineController();
  }
  const controller = controllerRef.current;

  const [songs, setSongs] = useState<ChoirSong[]>(DEMO_SONGS);
  const [activeSongId, setActiveSongId] = useState<string>(DEMO_SONGS[0].id);
  const activeSong = useMemo(
    () => songs.find((s) => s.id === activeSongId) ?? songs[0],
    [songs, activeSongId],
  );

  const [bpm, setBpm] = useState<number>(activeSong.bpm);
  const [lyrics, setLyrics] = useState<string>(activeSong.lyrics);
  const [formantSpread, setFormantSpread] = useState<number>(1.0);
  const [genderShift, setGenderShift] = useState<number>(0.0);
  const [reverbMix, setReverbMix] = useState<number>(activeSong.reverbMix);
  const [masterGain, setMasterGain] = useState<number>(0.85);

  const [voiceConfigs, setVoiceConfigs] = useState(activeSong.tracks.map((t) => ({ ...t.config })));
  const [isPlaying, setIsPlaying] = useState(false);
  const [samplePosition, setSamplePosition] = useState(0);
  const [audioMode, setAudioMode] = useState<'idle' | 'worklet' | 'script'>('idle');
  const [midiError, setMidiError] = useState<string | null>(null);

  // Export modal state
  const [exportOpen, setExportOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState<ExportProgress | null>(null);
  const [exportResult, setExportResult] = useState<ExportResult | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const exportAbortRef = useRef<AbortController | null>(null);

  const compiledScore = useMemo(() => {
    const score = compileChoirScore(activeSong, bpm, lyrics, DEFAULT_SAMPLE_RATE);
    // Preserve user voice rack overrides onto compiled score tracks
    score.tracks.forEach((tr, idx) => {
      if (voiceConfigs[idx]) {
        tr.config = { ...voiceConfigs[idx] };
      }
    });
    return score;
  }, [activeSong, bpm, lyrics, voiceConfigs]);

  // Sync score into audio controller whenever arrangement, BPM, or lyrics change
  const prevSongIdRef = useRef<string>(activeSong.id);
  useEffect(() => {
    const isSameSong = prevSongIdRef.current === activeSong.id;
    prevSongIdRef.current = activeSong.id;
    controller.loadScore(compiledScore, isSameSong);
    if (!isSameSong) {
      setSamplePosition(0);
      setIsPlaying(false);
    }
  }, [controller, compiledScore, activeSong.id]);

  // Sync global DSP params
  useEffect(() => {
    controller.setParams({
      formantSpread,
      genderShift,
      reverbMix,
      masterGain,
    });
  }, [controller, formantSpread, genderShift, reverbMix, masterGain]);

  // Poll UI playback timecode & backend mode smoothly
  useEffect(() => {
    controller.onAudioBackendReady = (mode) => setAudioMode(mode);
    controller.onPlaybackEnded = () => setIsPlaying(false);

    let rafId = 0;
    const syncUi = () => {
      const snap = controller.getLatestTelemetry();
      setSamplePosition(snap.samplePosition);
      setIsPlaying(snap.isPlaying);
      setAudioMode(controller.getBackendMode());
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
      setActiveSongId(found.id);
      setBpm(found.bpm);
      setLyrics(found.lyrics);
      setReverbMix(found.reverbMix);
      setVoiceConfigs(found.tracks.map((t) => ({ ...t.config })));
      setIsPlaying(false);
      setSamplePosition(0);
    },
    [songs, controller],
  );

  const handleImportMidi = useCallback(
    async (file: File) => {
      try {
        setMidiError(null);
        const buf = await file.arrayBuffer();
        const imported = importMidiToChoirSong(buf, file.name, lyrics);
        controller.stop();
        setSongs((prev) => [...prev.filter((s) => !s.id.startsWith('midi-')), imported]);
        setActiveSongId(imported.id);
        setBpm(imported.bpm);
        setReverbMix(imported.reverbMix);
        setVoiceConfigs(imported.tracks.map((t) => ({ ...t.config })));
        setIsPlaying(false);
        setSamplePosition(0);
      } catch (err) {
        setMidiError(err instanceof Error ? err.message : 'Failed to parse MIDI file.');
      }
    },
    [controller, lyrics],
  );

  const handleTogglePlay = useCallback(() => {
    if (controller.getLatestTelemetry().isPlaying) {
      controller.pause();
      setIsPlaying(false);
    } else {
      void controller.play();
      setIsPlaying(true);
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

  // Spacebar shortcut for Play/Pause when not editing lyrics
  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.code === 'Space') {
        const tag = (ev.target as HTMLElement | null)?.tagName;
        if (tag === 'TEXTAREA' || tag === 'INPUT' || tag === 'SELECT') return;
        ev.preventDefault();
        handleTogglePlay();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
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

  const voiceRackItems: VoiceRackItemState[] = useMemo(
    () =>
      voiceConfigs.map((v) => ({
        ...v,
        effectiveScale: clamp(1.0 + (v.tractLengthScale - 1.0) * formantSpread + genderShift, 0.72, 1.35),
      })),
    [voiceConfigs, formantSpread, genderShift],
  );

  const handleStartExport = useCallback(async () => {
    controller.pause();
    setIsPlaying(false);
    setExportOpen(true);
    setIsExporting(true);
    setExportResult(null);
    setExportError(null);
    setExportProgress({
      frame: 0,
      totalFrames: Math.ceil((compiledScore.durationSamples + DEFAULT_SAMPLE_RATE * 1.5) / 800),
      percent: 0,
      phase: 'probing',
      codecLabel: 'Initializing WebCodecs...',
    });

    const abortCtrl = new AbortController();
    exportAbortRef.current = abortCtrl;

    try {
      const result = await exportChoirVideo({
        score: compiledScore,
        globalParams: { formantSpread, genderShift, reverbMix, masterGain },
        voiceOverrides: voiceConfigs.map((v) => ({
          muted: v.muted,
          solo: v.solo,
          tractLengthScale: v.tractLengthScale,
          pan: v.pan,
          baseTenseness: v.baseTenseness,
          gain: v.gain,
        })),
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
  }, [controller, compiledScore, formantSpread, genderShift, reverbMix, masterGain, voiceConfigs]);

  const handleCancelExport = useCallback(() => {
    exportAbortRef.current?.abort();
  }, []);

  return (
    <div className="min-h-screen bg-[#05070a] text-[#e6edf7]">
      <div className="max-w-[1440px] mx-auto px-3 sm:px-5 py-3.5 flex flex-col gap-3.5">
        <HeaderBar
          songs={songs}
          activeSongId={activeSong.id}
          onSelectSong={handleSelectSong}
          onImportMidi={handleImportMidi}
          onStartExport={handleStartExport}
          isExporting={isExporting}
          audioMode={audioMode}
          voiceCount={compiledScore.tracks.length}
          midiError={midiError}
        />

        <main className="flex flex-col gap-3.5">
          <ChoirStage
            controller={controller}
            score={compiledScore}
            isPlaying={isPlaying}
            onToggleMute={handleToggleMute}
            onToggleSolo={handleToggleSolo}
            voiceStates={voiceConfigs}
          />

          <TransportDeck
            isPlaying={isPlaying}
            onTogglePlay={handleTogglePlay}
            onStop={handleStop}
            samplePosition={samplePosition}
            durationSamples={compiledScore.durationSamples}
            sampleRate={compiledScore.sampleRate}
            onSeek={handleSeek}
            bpm={bpm}
            onChangeBpm={setBpm}
            formantSpread={formantSpread}
            onChangeFormantSpread={setFormantSpread}
            genderShift={genderShift}
            onChangeGenderShift={setGenderShift}
            reverbMix={reverbMix}
            onChangeReverbMix={setReverbMix}
            masterGain={masterGain}
            onChangeMasterGain={setMasterGain}
          />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
            <div className="lg:col-span-5">
              <LyricsPanel
                lyrics={lyrics}
                onChangeLyrics={setLyrics}
                onResetLyrics={() => setLyrics(activeSong.lyrics)}
              />
            </div>

            <div className="lg:col-span-7">
              <VoiceRack
                voices={voiceRackItems}
                onToggleMute={handleToggleMute}
                onToggleSolo={handleToggleSolo}
                onChangeTractScale={handleChangeTractScale}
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
