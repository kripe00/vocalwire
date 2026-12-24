import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Cable, ChevronLeft, ChevronRight, RotateCcw, Tag, Volume2, VolumeX } from 'lucide-react';
import { AudioEngineController } from '../audio/AudioEngineController';
import { INSTRUMENT_OPTIONS, getInstrumentOption } from '../dsp/instrumentCatalog';
import {
  CompiledChoirScore,
  InstrumentType,
  KeyboardVocalVowel,
  clamp,
} from '../dsp/types';
import {
  FallingNote,
  HitJudgment,
  NoteStatus,
  PianoPlayMode,
  PianoTargetTrack,
  ScoreSummary,
  WaitModeGate,
  computeScoreSummary,
  evaluateNoteHit,
  extractFallingNotes,
  findWaitModeGate,
  resolveLeadTrackIndex,
  sweepMissedNotes,
} from '../piano/fallingNotesEngine';
import {
  BLACK_KEY_HEIGHT_RATIO,
  buildHomeRowMapping,
  computeAutoMidiRange,
  computeInitialHomeRowCenter,
  computeKeyboardLayout,
  computeSmartHomeRowCenter,
  hitTestPianoKey,
  midiToNoteLabel,
  midiToWhiteIndex,
} from '../piano/pianoTheory';
import { useWebMidi } from '../piano/useWebMidi';

export type MainStageMode = '3d' | '2d' | 'piano';
type RangeMode = 'auto' | '2' | '3' | '4';
type LabelMode = 'notes' | 'keys' | 'both' | 'off';

interface FreeRibbon {
  midiNote: number;
  startMs: number;
  endMs: number | null;
  color: string;
}

interface HitSpark {
  x: number;
  createdMs: number;
  color: string;
  judgment: HitJudgment;
  text: string;
}

interface PianoStageProps {
  controller: AudioEngineController;
  score: CompiledChoirScore;
  isPlaying: boolean;
  samplePosition: number;
  globalPitchSemitones: number;
  onChangeStageMode: (mode: MainStageMode) => void;
  onTogglePlay: () => void;
  onStop: () => void;
  onSeek: (samplePosition: number) => void;
}

const KEY_ACCENT_BY_INST: Record<InstrumentType, string> = {
  vocal: '#cf7a8b',
  piano: '#6ea8d9',
  strings: '#d4a359',
  organ: '#c9a66b',
  plucked: '#6eb598',
  flute: '#8ec0ea',
  brass: '#e4a45c',
  accordion: '#cf8b6b',
  synth: '#8e9ae8',
  bells: '#7fd1c4',
};

const LABEL_MODE_ORDER: LabelMode[] = ['notes', 'keys', 'both', 'off'];
const LABEL_MODE_TEXT: Record<LabelMode, string> = {
  notes: 'Notes',
  keys: 'Keys',
  both: 'Notes+Keys',
  off: 'No Labels',
};

const VOWEL_OPTIONS: ReadonlyArray<{ id: KeyboardVocalVowel; label: string }> = [
  { id: 'ooh', label: 'Ooh' },
  { id: 'aah', label: 'Aah' },
  { id: 'hmm', label: 'Hmm' },
];

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function getCurrentPhraseInfo(
  score: CompiledChoirScore,
  samplePos: number,
): { words: string[]; activeWordIdx: number } | null {
  const events = score.lyricEvents;
  const phrases = score.phrases;
  if (!events || events.length === 0 || !phrases || phrases.length === 0) return null;

  let active = events[0];
  for (let i = 0; i < events.length; i++) {
    const ev = events[i];
    if (samplePos >= ev.startSample && samplePos <= ev.endSample + score.sampleRate * 0.4) {
      active = ev;
      break;
    }
    if (ev.startSample > samplePos) {
      active = i > 0 ? events[i - 1] : ev;
      break;
    }
    active = ev;
  }

  const phrase = phrases[active.phraseIndex];
  if (!phrase || phrase.length === 0) return null;
  return {
    words: phrase,
    activeWordIdx: samplePos >= active.startSample ? active.wordIndexInPhrase : -1,
  };
}

export const PianoStage: React.FC<PianoStageProps> = ({
  controller,
  score,
  isPlaying,
  samplePosition,
  globalPitchSemitones,
  onChangeStageMode,
  onStop,
  onSeek,
}) => {
  const [playMode, setPlayMode] = useState<PianoPlayMode>('play-along');
  const [instrument, setInstrument] = useState<InstrumentType>('piano');
  const [vocalVowel, setVocalVowel] = useState<KeyboardVocalVowel>('ooh');
  const [targetTrack, setTargetTrack] = useState<PianoTargetTrack>('lead');
  const [backingEnabled, setBackingEnabled] = useState<boolean>(true);
  const [guideSound, setGuideSound] = useState<boolean>(false);
  const [sustain, setSustain] = useState<boolean>(false);
  const [rangeMode, setRangeMode] = useState<RangeMode>('auto');
  const [manualBaseOctave, setManualBaseOctave] = useState<number>(3); // C3
  const [homeCenterWhiteIdx, setHomeCenterWhiteIdx] = useState<number>(() => midiToWhiteIndex(67)); // G4
  const [autoFollowG, setAutoFollowG] = useState<boolean>(true);
  const [labelMode, setLabelMode] = useState<LabelMode>('both');

  const useNordicLabels = useMemo(
    () => typeof navigator !== 'undefined' && /^(nb|nn|no)/i.test(navigator.language || ''),
    [],
  );

  const [canvasSize, setCanvasSize] = useState({ width: 1080, height: 340 });
  const [pressedMidis, setPressedMidis] = useState<Set<number>>(() => new Set());
  const [waitRequiredMidis, setWaitRequiredMidis] = useState<number[]>([]);
  const [scoreHud, setScoreHud] = useState<ScoreSummary>({
    score: 0,
    combo: 0,
    maxCombo: 0,
    perfect: 0,
    good: 0,
    miss: 0,
    totalTargetNotes: 0,
    accuracyPct: 100,
    grade: 'A',
  });
  const [showSummary, setShowSummary] = useState(false);

  const stageBodyRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const keyboardContainerRef = useRef<HTMLDivElement>(null);

  // Live refs for zero-lag 60fps canvas + keyboard/MIDI handlers
  const activePointersRef = useRef<Map<number, number>>(new Map());
  const activePcCodesRef = useRef<Map<string, number>>(new Map());
  const pressedCountsRef = useRef<Map<number, number>>(new Map());
  const freeRibbonsRef = useRef<FreeRibbon[]>([]);
  const sparksRef = useRef<HitSpark[]>([]);
  const statusesRef = useRef<NoteStatus[]>([]);
  const statsRef = useRef({ score: 0, combo: 0, maxCombo: 0 });
  const waitGateRef = useRef<WaitModeGate | null>(null);
  const waitGateSatisfiedRef = useRef<Set<number>>(new Set());
  const visualClockRef = useRef({
    timeSec: 0,
    lastFrameMs: performance.now(),
    holdReleasedAtMs: 0,
  });
  const lastScoreSamplePosRef = useRef<number>(0);
  const summaryShownRef = useRef<boolean>(false);

  // Keep latest reactive values accessible inside stable callbacks
  const playModeRef = useRef(playMode);
  playModeRef.current = playMode;
  const instrumentRef = useRef(instrument);
  instrumentRef.current = instrument;
  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;
  const autoFollowGRef = useRef(autoFollowG);
  autoFollowGRef.current = autoFollowG;
  const homeCenterWhiteIdxRef = useRef(homeCenterWhiteIdx);
  homeCenterWhiteIdxRef.current = homeCenterWhiteIdx;

  const leadTrackIndex = useMemo(() => resolveLeadTrackIndex(score), [score]);

  const fallingNotes = useMemo<FallingNote[]>(
    () => extractFallingNotes(score, targetTrack, globalPitchSemitones),
    [score, targetTrack, globalPitchSemitones],
  );
  const fallingNotesRef = useRef(fallingNotes);
  fallingNotesRef.current = fallingNotes;

  const targetNotesOnly = useMemo(
    () => fallingNotes.filter((n) => n.isTarget),
    [fallingNotes],
  );

  // Compute keyboard MIDI range
  const { minMidi, maxMidi } = useMemo(() => {
    if (rangeMode === 'auto') {
      const source = targetNotesOnly.length > 0 ? targetNotesOnly : fallingNotes;
      return computeAutoMidiRange(source, 2);
    }
    const octs = Number(rangeMode);
    const min = clamp((manualBaseOctave + 1) * 12, 24, 96 - octs * 12);
    return { minMidi: min, maxMidi: min + octs * 12 };
  }, [rangeMode, manualBaseOctave, targetNotesOnly, fallingNotes]);

  const homeMapping = useMemo(
    () => buildHomeRowMapping(homeCenterWhiteIdx, useNordicLabels),
    [homeCenterWhiteIdx, useNordicLabels],
  );
  const homeMappingRef = useRef(homeMapping);
  homeMappingRef.current = homeMapping;

  const layout = useMemo(
    () => computeKeyboardLayout(minMidi, maxMidi, Math.max(1, canvasSize.width)),
    [minMidi, maxMidi, canvasSize.width],
  );
  const layoutRef = useRef(layout);
  layoutRef.current = layout;

  // Initialize home-row anchor on G and manual octave when song/target/transpose changes
  useEffect(() => {
    if (targetNotesOnly.length === 0) return;
    const minN = Math.min(...targetNotesOnly.map((n) => n.midiNote));
    const suggestedOct = clamp(Math.floor(minN / 12) - 1, 2, 5);
    setManualBaseOctave(suggestedOct);
    setHomeCenterWhiteIdx(computeInitialHomeRowCenter(targetNotesOnly));
  }, [score.songId, targetTrack, globalPitchSemitones]); // eslint-disable-line react-hooks/exhaustive-deps

  // Reset performance tracking whenever song/target/mode/transpose changes
  const resetPracticeState = useCallback(() => {
    const notes = fallingNotesRef.current;
    statusesRef.current = notes.map(() => 'pending');
    statsRef.current = { score: 0, combo: 0, maxCombo: 0 };
    sparksRef.current = [];
    waitGateRef.current = null;
    waitGateSatisfiedRef.current.clear();
    visualClockRef.current.holdReleasedAtMs = 0;
    visualClockRef.current.lastFrameMs = performance.now();
    controller.setWaitHold(false);
    summaryShownRef.current = false;
    setWaitRequiredMidis([]);
    setShowSummary(false);
    setScoreHud(computeScoreSummary(notes, statusesRef.current, 0, 0, 0));
    const targets = notes.filter((n) => n.isTarget);
    if (targets.length > 0 && autoFollowGRef.current) {
      setHomeCenterWhiteIdx(computeInitialHomeRowCenter(targets));
    }
  }, [controller]);

  useEffect(() => {
    resetPracticeState();
  }, [score.songId, targetTrack, globalPitchSemitones, playMode, fallingNotes, resetPracticeState]);

  // Reset targetTrack to 'lead' if previous numeric index exceeds new song's track count
  useEffect(() => {
    if (typeof targetTrack === 'number' && targetTrack >= score.tracks.length) {
      setTargetTrack('lead');
    }
  }, [score.tracks.length, targetTrack]);

  // Detect transport rewind / stop / end-of-song summary
  useEffect(() => {
    const prev = lastScoreSamplePosRef.current;
    lastScoreSamplePosRef.current = samplePosition;

    if (samplePosition < prev - score.sampleRate * 0.35 || (samplePosition === 0 && !isPlaying && prev > 0)) {
      resetPracticeState();
      return;
    }

    if (
      playMode !== 'free' &&
      !isPlaying &&
      samplePosition >= Math.max(0, score.durationSamples - Math.round(score.sampleRate * 0.25)) &&
      targetNotesOnly.length > 0 &&
      !summaryShownRef.current
    ) {
      const judged = statusesRef.current.some((st) => st !== 'pending');
      if (judged) {
        summaryShownRef.current = true;
        setScoreHud(
          computeScoreSummary(
            fallingNotesRef.current,
            statusesRef.current,
            statsRef.current.score,
            statsRef.current.combo,
            statsRef.current.maxCombo,
          ),
        );
        setShowSummary(true);
      }
    }
  }, [samplePosition, isPlaying, playMode, score.durationSamples, score.sampleRate, targetNotesOnly.length, resetPracticeState]);

  // Sync live keyboard config into AudioEngineController
  useEffect(() => {
    controller.setKeyboardConfig({ instrument, vocalVowel, sustain });
  }, [controller, instrument, vocalVowel, sustain]);

  // Sync playback mute mask so the user's target track is muted (unless Guide is on)
  useEffect(() => {
    if (playMode === 'free') {
      controller.setPlaybackMuteMask(null);
      return;
    }
    const mask = score.tracks.map((_, idx) => {
      const isTarget =
        targetTrack === 'all'
          ? true
          : targetTrack === 'lead'
            ? idx === leadTrackIndex
            : idx === targetTrack;
      return isTarget ? !guideSound : !backingEnabled;
    });
    controller.setPlaybackMuteMask(mask);
  }, [controller, playMode, score.tracks, targetTrack, leadTrackIndex, guideSound, backingEnabled]);

  // Cleanup mute mask, wait hold & live notes on unmount
  useEffect(() => {
    return () => {
      controller.setWaitHold(false);
      controller.setPlaybackMuteMask(null);
      controller.keyboardAllNotesOff();
    };
  }, [controller]);

  // Observe falling notes canvas container size
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setCanvasSize({ width: Math.round(rect.width), height: Math.round(rect.height) });
      }
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const syncPressedState = useCallback(() => {
    const next = new Set<number>();
    pressedCountsRef.current.forEach((cnt, midi) => {
      if (cnt > 0) next.add(midi);
    });
    setPressedMidis(next);
  }, []);

  const pushHitSpark = useCallback((midiNote: number, judgment: HitJudgment, text: string) => {
    const rect = layoutRef.current.keyByMidi.get(midiNote);
    const x = rect ? rect.x + rect.w * 0.5 : layoutRef.current.totalWidth * 0.5;
    const color =
      judgment === 'perfect' ? '#6eb598' : judgment === 'good' ? '#6ea8d9' : '#cf7a8b';
    sparksRef.current.push({
      x,
      createdMs: performance.now(),
      color,
      judgment,
      text,
    });
    if (sparksRef.current.length > 24) {
      sparksRef.current.splice(0, sparksRef.current.length - 24);
    }
  }, []);

  const getCurrentClockSec = useCallback((): number => {
    if (waitGateRef.current) {
      return waitGateRef.current.gateTimeSec;
    }
    return visualClockRef.current.timeSec;
  }, []);

  const handleNoteOn = useCallback(
    (midiNote: number, velocity = 0.85) => {
      const safeMidi = clamp(Math.round(midiNote), 21, 108);
      const prevCnt = pressedCountsRef.current.get(safeMidi) ?? 0;
      pressedCountsRef.current.set(safeMidi, prevCnt + 1);
      syncPressedState();

      // Play audio immediately through VocalWire AudioWorklet
      controller.keyboardNoteOn(safeMidi, velocity, instrumentRef.current);

      // Add rising ribbon in Free Play mode
      if (playModeRef.current === 'free') {
        freeRibbonsRef.current.push({
          midiNote: safeMidi,
          startMs: performance.now(),
          endMs: null,
          color: KEY_ACCENT_BY_INST[instrumentRef.current] ?? '#6ea8d9',
        });
        if (freeRibbonsRef.current.length > 80) {
          freeRibbonsRef.current.splice(0, freeRibbonsRef.current.length - 80);
        }
        return;
      }

      const notes = fallingNotesRef.current;
      const statuses = statusesRef.current;

      // Wait Mode gate handling
      const gate = waitGateRef.current;
      if (playModeRef.current === 'wait' && gate) {
        if (gate.requiredMidis.includes(safeMidi) && !waitGateSatisfiedRef.current.has(safeMidi)) {
          waitGateSatisfiedRef.current.add(safeMidi);
          // Mark all gate notes matching this midi as perfect
          for (const idx of gate.noteIndices) {
            if (notes[idx]?.midiNote === safeMidi && statuses[idx] === 'pending') {
              statuses[idx] = 'perfect';
              statsRef.current.combo += 1;
              if (statsRef.current.combo > statsRef.current.maxCombo) {
                statsRef.current.maxCombo = statsRef.current.combo;
              }
              statsRef.current.score += 100 + Math.min(50, statsRef.current.combo * 2);
            }
          }
          pushHitSpark(safeMidi, 'perfect', 'HIT');
          const remaining = gate.requiredMidis.filter((m) => !waitGateSatisfiedRef.current.has(m));
          setWaitRequiredMidis(remaining);
          setScoreHud(
            computeScoreSummary(
              notes,
              statuses,
              statsRef.current.score,
              statsRef.current.combo,
              statsRef.current.maxCombo,
            ),
          );

          if (remaining.length === 0) {
            const nowMs = performance.now();
            waitGateRef.current = null;
            waitGateSatisfiedRef.current.clear();
            visualClockRef.current.holdReleasedAtMs = nowMs;
            visualClockRef.current.lastFrameMs = nowMs;
            // Synchronous DSP un-hold — zero pause/play flicker or microtask stutter!
            controller.setWaitHold(false);
          }
        }
        return;
      }

      // Play Along (or Wait Mode when hitting on beat before gate triggers)
      if (controller.getLatestTelemetry().isPlaying || isPlayingRef.current) {
        const currentTimeSec = getCurrentClockSec();
        const evalRes = evaluateNoteHit(notes, statuses, safeMidi, currentTimeSec);
        if (evalRes) {
          statuses[evalRes.noteIndex] = evalRes.judgment;
          statsRef.current.combo += 1;
          if (statsRef.current.combo > statsRef.current.maxCombo) {
            statsRef.current.maxCombo = statsRef.current.combo;
          }
          const basePts = evalRes.judgment === 'perfect' ? 100 : 65;
          statsRef.current.score += basePts + Math.min(50, statsRef.current.combo * 2);
          pushHitSpark(safeMidi, evalRes.judgment, evalRes.judgment === 'perfect' ? 'PERFECT' : 'GOOD');
          setScoreHud(
            computeScoreSummary(
              notes,
              statuses,
              statsRef.current.score,
              statsRef.current.combo,
              statsRef.current.maxCombo,
            ),
          );
        }
      }
    },
    [controller, getCurrentClockSec, pushHitSpark, syncPressedState],
  );

  const handleNoteOff = useCallback(
    (midiNote: number) => {
      const safeMidi = clamp(Math.round(midiNote), 21, 108);
      const prevCnt = pressedCountsRef.current.get(safeMidi) ?? 0;
      const nextCnt = Math.max(0, prevCnt - 1);
      pressedCountsRef.current.set(safeMidi, nextCnt);
      if (nextCnt === 0) {
        pressedCountsRef.current.delete(safeMidi);
        controller.keyboardNoteOff(safeMidi);
        const nowMs = performance.now();
        for (let i = freeRibbonsRef.current.length - 1; i >= 0; i--) {
          const r = freeRibbonsRef.current[i];
          if (r.midiNote === safeMidi && r.endMs === null) {
            r.endMs = nowMs;
            break;
          }
        }
      }
      syncPressedState();
    },
    [controller, syncPressedState],
  );

  const handleSustainChange = useCallback((down: boolean) => {
    setSustain(down);
  }, []);

  const releaseAllInputs = useCallback(() => {
    activePointersRef.current.clear();
    activePcCodesRef.current.clear();
    pressedCountsRef.current.clear();
    const nowMs = performance.now();
    for (const r of freeRibbonsRef.current) {
      if (r.endMs === null) r.endMs = nowMs;
    }
    controller.keyboardAllNotesOff();
    setPressedMidis(new Set());
  }, [controller]);

  // Web MIDI hook for external USB/Bluetooth MIDI keyboards
  const midi = useWebMidi({
    onNoteOn: (midiNote, velocity) => handleNoteOn(midiNote, velocity),
    onNoteOff: (midiNote) => handleNoteOff(midiNote),
    onSustainChange: handleSustainChange,
  });

  // PC keyboard listener: home row (A-row) anchored on G + upper-row sharps.
  // Spacebar stays untouched for global Play/Pause.
  useEffect(() => {
    const isEditable = (target: EventTarget | null): boolean => {
      const el = target as HTMLElement | null;
      if (!el) return false;
      const tag = el.tagName;
      if (tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable) return true;
      if (tag === 'INPUT') {
        const inputType = (el as HTMLInputElement).type?.toLowerCase() ?? 'text';
        return !['range', 'button', 'checkbox', 'radio', 'submit', 'reset', 'file'].includes(inputType);
      }
      return false;
    };

    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.metaKey || ev.ctrlKey) return;
      if (isEditable(ev.target)) return;
      if (ev.code === 'Space' || ev.key === ' ') return;

      if (ev.code === 'ShiftLeft' || ev.code === 'ShiftRight') {
        if (!ev.repeat) setSustain(true);
        return;
      }

      if (ev.code === 'ArrowLeft' || ev.code === 'Minus') {
        if (!ev.repeat) {
          ev.preventDefault();
          const step = ev.altKey ? 7 : 1;
          setHomeCenterWhiteIdx((idx) => Math.max(0, idx - step));
        }
        return;
      }
      if (ev.code === 'ArrowRight' || ev.code === 'Equal') {
        if (!ev.repeat) {
          ev.preventDefault();
          const step = ev.altKey ? 7 : 1;
          setHomeCenterWhiteIdx((idx) => idx + step);
        }
        return;
      }

      if (ev.altKey) return;
      const mappedMidi = homeMappingRef.current.codeToMidi.get(ev.code);
      if (mappedMidi === undefined) return;
      ev.preventDefault();
      if (ev.repeat || activePcCodesRef.current.has(ev.code)) return;
      // Store exact MIDI pressed so keyup releases cleanly even if G auto-shifts mid-hold
      activePcCodesRef.current.set(ev.code, mappedMidi);
      handleNoteOn(mappedMidi, 0.85);
    };

    const onKeyUp = (ev: KeyboardEvent) => {
      if (ev.code === 'ShiftLeft' || ev.code === 'ShiftRight') {
        setSustain(false);
        return;
      }
      const heldMidi = activePcCodesRef.current.get(ev.code);
      if (heldMidi !== undefined) {
        activePcCodesRef.current.delete(ev.code);
        handleNoteOff(heldMidi);
      }
    };

    const onBlur = () => {
      releaseAllInputs();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [handleNoteOn, handleNoteOff, releaseAllInputs]);

  // Multi-touch & glissando pointer handling on the piano keyboard
  const resolvePointerMidi = (ev: React.PointerEvent<HTMLDivElement>): number | null => {
    const el = keyboardContainerRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const x = ev.clientX - rect.left;
    const y = ev.clientY - rect.top;
    return hitTestPianoKey(layoutRef.current, x, y, rect.height);
  };

  const onKeyboardPointerDown = (ev: React.PointerEvent<HTMLDivElement>) => {
    const el = keyboardContainerRef.current;
    if (!el) return;
    ev.preventDefault();
    try {
      el.setPointerCapture(ev.pointerId);
    } catch {
      // ignore synthetic pointer capture errors
    }
    const midiNote = resolvePointerMidi(ev);
    if (midiNote === null) return;
    activePointersRef.current.set(ev.pointerId, midiNote);
    handleNoteOn(midiNote, 0.88);
  };

  const onKeyboardPointerMove = (ev: React.PointerEvent<HTMLDivElement>) => {
    if (!activePointersRef.current.has(ev.pointerId)) return;
    const prevMidi = activePointersRef.current.get(ev.pointerId);
    const nextMidi = resolvePointerMidi(ev);
    if (nextMidi === prevMidi) return;
    if (prevMidi !== undefined) {
      handleNoteOff(prevMidi);
    }
    if (nextMidi !== null) {
      activePointersRef.current.set(ev.pointerId, nextMidi);
      handleNoteOn(nextMidi, 0.84);
    } else {
      activePointersRef.current.delete(ev.pointerId);
    }
  };

  const onKeyboardPointerUp = (ev: React.PointerEvent<HTMLDivElement>) => {
    const heldMidi = activePointersRef.current.get(ev.pointerId);
    if (heldMidi === undefined) return;
    activePointersRef.current.delete(ev.pointerId);
    handleNoteOff(heldMidi);
  };

  // 60fps Falling Notes Canvas loop
  useEffect(() => {
    let rafId = 0;

    const draw = (nowMs: number) => {
      const canvas = canvasRef.current;
      if (canvas) {
        const w = Math.max(1, canvasSize.width);
        const h = Math.max(1, canvasSize.height);
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const targetW = Math.round(w * dpr);
        const targetH = Math.round(h * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);

          const curLayout = layoutRef.current;
          const notes = fallingNotesRef.current;
          const statuses = statusesRef.current;
          const mode = playModeRef.current;
          const snap = controller.getLatestTelemetry();

          // Continuous phase-locked visual clock for zero jitter in Play Along & Wait Mode
          const vc = visualClockRef.current;
          const dt = Math.min(0.05, Math.max(0, (nowMs - vc.lastFrameMs) * 0.001));
          vc.lastFrameMs = nowMs;
          const telemSec = snap.samplePosition / Math.max(1, score.sampleRate);

          if (waitGateRef.current) {
            vc.timeSec = waitGateRef.current.gateTimeSec;
          } else if (snap.isPlaying) {
            vc.timeSec += dt;
            if (Math.abs(telemSec - vc.timeSec) > 0.25) {
              vc.timeSec = telemSec;
            } else if (nowMs - vc.holdReleasedAtMs > 90) {
              vc.timeSec += (telemSec - vc.timeSec) * 0.14;
            }
          } else {
            vc.timeSec = telemSec;
          }

          const currentTimeSec = vc.timeSec;
          const currentSample = currentTimeSec * score.sampleRate;

          // Update Wait Mode gate (synchronous DSP waitHold — no pause/play stutter!)
          if (mode === 'wait' && snap.isPlaying && !waitGateRef.current) {
            const gate = findWaitModeGate(notes, statuses, currentTimeSec);
            if (gate) {
              waitGateRef.current = gate;
              waitGateSatisfiedRef.current.clear();
              vc.timeSec = gate.gateTimeSec;
              controller.setWaitHold(true, Math.round(gate.gateTimeSec * score.sampleRate));
              setWaitRequiredMidis(gate.requiredMidis);
            }
          } else if (mode === 'play-along' && snap.isPlaying) {
            const missed = sweepMissedNotes(notes, statuses, currentTimeSec);
            if (missed.length > 0) {
              statsRef.current.combo = 0;
              for (const idx of missed) {
                pushHitSpark(notes[idx].midiNote, 'miss', 'MISS');
              }
              setScoreHud(
                computeScoreSummary(
                  notes,
                  statuses,
                  statsRef.current.score,
                  statsRef.current.combo,
                  statsRef.current.maxCombo,
                ),
              );
            }
          }

          // Smart home-row auto-shift around G so every upcoming/required note stays playable
          if (mode !== 'free' && autoFollowGRef.current) {
            const nextCenter = computeSmartHomeRowCenter(
              notes,
              currentTimeSec,
              homeCenterWhiteIdxRef.current,
              waitGateRef.current?.requiredMidis,
            );
            if (nextCenter !== homeCenterWhiteIdxRef.current) {
              homeCenterWhiteIdxRef.current = nextCenter;
              setHomeCenterWhiteIdx(nextCenter);
            }
          }

          // Background gradient
          const bg = ctx.createLinearGradient(0, 0, 0, h);
          bg.addColorStop(0, '#05080d');
          bg.addColorStop(1, '#09101a');
          ctx.fillStyle = bg;
          ctx.fillRect(0, 0, w, h);

          // Black-key subtle column shading
          ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
          for (const k of curLayout.blackKeys) {
            ctx.fillRect(k.x, 0, k.w, h);
          }

          // Subtle vertical lane separators & C-octave guides
          for (const k of curLayout.whiteKeys) {
            const isC = ((k.midi % 12) + 12) % 12 === 0;
            ctx.strokeStyle = isC ? 'rgba(110, 168, 217, 0.22)' : 'rgba(148, 179, 214, 0.05)';
            ctx.lineWidth = isC ? 1.2 : 1;
            ctx.beginPath();
            ctx.moveTo(k.x, 0);
            ctx.lineTo(k.x, h);
            ctx.stroke();
          }

          const lookaheadSec = clamp(240 / Math.max(50, score.bpm), 2.3, 4.0);
          const hitLineY = h - 4;
          const pxPerSec = hitLineY / lookaheadSec;

          if (mode !== 'free') {
            // Scrolling horizontal beat grid lines
            const secPerBeat = 60 / Math.max(40, score.bpm);
            const beatsPerBar = Math.max(1, Math.round(score.beatsPerMeasure ?? 4));
            const firstBeat = Math.floor(currentTimeSec / secPerBeat);
            const lastBeat = Math.ceil((currentTimeSec + lookaheadSec) / secPerBeat);
            for (let b = firstBeat; b <= lastBeat; b++) {
              if (b < 0) continue;
              const beatTime = b * secPerBeat;
              const y = hitLineY - (beatTime - currentTimeSec) * pxPerSec;
              if (y < 0 || y > hitLineY) continue;
              const isBar = b % beatsPerBar === 0;
              ctx.strokeStyle = isBar ? 'rgba(148, 179, 214, 0.16)' : 'rgba(148, 179, 214, 0.06)';
              ctx.lineWidth = isBar ? 1.2 : 1;
              ctx.beginPath();
              ctx.moveTo(0, y);
              ctx.lineTo(w, y);
              ctx.stroke();
            }

            // Pass 1: Non-target backing ghost notes (if backing enabled)
            if (backingEnabled) {
              for (let i = 0; i < notes.length; i++) {
                const n = notes[i];
                if (n.isTarget) continue;
                if (n.startSec > currentTimeSec + lookaheadSec + 0.1) break;
                if (n.endSec < currentTimeSec - 0.15) continue;
                const rect = curLayout.keyByMidi.get(n.midiNote);
                if (!rect) continue;

                const yBottom = hitLineY - (n.startSec - currentTimeSec) * pxPerSec;
                const yTop = hitLineY - (n.endSec - currentTimeSec) * pxPerSec;
                const barH = Math.max(6, yBottom - yTop);
                const padX = Math.max(1, rect.w * 0.08);

                ctx.save();
                ctx.globalAlpha = 0.2;
                ctx.fillStyle = n.color;
                drawRoundedRect(ctx, rect.x + padX, yTop, Math.max(3, rect.w - padX * 2), barH, 4);
                ctx.fill();
                ctx.restore();
              }
            }

            // Pass 2: Target falling notes
            const activeGateSet = new Set(waitGateRef.current?.noteIndices ?? []);
            const pulse = 0.5 + 0.5 * Math.sin(nowMs * 0.008);

            for (let i = 0; i < notes.length; i++) {
              const n = notes[i];
              if (!n.isTarget) continue;
              if (n.startSec > currentTimeSec + lookaheadSec + 0.1) break;
              if (n.endSec < currentTimeSec - 0.25) continue;
              const rect = curLayout.keyByMidi.get(n.midiNote);
              if (!rect) continue;

              const st = statuses[i] ?? 'pending';
              const isGateNote = activeGateSet.has(i);
              const isAtHitLine = n.startSec <= currentTimeSec + 0.08 && n.endSec >= currentTimeSec - 0.04;

              const yBottom = hitLineY - (n.startSec - currentTimeSec) * pxPerSec;
              const yTop = hitLineY - (n.endSec - currentTimeSec) * pxPerSec;
              const barH = Math.max(10, yBottom - yTop);
              const padX = Math.max(1, rect.w * 0.06);
              const bx = rect.x + padX;
              const bw = Math.max(4, rect.w - padX * 2);

              ctx.save();
              if (st === 'miss') {
                ctx.globalAlpha = 0.42;
                ctx.fillStyle = '#cf7a8b';
              } else if (st === 'perfect' || st === 'good') {
                ctx.globalAlpha = 0.92;
                ctx.fillStyle = st === 'perfect' ? '#6eb598' : n.color;
              } else {
                ctx.fillStyle = n.color;
              }

              if (isGateNote || (isAtHitLine && st === 'pending')) {
                ctx.shadowColor = isGateNote ? '#e4bf82' : n.color;
                ctx.shadowBlur = isGateNote ? 12 + pulse * 10 : 12;
              }

              drawRoundedRect(ctx, bx, yTop, bw, barH, Math.min(6, bw * 0.25));
              ctx.fill();

              // Crisp top edge & inner highlight
              ctx.shadowBlur = 0;
              ctx.strokeStyle = isGateNote
                ? 'rgba(255, 240, 200, 0.95)'
                : st === 'miss'
                  ? 'rgba(232, 154, 162, 0.5)'
                  : 'rgba(255, 255, 255, 0.42)';
              ctx.lineWidth = isGateNote ? 2 : 1;
              ctx.stroke();

              // Syllable or note label inside bar
              if (barH >= 18 && bw >= 16) {
                const text = n.syllable && bw >= 24 ? n.syllable : midiToNoteLabel(n.midiNote);
                ctx.fillStyle = 'rgba(5, 8, 13, 0.9)';
                ctx.font = `700 ${clamp(Math.floor(bw * 0.34), 9, 12)}px "JetBrains Mono", monospace`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'bottom';
                ctx.fillText(text, bx + bw * 0.5, yBottom - 3, bw - 3);
              }
              ctx.restore();
            }
          } else {
            // Free Play mode: rising translucent ribbons from live key presses
            const ribbonSpeed = 135; // px/sec upward
            const ribbons = freeRibbonsRef.current;
            for (let i = ribbons.length - 1; i >= 0; i--) {
              const r = ribbons[i];
              const ageEnd = r.endMs !== null ? (nowMs - r.endMs) * 0.001 : 0;
              if (ageEnd * ribbonSpeed > h + 40) {
                ribbons.splice(i, 1);
                continue;
              }
              const rect = curLayout.keyByMidi.get(r.midiNote);
              if (!rect) continue;
              const ageStart = (nowMs - r.startMs) * 0.001;
              const yBottom = hitLineY - ageEnd * ribbonSpeed;
              const yTop = hitLineY - ageStart * ribbonSpeed;
              const rh = Math.max(4, yBottom - yTop);
              const padX = Math.max(1, rect.w * 0.09);

              ctx.save();
              ctx.globalAlpha = r.endMs === null ? 0.8 : Math.max(0.15, 0.72 - ageEnd * 0.16);
              ctx.fillStyle = r.color;
              drawRoundedRect(ctx, rect.x + padX, yTop, Math.max(4, rect.w - padX * 2), rh, 5);
              ctx.fill();
              ctx.restore();
            }
          }

          // Hit line glow strip right above the keys
          const hitGrad = ctx.createLinearGradient(0, hitLineY - 4, 0, h);
          hitGrad.addColorStop(0, 'rgba(110, 168, 217, 0.08)');
          hitGrad.addColorStop(0.5, 'rgba(110, 168, 217, 0.82)');
          hitGrad.addColorStop(1, 'rgba(110, 168, 217, 0.2)');
          ctx.fillStyle = hitGrad;
          ctx.fillRect(0, hitLineY - 2, w, 6);

          // Hit sparks & floating judgment text
          const sparks = sparksRef.current;
          for (let i = sparks.length - 1; i >= 0; i--) {
            const sp = sparks[i];
            const age = (nowMs - sp.createdMs) * 0.001;
            if (age > 0.65) {
              sparks.splice(i, 1);
              continue;
            }
            const t = age / 0.65;
            const alpha = 1 - t;
            ctx.save();
            ctx.globalAlpha = alpha;
            if (sp.judgment !== 'miss') {
              const rad = 10 + t * 28;
              ctx.strokeStyle = sp.color;
              ctx.lineWidth = 2.2 * (1 - t);
              ctx.beginPath();
              ctx.arc(sp.x, hitLineY, rad, Math.PI, 0);
              ctx.stroke();
            }
            ctx.fillStyle = sp.color;
            ctx.font = '700 11px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'bottom';
            ctx.fillText(sp.text, sp.x, hitLineY - 12 - t * 34);
            ctx.restore();
          }

          // Top lyric bar overlay (in Play Along / Wait Mode)
          if (mode !== 'free') {
            const phraseInfo = getCurrentPhraseInfo(score, currentSample);
            if (phraseInfo) {
              const barH = w < 640 ? 34 : 38;
              ctx.fillStyle = 'rgba(5, 8, 13, 0.72)';
              ctx.fillRect(0, 0, w, barH);
              ctx.strokeStyle = 'rgba(148, 179, 214, 0.12)';
              ctx.lineWidth = 1;
              ctx.beginPath();
              ctx.moveTo(0, barH);
              ctx.lineTo(w, barH);
              ctx.stroke();

              const fontSize = w < 640 ? 12 : 14;
              ctx.font = `600 ${fontSize}px "Space Grotesk", system-ui, sans-serif`;
              ctx.textBaseline = 'middle';
              ctx.textAlign = 'left';

              const spaceW = ctx.measureText(' ').width;
              const wordWidths = phraseInfo.words.map((wd) => ctx.measureText(wd).width);
              const totalW =
                wordWidths.reduce((a, b) => a + b, 0) +
                Math.max(0, phraseInfo.words.length - 1) * spaceW;
              const reserveRight = w < 640 ? 10 : 190;
              let cursorX = Math.max(12, Math.min(w - reserveRight - totalW, (w - reserveRight) * 0.5 - totalW * 0.5));
              for (let i = 0; i < phraseInfo.words.length; i++) {
                const wd = phraseInfo.words[i];
                const isCur = i === phraseInfo.activeWordIdx;
                ctx.fillStyle = isCur
                  ? '#9ac7ee'
                  : i < phraseInfo.activeWordIdx
                    ? 'rgba(154, 199, 238, 0.45)'
                    : 'rgba(230, 237, 247, 0.8)';
                ctx.fillText(wd, cursorX, barH * 0.5);
                cursorX += wordWidths[i] + spaceW;
              }
            }
          }

          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [canvasSize.width, canvasSize.height, controller, score, backingEnabled, getCurrentClockSec, pushHitSpark]);

  const handlePlayAgain = useCallback(() => {
    setShowSummary(false);
    summaryShownRef.current = false;
    onSeek(0);
    resetPracticeState();
    void controller.play().catch(() => {});
  }, [controller, onSeek, resetPracticeState]);

  const handleCycleLabelMode = () => {
    const idx = LABEL_MODE_ORDER.indexOf(labelMode);
    setLabelMode(LABEL_MODE_ORDER[(idx + 1) % LABEL_MODE_ORDER.length]);
  };

  const handleAnchorStep = (delta: number) => {
    setHomeCenterWhiteIdx((idx) => Math.max(0, idx + delta));
    if (rangeMode !== 'auto') {
      const octs = Number(rangeMode);
      const maxBase = Math.floor(96 / 12) - 1 - octs;
      setManualBaseOctave((o) => clamp(o + Math.sign(delta), 1, maxBase));
    }
  };

  const activeInstOpt = getInstrumentOption(instrument);
  const activeNotesLabel = useMemo(() => {
    if (pressedMidis.size === 0) return '';
    return Array.from(pressedMidis)
      .sort((a, b) => a - b)
      .map((m) => midiToNoteLabel(m))
      .join(' · ');
  }, [pressedMidis]);

  const statusText =
    playMode === 'free'
      ? `Free Play · ${activeInstOpt.label}${instrument === 'vocal' ? ` (${vocalVowel.toUpperCase()})` : ''}`
      : waitRequiredMidis.length > 0
        ? `Wait Mode · Play ${waitRequiredMidis.map(midiToNoteLabel).join(' + ')}`
        : `${playMode === 'wait' ? 'Wait Mode' : 'Play Along'} · ${
            targetTrack === 'lead'
              ? score.tracks[leadTrackIndex]?.config.name ?? 'Lead'
              : targetTrack === 'all'
                ? 'All Voices'
                : score.tracks[targetTrack]?.config.name ?? 'Voice'
          }`;

  const waitSet = useMemo(() => new Set(waitRequiredMidis), [waitRequiredMidis]);
  const accentColor = KEY_ACCENT_BY_INST[instrument] ?? '#6ea8d9';
  const showNoteLabels = labelMode === 'notes' || labelMode === 'both';
  const showKeyLabels = labelMode === 'keys' || labelMode === 'both';

  return (
    <div className="studio-surface w-full rounded-xl overflow-hidden select-none flex flex-col">
      {/* Top stage header & 3-way view switcher (matches ChoirStage) */}
      <div className="px-3 sm:px-3.5 py-1.5 border-b border-white/8 bg-[#070b11]/95 flex items-center justify-between gap-2">
        <div
          id="piano-mode-badge"
          className={`min-w-0 flex-1 font-mono text-[10px] tracking-wider uppercase flex items-center gap-2 ${
            waitRequiredMidis.length > 0
              ? 'text-[#e4bf82]'
              : playMode === 'free'
                ? 'text-[#88cfb2]'
                : 'text-[#8ec0ea]'
          }`}
        >
          <span
            className="w-1.5 h-1.5 rounded-full shrink-0"
            style={{
              backgroundColor:
                waitRequiredMidis.length > 0
                  ? '#d4a359'
                  : playMode === 'free'
                    ? '#6eb598'
                    : '#6ea8d9',
            }}
          />
          <span className="truncate">{statusText}</span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="hidden md:inline font-mono text-[10px] text-[#7f8fa8]">
            {score.title}
          </span>
          <div className="inline-flex rounded-md border border-white/10 bg-[#05070a]/90 p-0.5">
            <button
              id="btn-view-3d"
              type="button"
              onClick={() => onChangeStageMode('3d')}
              className="px-2.5 py-1 sm:px-2 sm:py-0.5 rounded text-[10px] font-mono tracking-wider uppercase transition cursor-pointer text-[#7f8fa8] hover:text-[#eef5ff] border border-transparent"
            >
              <span className="sm:hidden">3D</span>
              <span className="hidden sm:inline">3D Choir</span>
            </button>
            <button
              id="btn-view-2d"
              type="button"
              onClick={() => onChangeStageMode('2d')}
              className="px-2.5 py-1 sm:px-2 sm:py-0.5 rounded text-[10px] font-mono tracking-wider uppercase transition cursor-pointer text-[#7f8fa8] hover:text-[#eef5ff] border border-transparent"
            >
              <span className="sm:hidden">2D</span>
              <span className="hidden sm:inline">2D Anatomy</span>
            </button>
            <button
              id="btn-view-piano"
              type="button"
              onClick={() => onChangeStageMode('piano')}
              className="px-2.5 py-1 sm:px-2 sm:py-0.5 rounded text-[10px] font-mono tracking-wider uppercase transition cursor-pointer bg-[#5b9bd5]/18 text-[#9ac7ee] border border-[#5b9bd5]/40"
            >
              <span className="sm:hidden">Piano</span>
              <span className="hidden sm:inline">Piano Play</span>
            </button>
          </div>
        </div>
      </div>

      {/* Compact Piano Control Strip */}
      <div className="px-3 py-2 border-b border-white/8 bg-[#090e16]/95 flex flex-wrap items-center gap-2 text-[11px] font-mono">
        {/* Play mode switcher */}
        <div className="inline-flex rounded-lg border border-white/10 bg-[#05070a]/90 p-0.5">
          {(
            [
              ['free', 'Free Play'],
              ['play-along', 'Play Along'],
              ['wait', 'Wait Mode'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              id={`btn-piano-mode-${id}`}
              type="button"
              onClick={() => setPlayMode(id)}
              className={`px-2 py-1 rounded text-[10px] tracking-wide transition cursor-pointer ${
                playMode === id
                  ? 'bg-[#5b9bd5]/22 text-[#9ac7ee] border border-[#5b9bd5]/45'
                  : 'text-[#8fa1bc] hover:text-[#eef5ff] border border-transparent'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Instrument selector */}
        <label className="inline-flex items-center gap-1.5 text-[#7f8fa8]">
          <span className="hidden sm:inline text-[10px]">INST</span>
          <select
            id="select-piano-instrument"
            aria-label="Keyboard Instrument"
            value={instrument}
            onChange={(e) => setInstrument(e.target.value as InstrumentType)}
            className="bg-[#05070a] text-[#e6edf7] border border-white/12 rounded-md px-2 py-1 text-[11px] focus:outline-none focus:border-[#5b9bd5]/60 cursor-pointer"
          >
            {INSTRUMENT_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        {/* Vocal vowel toggle when Vocal is selected */}
        {instrument === 'vocal' && (
          <div className="inline-flex rounded-md border border-[#cf7a8b]/35 bg-[#05070a] p-0.5">
            {VOWEL_OPTIONS.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setVocalVowel(v.id)}
                className={`px-2 py-0.5 rounded text-[10px] transition cursor-pointer ${
                  vocalVowel === v.id
                    ? 'bg-[#cf7a8b]/25 text-[#f2b8c4]'
                    : 'text-[#8fa1bc] hover:text-[#eef5ff]'
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>
        )}

        {/* Target track selector & Backing/Guide toggles */}
        {playMode !== 'free' && (
          <>
            <label className="inline-flex items-center gap-1.5 text-[#7f8fa8]">
              <span className="hidden sm:inline text-[10px]">PART</span>
              <select
                id="select-piano-track"
                aria-label="Target Voice Track"
                value={typeof targetTrack === 'number' ? String(targetTrack) : targetTrack}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === 'lead' || val === 'all') setTargetTrack(val);
                  else setTargetTrack(Number(val));
                }}
                className="bg-[#05070a] text-[#e6edf7] border border-white/12 rounded-md px-2 py-1 text-[11px] focus:outline-none focus:border-[#5b9bd5]/60 cursor-pointer"
              >
                <option value="lead">
                  Lead ({score.tracks[leadTrackIndex]?.config.name ?? 'Melody'})
                </option>
                {score.tracks.map((tr, idx) => (
                  <option key={tr.config.id} value={String(idx)}>
                    {tr.config.name} ({tr.config.role})
                  </option>
                ))}
                <option value="all">All Voices</option>
              </select>
            </label>

            <button
              id="btn-piano-backing"
              type="button"
              onClick={() => setBackingEnabled((b) => !b)}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[10px] transition cursor-pointer ${
                backingEnabled
                  ? 'bg-[#6eb598]/16 text-[#88cfb2] border-[#6eb598]/40'
                  : 'bg-[#05070a] text-[#7f8fa8] border-white/10 hover:text-[#eef5ff]'
              }`}
              title="Toggle backing choir accompaniment"
            >
              {backingEnabled ? <Volume2 className="w-3 h-3" /> : <VolumeX className="w-3 h-3" />}
              Backing
            </button>

            <button
              id="btn-piano-guide"
              type="button"
              onClick={() => setGuideSound((g) => !g)}
              className={`px-2 py-1 rounded-md border text-[10px] transition cursor-pointer ${
                guideSound
                  ? 'bg-[#d4a359]/18 text-[#e4bf82] border-[#d4a359]/45'
                  : 'bg-[#05070a] text-[#7f8fa8] border-white/10 hover:text-[#eef5ff]'
              }`}
              title="Play target part softly as an audio guide"
            >
              Guide
            </button>
          </>
        )}

        {/* Right cluster: Range, Octave, Sustain, Labels, Web MIDI */}
        <div className="flex flex-wrap items-center gap-1.5 sm:ml-auto">
          <select
            id="select-piano-range"
            aria-label="Keyboard Range"
            value={rangeMode}
            onChange={(e) => setRangeMode(e.target.value as RangeMode)}
            className="bg-[#05070a] text-[#cfd9ea] border border-white/12 rounded-md px-1.5 py-1 text-[10px] cursor-pointer"
          >
            <option value="auto">Auto Range</option>
            <option value="2">2 Oct</option>
            <option value="3">3 Oct</option>
            <option value="4">4 Oct</option>
          </select>

          <div className="inline-flex items-center rounded-md border border-white/12 bg-[#05070a]">
            <button
              type="button"
              aria-label="Shift G Anchor Down"
              onClick={() => handleAnchorStep(-1)}
              className="px-1.5 py-1 text-[#8fa1bc] hover:text-[#eef5ff] cursor-pointer"
              title="Shift G anchor down 1 white key (← or -)"
            >
              <ChevronLeft className="w-3 h-3" />
            </button>
            <span
              id="piano-g-anchor"
              className="px-1.5 text-[10px] text-[#9ac7ee] font-semibold tabular-nums"
              title={`Home row (A-row) centered on G = ${midiToNoteLabel(homeMapping.centerMidi)}`}
            >
              G={midiToNoteLabel(homeMapping.centerMidi)}
            </span>
            <button
              type="button"
              aria-label="Shift G Anchor Up"
              onClick={() => handleAnchorStep(1)}
              className="px-1.5 py-1 text-[#8fa1bc] hover:text-[#eef5ff] cursor-pointer"
              title="Shift G anchor up 1 white key (→ or =)"
            >
              <ChevronRight className="w-3 h-3" />
            </button>
          </div>

          <button
            id="btn-piano-follow-g"
            type="button"
            onClick={() => setAutoFollowG((f) => !f)}
            className={`px-2 py-1 rounded-md border text-[10px] transition cursor-pointer ${
              autoFollowG
                ? 'bg-[#6ea8d9]/22 text-[#9ac7ee] border-[#6ea8d9]/50'
                : 'bg-[#05070a] text-[#7f8fa8] border-white/10 hover:text-[#eef5ff]'
            }`}
            title="Automatically shift the A-row anchor (G) so you can always play the full song"
          >
            Follow G
          </button>

          <button
            id="btn-piano-sustain"
            type="button"
            onClick={() => setSustain((s) => !s)}
            className={`px-2 py-1 rounded-md border text-[10px] transition cursor-pointer ${
              sustain
                ? 'bg-[#6ea8d9]/22 text-[#9ac7ee] border-[#6ea8d9]/50'
                : 'bg-[#05070a] text-[#7f8fa8] border-white/10 hover:text-[#eef5ff]'
            }`}
            title="Sustain pedal (or hold Shift)"
          >
            Sus
          </button>

          <button
            id="btn-piano-labels"
            type="button"
            onClick={handleCycleLabelMode}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-white/10 bg-[#05070a] text-[#9fb1ca] hover:text-[#eef5ff] text-[10px] transition cursor-pointer"
            title="Cycle key label display"
          >
            <Tag className="w-3 h-3" />
            <span className="hidden sm:inline">{LABEL_MODE_TEXT[labelMode]}</span>
          </button>

          {midi.supported && (
            <button
              id="btn-piano-midi"
              type="button"
              onClick={() => (midi.connected ? midi.disconnect() : void midi.connect())}
              title={
                midi.error
                  ? midi.error
                  : midi.connected
                    ? midi.deviceNames.length > 0
                      ? `Connected: ${midi.deviceNames.join(', ')}`
                      : 'MIDI ready (plug in a keyboard)'
                    : 'Connect USB/Bluetooth MIDI keyboard'
              }
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[10px] transition cursor-pointer ${
                midi.connected
                  ? 'bg-[#6eb598]/18 text-[#88cfb2] border-[#6eb598]/45'
                  : 'bg-[#05070a] text-[#7f8fa8] border-white/10 hover:text-[#eef5ff]'
              }`}
            >
              <Cable className="w-3 h-3" />
              {midi.connecting
                ? 'MIDI…'
                : midi.connected
                  ? midi.deviceNames.length > 0
                    ? `MIDI (${midi.deviceNames.length})`
                    : 'MIDI Ready'
                  : 'MIDI'}
            </button>
          )}
        </div>
      </div>

      {/* Main Falling Notes + Virtual Keyboard body */}
      <div
        ref={stageBodyRef}
        className="relative w-full h-[410px] sm:h-[520px] lg:h-[580px] flex flex-col bg-[#05080d]"
      >
        {/* Falling notes canvas (~64% height) */}
        <div className="relative flex-1 min-h-0 w-full overflow-hidden">
          <canvas
            ref={canvasRef}
            id="piano-falling-canvas"
            className="block w-full h-full"
          />

          {/* Live HUD overlay (Score / Accuracy / Combo) */}
          {playMode !== 'free' && (
            <div className="pointer-events-none absolute top-2.5 right-3 z-10 flex items-center gap-2 font-mono">
              <div className="px-2.5 py-1 rounded-lg bg-[#05070a]/78 border border-white/10 backdrop-blur-sm text-right">
                <div className="text-[9px] text-[#7f8fa8] leading-none">SCORE</div>
                <div id="piano-score-val" className="text-sm font-bold text-[#eef5ff] tabular-nums">
                  {scoreHud.score.toLocaleString()}
                </div>
              </div>
              <div className="px-2.5 py-1 rounded-lg bg-[#05070a]/78 border border-white/10 backdrop-blur-sm text-right">
                <div className="text-[9px] text-[#7f8fa8] leading-none">ACC</div>
                <div id="piano-acc-val" className="text-sm font-bold text-[#88cfb2] tabular-nums">
                  {scoreHud.accuracyPct.toFixed(0)}%
                </div>
              </div>
              {scoreHud.combo > 1 && (
                <div className="px-2.5 py-1 rounded-lg bg-[#d4a359]/18 border border-[#d4a359]/45 backdrop-blur-sm text-right">
                  <div className="text-[9px] text-[#e4bf82] leading-none">COMBO</div>
                  <div className="text-sm font-bold text-[#f3d199] tabular-nums">
                    {scoreHud.combo}x
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Free Play active chord/note pill */}
          {playMode === 'free' && (
            <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-10">
              {activeNotesLabel ? (
                <div className="px-3 py-1 rounded-full bg-[#05070a]/82 border border-white/15 backdrop-blur-sm font-mono text-xs font-semibold text-[#eef5ff]">
                  {activeNotesLabel}
                </div>
              ) : (
                <div className="px-3 py-1 rounded-full bg-[#05070a]/62 border border-white/8 font-mono text-[10px] text-[#7f8fa8]">
                  Tap keys, play A–L row (centered on G) + W–P sharps, or connect MIDI
                </div>
              )}
            </div>
          )}

          {/* Wait Mode prompt pill */}
          {playMode === 'wait' && waitRequiredMidis.length > 0 && (
            <div className="pointer-events-none absolute bottom-5 left-1/2 -translate-x-1/2 z-10">
              <div className="px-3.5 py-1.5 rounded-full bg-[#1f1708]/90 border border-[#d4a359]/60 shadow-lg font-mono text-xs font-bold text-[#f3d199] tracking-wide animate-pulse">
                PLAY {waitRequiredMidis.map(midiToNoteLabel).join(' + ')}
              </div>
            </div>
          )}

          {/* End-of-Song Score Summary Overlay */}
          {showSummary && (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#05070a]/72 backdrop-blur-sm p-4">
              <div className="studio-surface rounded-2xl px-6 py-5 max-w-sm w-full border border-[#5b9bd5]/35 flex flex-col gap-4 text-center">
                <div>
                  <div className="font-mono text-[10px] tracking-widest uppercase text-[#8fa1bc]">
                    Song Complete
                  </div>
                  <div className="mt-1 text-base font-bold text-[#eef5ff] truncate">
                    {score.title}
                  </div>
                </div>

                <div className="flex items-center justify-center gap-5">
                  <div className="w-16 h-16 rounded-2xl bg-[#5b9bd5]/16 border border-[#5b9bd5]/45 flex items-center justify-center font-mono text-3xl font-black text-[#9ac7ee]">
                    {scoreHud.grade}
                  </div>
                  <div className="text-left font-mono">
                    <div className="text-2xl font-bold text-[#eef5ff] tabular-nums">
                      {scoreHud.score.toLocaleString()}
                    </div>
                    <div className="text-xs text-[#88cfb2] tabular-nums">
                      {scoreHud.accuracyPct.toFixed(1)}% Accuracy · {scoreHud.maxCombo}x Max Combo
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 font-mono text-xs">
                  <div className="studio-inset rounded-lg py-2">
                    <div className="text-[10px] text-[#7f8fa8]">PERFECT</div>
                    <div className="text-sm font-bold text-[#88cfb2]">{scoreHud.perfect}</div>
                  </div>
                  <div className="studio-inset rounded-lg py-2">
                    <div className="text-[10px] text-[#7f8fa8]">GOOD</div>
                    <div className="text-sm font-bold text-[#8ec0ea]">{scoreHud.good}</div>
                  </div>
                  <div className="studio-inset rounded-lg py-2">
                    <div className="text-[10px] text-[#7f8fa8]">MISS</div>
                    <div className="text-sm font-bold text-[#e6a0ae]">{scoreHud.miss}</div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    id="btn-piano-play-again"
                    type="button"
                    onClick={handlePlayAgain}
                    className="inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-[#3b76ad] hover:bg-[#4987c2] text-[#f4f8fc] border border-[#6ea8d9]/50 text-xs font-semibold cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Play Again
                  </button>
                  <button
                    id="btn-piano-summary-close"
                    type="button"
                    onClick={() => {
                      setShowSummary(false);
                      onStop();
                    }}
                    className="py-2 rounded-lg bg-[#111824] hover:bg-[#1a2436] text-[#cfd9ea] border border-white/10 text-xs font-semibold cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Interactive Multi-Touch Piano Keyboard (~36% height) */}
        <div
          ref={keyboardContainerRef}
          id="piano-keyboard"
          role="group"
          aria-label="Virtual Piano Keyboard"
          onPointerDown={onKeyboardPointerDown}
          onPointerMove={onKeyboardPointerMove}
          onPointerUp={onKeyboardPointerUp}
          onPointerCancel={onKeyboardPointerUp}
          className="relative w-full h-[142px] sm:h-[178px] lg:h-[200px] shrink-0 bg-[#05070a] border-t border-white/15 touch-none select-none overflow-hidden cursor-pointer"
        >
          {/* White keys */}
          {layout.whiteKeys.map((k) => {
            const isPressed = pressedMidis.has(k.midi);
            const isWait = waitSet.has(k.midi);
            const isC = ((k.midi % 12) + 12) % 12 === 0;
            const noteLbl = midiToNoteLabel(k.midi);
            const pcLbl = homeMapping.midiToLabel.get(k.midi) ?? null;
            const isMapped = pcLbl !== null;
            const isGAnchor = k.midi === homeMapping.centerMidi;
            const leftPct = (k.x / layout.totalWidth) * 100;
            const widthPct = (k.w / layout.totalWidth) * 100;

            return (
              <div
                key={k.midi}
                data-midi={k.midi}
                style={{
                  left: `${leftPct}%`,
                  width: `${widthPct}%`,
                  background: isPressed
                    ? `linear-gradient(180deg, ${accentColor} 0%, #c8e0f5 100%)`
                    : isWait
                      ? 'linear-gradient(180deg, #f3d199 0%, #d4a359 100%)'
                      : 'linear-gradient(180deg, #e7edf5 0%, #f7f9fc 14%, #dbe3ee 100%)',
                }}
                className={`absolute top-0 bottom-0 border-r border-[#0b1018]/75 rounded-b-[5px] flex flex-col items-center justify-end pb-1.5 sm:pb-2 pointer-events-none transition-[transform,filter] duration-75 ${
                  isPressed ? 'translate-y-[2px]' : ''
                }`}
              >
                {isMapped && (
                  <span
                    className={`absolute top-0 left-0 right-0 h-[3px] ${
                      isGAnchor ? 'bg-[#3b76ad]' : 'bg-[#6ea8d9]/65'
                    }`}
                  />
                )}
                {showKeyLabels && pcLbl && (
                  <span
                    className={`font-mono text-[8px] sm:text-[9px] px-1 rounded leading-tight mb-0.5 ${
                      isGAnchor
                        ? 'bg-[#5b9bd5] text-[#05070a] font-black shadow-sm'
                        : 'bg-[#0b1018]/14 text-[#1e293b] font-bold'
                    }`}
                  >
                    {pcLbl}
                  </span>
                )}
                {showNoteLabels && (isC || layout.whiteKeyWidth >= 24) && (
                  <span
                    className={`font-mono text-[8px] sm:text-[10px] leading-none ${
                      isC ? 'font-bold text-[#0f172a]' : 'text-[#475569]'
                    }`}
                  >
                    {noteLbl}
                  </span>
                )}
              </div>
            );
          })}

          {/* Black keys */}
          {layout.blackKeys.map((k) => {
            const isPressed = pressedMidis.has(k.midi);
            const isWait = waitSet.has(k.midi);
            const pcLbl = homeMapping.midiToLabel.get(k.midi) ?? null;
            const isMapped = pcLbl !== null;
            const leftPct = (k.x / layout.totalWidth) * 100;
            const widthPct = (k.w / layout.totalWidth) * 100;

            return (
              <div
                key={k.midi}
                data-midi={k.midi}
                style={{
                  left: `${leftPct}%`,
                  width: `${widthPct}%`,
                  height: `${BLACK_KEY_HEIGHT_RATIO * 100}%`,
                  background: isPressed
                    ? `linear-gradient(180deg, ${accentColor} 0%, #1c3550 100%)`
                    : isWait
                      ? 'linear-gradient(180deg, #e4bf82 0%, #9b6b28 100%)'
                      : 'linear-gradient(180deg, #222b38 0%, #0d121a 88%, #070a0f 100%)',
                }}
                className={`absolute top-0 z-10 rounded-b-[4px] border border-black/80 shadow-[0_3px_6px_rgba(0,0,0,0.65)] flex flex-col items-center justify-end pb-1.5 pointer-events-none transition-transform duration-75 ${
                  isPressed ? 'translate-y-[2px]' : ''
                }`}
              >
                {isMapped && (
                  <span className="absolute top-0 left-0 right-0 h-[2px] bg-[#6ea8d9]/70" />
                )}
                {showKeyLabels && pcLbl && (
                  <span className="font-mono text-[8px] font-bold text-[#cbd5e1] leading-none">
                    {pcLbl}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
