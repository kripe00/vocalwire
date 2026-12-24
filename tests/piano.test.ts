import { describe, expect, it } from 'vitest';
import { ChoirEngine } from '../src/dsp/ChoirEngine';
import { INSTRUMENT_OPTIONS } from '../src/dsp/instrumentCatalog';
import { LiveKeyboardSynth } from '../src/dsp/LiveKeyboardSynth';
import { DEFAULT_SAMPLE_RATE, InstrumentType, KeyboardVocalVowel } from '../src/dsp/types';
import {
  computeScoreSummary,
  evaluateNoteHit,
  extractFallingNotes,
  findWaitModeGate,
  NoteStatus,
  sweepMissedNotes,
} from '../src/piano/fallingNotesEngine';
import {
  computeAutoMidiRange,
  computeKeyboardLayout,
  hitTestPianoKey,
  resolvePcKeyMidi,
} from '../src/piano/pianoTheory';
import { compileChoirScore } from '../src/sequencer/ChoirScheduler';
import { DEMO_SONGS } from '../src/sequencer/demoSongs';

const ALL_INSTRUMENTS: InstrumentType[] = INSTRUMENT_OPTIONS.map((o) => o.id);

describe('LiveKeyboardSynth polyphonic DSP engine', () => {
  it('renders finite, bounded, non-silent, deterministic stereo audio for all 9 instruments and vocal vowels', () => {
    const sr = DEFAULT_SAMPLE_RATE;
    const block = 512;

    for (const inst of ALL_INSTRUMENTS) {
      const vowels: KeyboardVocalVowel[] = inst === 'vocal' ? ['ooh', 'aah', 'hmm'] : ['ooh'];
      for (const vowel of vowels) {
        const k1 = new LiveKeyboardSynth(sr);
        const k2 = new LiveKeyboardSynth(sr);
        k1.setConfig({ instrument: inst, vocalVowel: vowel });
        k2.setConfig({ instrument: inst, vocalVowel: vowel });

        k1.noteOn(60, 0.85);
        k2.noteOn(60, 0.85);

        const outL1 = new Float32Array(block);
        const outR1 = new Float32Array(block);
        const outL2 = new Float32Array(block);
        const outR2 = new Float32Array(block);

        let rmsSq = 0;
        let maxAbs = 0;
        let nonFinite = 0;
        let mismatch = 0;

        for (let b = 0; b < 14; b++) {
          if (b === 10) {
            k1.noteOff(60);
            k2.noteOff(60);
          }
          outL1.fill(0);
          outR1.fill(0);
          outL2.fill(0);
          outR2.fill(0);
          k1.processBlock(outL1, outR1, block);
          k2.processBlock(outL2, outR2, block);

          for (let i = 0; i < block; i++) {
            const l = outL1[i];
            const r = outR1[i];
            if (!Number.isFinite(l) || !Number.isFinite(r)) nonFinite++;
            if (l !== outL2[i] || r !== outR2[i]) mismatch++;
            maxAbs = Math.max(maxAbs, Math.abs(l), Math.abs(r));
            rmsSq += l * l + r * r;
          }
        }

        const rms = Math.sqrt(rmsSq / (14 * block * 2));
        expect(nonFinite, `${inst}/${vowel} non-finite`).toBe(0);
        expect(mismatch, `${inst}/${vowel} deterministic mismatch`).toBe(0);
        expect(maxAbs, `${inst}/${vowel} maxAbs bound`).toBeLessThanOrEqual(0.96);
        expect(rms, `${inst}/${vowel} audible RMS`).toBeGreaterThan(0.005);
      }
    }
  });

  it('handles polyphony and voice stealing cleanly under 14 simultaneous notes', () => {
    const synth = new LiveKeyboardSynth(DEFAULT_SAMPLE_RATE);
    synth.setConfig({ instrument: 'piano' });

    for (let i = 0; i < 14; i++) {
      synth.noteOn(48 + i, 0.85);
    }
    expect(synth.getActiveCount()).toBe(12);

    const outL = new Float32Array(1024);
    const outR = new Float32Array(1024);
    synth.processBlock(outL, outR, 1024);

    let maxAbs = 0;
    let nonFinite = 0;
    for (let i = 0; i < 1024; i++) {
      if (!Number.isFinite(outL[i]) || !Number.isFinite(outR[i])) nonFinite++;
      maxAbs = Math.max(maxAbs, Math.abs(outL[i]), Math.abs(outR[i]));
    }
    expect(nonFinite).toBe(0);
    expect(maxAbs).toBeGreaterThan(0.05);
    expect(maxAbs).toBeLessThanOrEqual(1.5);
  });

  it('holds notes while sustain pedal is down and releases them when lifted', () => {
    const synth = new LiveKeyboardSynth(DEFAULT_SAMPLE_RATE);
    synth.setConfig({ instrument: 'organ', sustain: true });
    synth.noteOn(64, 0.85);
    synth.noteOff(64);

    const block = 512;
    const outL = new Float32Array(block);
    const outR = new Float32Array(block);
    for (let b = 0; b < 8; b++) {
      outL.fill(0);
      outR.fill(0);
      synth.processBlock(outL, outR, block);
    }
    const heldRms = Math.sqrt(outL.reduce((acc, v) => acc + v * v, 0) / block);
    expect(heldRms).toBeGreaterThan(0.01);

    synth.setSustain(false);
    for (let b = 0; b < 40; b++) {
      outL.fill(0);
      outR.fill(0);
      synth.processBlock(outL, outR, block);
    }
    const releasedRms = Math.sqrt(outL.reduce((acc, v) => acc + v * v, 0) / block);
    expect(releasedRms).toBeLessThan(heldRms * 0.25);
  });
});

describe('ChoirEngine live keyboard & playback mute mask integration', () => {
  it('produces audible live keyboard sound even when paused/stopped', () => {
    const engine = new ChoirEngine(DEFAULT_SAMPLE_RATE);
    engine.setKeyboardConfig({ instrument: 'piano' });
    engine.keyboardNoteOn(60, 0.9);
    engine.keyboardNoteOn(64, 0.9);
    engine.keyboardNoteOn(67, 0.9);

    const outL = new Float32Array(1024);
    const outR = new Float32Array(1024);
    let rmsSq = 0;
    for (let b = 0; b < 6; b++) {
      engine.processBlock(outL, outR, 1024);
      for (let i = 0; i < 1024; i++) {
        rmsSq += outL[i] * outL[i] + outR[i] * outR[i];
      }
    }
    expect(Math.sqrt(rmsSq / (6 * 1024 * 2))).toBeGreaterThan(0.01);
  });

  it('mutes masked tracks during playback without mutating voice.config.muted', () => {
    const song = DEMO_SONGS[0];
    const score = compileChoirScore(song, song.bpm, song.lyrics, DEFAULT_SAMPLE_RATE, 'en');
    const engine = new ChoirEngine(DEFAULT_SAMPLE_RATE);
    engine.loadScore(score, false);
    const count = engine.getVoiceCount();

    const mask = Array.from({ length: count }, () => true);
    engine.setPlaybackMuteMask(mask);
    engine.play();

    const outL = new Float32Array(1024);
    const outR = new Float32Array(1024);
    let maskedRmsSq = 0;
    for (let b = 0; b < 8; b++) {
      engine.processBlock(outL, outR, 1024);
      for (let i = 0; i < 1024; i++) {
        maskedRmsSq += outL[i] * outL[i] + outR[i] * outR[i];
      }
    }
    expect(Math.sqrt(maskedRmsSq / (8 * 1024 * 2))).toBeLessThan(1e-5);
    for (let v = 0; v < count; v++) {
      expect(engine.voices[v].config.muted).toBe(false);
    }

    engine.setPlaybackMuteMask(null);
    let openRmsSq = 0;
    for (let b = 0; b < 12; b++) {
      engine.processBlock(outL, outR, 1024);
      for (let i = 0; i < 1024; i++) {
        openRmsSq += outL[i] * outL[i] + outR[i] * outR[i];
      }
    }
    expect(Math.sqrt(openRmsSq / (12 * 1024 * 2))).toBeGreaterThan(0.01);
  });
});

describe('pianoTheory layout & hit-testing', () => {
  it('computes non-overlapping white keys and bounded black keys', () => {
    const layout = computeKeyboardLayout(48, 72, 750);
    expect(layout.whiteKeys.length).toBe(15); // C3..C5 inclusive
    expect(layout.blackKeys.length).toBe(10);

    for (let i = 1; i < layout.whiteKeys.length; i++) {
      const prev = layout.whiteKeys[i - 1];
      const cur = layout.whiteKeys[i];
      expect(cur.x).toBeCloseTo(prev.x + prev.w, 4);
    }
    for (const bk of layout.blackKeys) {
      expect(bk.x).toBeGreaterThanOrEqual(0);
      expect(bk.x + bk.w).toBeLessThanOrEqual(750 + 0.01);
    }

    // Black key hit-test on C#3 seam (between white key 0 and 1)
    const cSharp = layout.keyByMidi.get(49)!;
    expect(hitTestPianoKey(layout, cSharp.x + cSharp.w * 0.5, 20, 180)).toBe(49);
    // Lower half hits white key C3/D3 instead
    expect(hitTestPianoKey(layout, cSharp.x + 1, 150, 180)).toBe(48);
  });

  it('auto-ranges notes onto octave boundaries and maps PC keys', () => {
    const range = computeAutoMidiRange([{ midiNote: 55 }, { midiNote: 76 }], 2);
    expect(range.minMidi % 12).toBe(0);
    expect(range.maxMidi % 12).toBe(0);
    expect(range.minMidi).toBeLessThanOrEqual(55);
    expect(range.maxMidi).toBeGreaterThanOrEqual(76);
    expect(resolvePcKeyMidi('KeyZ', 60)).toBe(60);
    expect(resolvePcKeyMidi('KeyQ', 60)).toBe(72);
    expect(resolvePcKeyMidi('Space', 60)).toBeNull();
  });
});

describe('fallingNotesEngine extraction & scoring', () => {
  it('extracts playable target notes across all demo songs including Norwegian lyrics', () => {
    for (const song of DEMO_SONGS) {
      const lang = song.defaultLanguage ?? (song.norwegianLyrics ? 'no' : 'en');
      const lyrics = lang === 'no' && song.norwegianLyrics ? song.norwegianLyrics : song.lyrics;
      const score = compileChoirScore(song, song.bpm, lyrics, DEFAULT_SAMPLE_RATE, lang);
      const notes = extractFallingNotes(score, 'lead', 0);
      const targets = notes.filter((n) => n.isTarget);
      expect(targets.length, `song ${song.id} target notes`).toBeGreaterThan(5);
    }

    // Verify transpose applies directly to falling note midiNote
    const sample = DEMO_SONGS[0];
    const score = compileChoirScore(sample, sample.bpm, sample.lyrics, DEFAULT_SAMPLE_RATE, 'en');
    const base = extractFallingNotes(score, 'lead', 0).find((n) => n.isTarget)!;
    const shifted = extractFallingNotes(score, 'lead', 3).find((n) => n.isTarget)!;
    expect(shifted.midiNote).toBe(base.midiNote + 3);
  });

  it('evaluates perfect/good hits, sweeps misses, and clusters wait-mode chords', () => {
    const mockNotes = [
      { id: '0', trackIndex: 0, trackName: 'L', color: '#fff', midiNote: 60, startSec: 1.0, endSec: 1.5, velocity: 0.8, syllable: 'a', word: 'a', isTarget: true },
      { id: '1', trackIndex: 1, trackName: 'B', color: '#fff', midiNote: 64, startSec: 1.02, endSec: 1.5, velocity: 0.8, syllable: 'a', word: 'a', isTarget: true },
      { id: '2', trackIndex: 0, trackName: 'L', color: '#fff', midiNote: 67, startSec: 2.0, endSec: 2.5, velocity: 0.8, syllable: 'b', word: 'b', isTarget: true },
    ];
    const statuses: NoteStatus[] = ['pending', 'pending', 'pending'];

    const gate = findWaitModeGate(mockNotes, statuses, 1.0);
    expect(gate).not.toBeNull();
    expect(gate!.requiredMidis).toEqual([60, 64]);

    const perfect = evaluateNoteHit(mockNotes, statuses, 60, 1.03);
    expect(perfect?.judgment).toBe('perfect');
    statuses[perfect!.noteIndex] = 'perfect';

    const good = evaluateNoteHit(mockNotes, statuses, 64, 1.15);
    expect(good?.judgment).toBe('good');
    statuses[good!.noteIndex] = 'good';

    const missed = sweepMissedNotes(mockNotes, statuses, 2.5);
    expect(missed).toEqual([2]);

    const summary = computeScoreSummary(mockNotes, statuses, 165, 0, 2);
    expect(summary.perfect).toBe(1);
    expect(summary.good).toBe(1);
    expect(summary.miss).toBe(1);
    expect(summary.totalTargetNotes).toBe(3);
  });
});
