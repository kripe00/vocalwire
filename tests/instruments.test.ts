import { describe, expect, it } from 'vitest';
import { ChoirEngine } from '../src/dsp/ChoirEngine';
import { INSTRUMENT_OPTIONS } from '../src/dsp/instrumentCatalog';
import { InstrumentSynth } from '../src/dsp/InstrumentSynth';
import { DEFAULT_SAMPLE_RATE, InstrumentType } from '../src/dsp/types';
import { compileChoirScore } from '../src/sequencer/ChoirScheduler';
import { applyEnsemblePreset, toggleEnsembleVocals } from '../src/sequencer/choirPresets';
import { DEMO_SONGS } from '../src/sequencer/demoSongs';
import { mapGmProgramToInstrument } from '../src/sequencer/midiImporter';

const NON_VOCAL_INSTRUMENTS: InstrumentType[] = INSTRUMENT_OPTIONS.filter(
  (o) => o.id !== 'vocal',
).map((o) => o.id);

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

describe('InstrumentSynth procedural DSP engine', () => {
  it('renders finite, bounded, non-silent, deterministic audio for all 9 instruments across registers', () => {
    const sr = DEFAULT_SAMPLE_RATE;
    const dt = 1 / sr;
    const midis = [40, 60, 79]; // Low E2, Middle C4, High G5

    for (const inst of NON_VOCAL_INSTRUMENTS) {
      for (const midi of midis) {
        const hz = midiToHz(midi);
        const s1 = new InstrumentSynth(sr, 4242);
        const s2 = new InstrumentSynth(sr, 4242);
        s1.noteOn(midi, hz, 0.85, inst);
        s2.noteOn(midi, hz, 0.85, inst);

        let rmsSq = 0;
        let maxAbs = 0;
        let nonFinite = 0;
        let mismatch = 0;
        const nSamples = 8000;

        for (let n = 0; n < nSamples; n++) {
          const gate = n < 6000;
          const a = s1.step(inst, hz, gate, 0.85, 0.65, 0.78, 1.0, 1.0, dt);
          const b = s2.step(inst, hz, gate, 0.85, 0.65, 0.78, 1.0, 1.0, dt);
          if (!Number.isFinite(a)) nonFinite++;
          if (a !== b) mismatch++;
          const abs = Math.abs(a);
          if (abs > maxAbs) maxAbs = abs;
          rmsSq += a * a;
        }

        const rms = Math.sqrt(rmsSq / nSamples);
        expect(nonFinite, `${inst} midi ${midi} non-finite`).toBe(0);
        expect(mismatch, `${inst} midi ${midi} deterministic mismatch`).toBe(0);
        expect(maxAbs, `${inst} midi ${midi} maxAbs bound`).toBeLessThanOrEqual(0.96);
        expect(rms, `${inst} midi ${midi} audible RMS`).toBeGreaterThan(0.008);

        // Confirm waveform & spectrum telemetry buffers populated
        const waveEnergy = s1.lastWave.reduce((acc, v) => acc + Math.abs(v), 0);
        const specEnergy = s1.lastSpectrum.reduce((acc, v) => acc + Math.abs(v), 0);
        expect(waveEnergy, `${inst} wave telemetry`).toBeGreaterThan(0.01);
        expect(specEnergy, `${inst} spec telemetry`).toBeGreaterThan(0.01);
      }
    }
  });
});

describe('ChoirEngine multi-instrument rendering', () => {
  it('renders pure instrumental score cleanly with populated telemetry and finite stereo output', () => {
    const song = DEMO_SONGS[0];
    const score = compileChoirScore(song, song.bpm, song.lyrics, DEFAULT_SAMPLE_RATE, 'en');
    const engine = new ChoirEngine(DEFAULT_SAMPLE_RATE);
    engine.loadScore(score, false);

    // Switch every track to an instrument (no vocals)
    const insts: InstrumentType[] = ['strings', 'piano', 'accordion', 'flute', 'bells', 'organ'];
    for (let v = 0; v < engine.getVoiceCount(); v++) {
      engine.setVoiceControl({ voiceIndex: v, instrument: insts[v % insts.length] });
    }
    engine.play();

    const block = 800;
    const outL = new Float32Array(block);
    const outR = new Float32Array(block);
    let rmsSq = 0;
    let nonFinite = 0;
    for (let b = 0; b < 60; b++) {
      engine.processBlock(outL, outR, block);
      for (let i = 0; i < block; i++) {
        if (!Number.isFinite(outL[i]) || !Number.isFinite(outR[i])) nonFinite++;
        rmsSq += outL[i] * outL[i] + outR[i] * outR[i];
      }
    }

    const rms = Math.sqrt(rmsSq / (60 * block * 2));
    expect(nonFinite).toBe(0);
    expect(rms).toBeGreaterThan(0.01);

    const snaps = engine.captureTelemetry();
    for (let v = 0; v < engine.getVoiceCount(); v++) {
      expect(snaps[v].instrument).toBe(insts[v % insts.length]);
      expect(snaps[v].jawOpening).toBe(0);
    }
  });

  it('renders mixed vocal + instrument score cleanly without NaN and keeps vocals singing', () => {
    const song = DEMO_SONGS[0];
    const score = compileChoirScore(song, song.bpm, song.lyrics, DEFAULT_SAMPLE_RATE, 'en');
    const engine = new ChoirEngine(DEFAULT_SAMPLE_RATE);
    engine.loadScore(score, false);

    const count = engine.getVoiceCount();
    for (let v = 0; v < count; v++) {
      engine.setVoiceControl({
        voiceIndex: v,
        instrument: v === count - 1 ? 'vocal' : v === 0 ? 'strings' : 'piano',
      });
    }
    engine.play();

    const block = 800;
    const outL = new Float32Array(block);
    const outR = new Float32Array(block);
    let nonFinite = 0;
    let maxAbs = 0;
    for (let b = 0; b < 45; b++) {
      engine.processBlock(outL, outR, block);
      for (let i = 0; i < block; i++) {
        if (!Number.isFinite(outL[i]) || !Number.isFinite(outR[i])) nonFinite++;
        maxAbs = Math.max(maxAbs, Math.abs(outL[i]), Math.abs(outR[i]));
      }
    }

    expect(nonFinite).toBe(0);
    expect(maxAbs).toBeGreaterThan(0.02);
    expect(maxAbs).toBeLessThanOrEqual(1.0);

    const snaps = engine.captureTelemetry();
    expect(snaps[count - 1].instrument).toBe('vocal');
    expect(snaps[0].instrument).toBe('strings');
  });

  it('exposes noteEvents on compiled tracks for accurate instrument note-on triggering', () => {
    const song = DEMO_SONGS[0];
    const score = compileChoirScore(song, song.bpm, song.lyrics, DEFAULT_SAMPLE_RATE, 'en');
    for (const tr of score.tracks) {
      expect(tr.noteEvents).toBeDefined();
      expect((tr.noteEvents ?? []).length).toBeGreaterThan(0);
    }
  });
});

describe('Ensemble presets & GM MIDI auto-mapping', () => {
  it('maps GM program numbers to all 9 instrument families and vocal tracks', () => {
    expect(mapGmProgramToInstrument(0, 'Grand Piano')).toBe('piano');
    expect(mapGmProgramToInstrument(11, 'Vibraphone')).toBe('bells');
    expect(mapGmProgramToInstrument(19, 'Church Organ')).toBe('organ');
    expect(mapGmProgramToInstrument(21, 'Accordion')).toBe('accordion');
    expect(mapGmProgramToInstrument(25, 'Acoustic Guitar')).toBe('plucked');
    expect(mapGmProgramToInstrument(46, 'Orchestral Harp')).toBe('plucked');
    expect(mapGmProgramToInstrument(40, 'Violin')).toBe('strings');
    expect(mapGmProgramToInstrument(56, 'Trumpet')).toBe('brass');
    expect(mapGmProgramToInstrument(73, 'Flute')).toBe('flute');
    expect(mapGmProgramToInstrument(88, 'New Age Pad')).toBe('synth');
    expect(mapGmProgramToInstrument(52, 'Choir Aahs')).toBe('vocal');
    expect(mapGmProgramToInstrument(0, 'Lead Vocal')).toBe('vocal');
  });

  it('switches cleanly between choir, mixed, and instrumental ensemble presets', () => {
    const base = DEMO_SONGS[0].tracks.map((t) => ({ ...t.config }));

    const choir = applyEnsemblePreset(base, 'choir');
    expect(choir.every((c) => c.instrument === 'vocal')).toBe(true);

    const mixed = applyEnsemblePreset(base, 'lead-piano');
    expect(mixed[mixed.length - 1].instrument).toBe('vocal');
    expect(mixed[0].instrument).not.toBe('vocal');

    const instOnly = applyEnsemblePreset(base, 'folk-inst');
    expect(instOnly.every((c) => c.instrument !== 'vocal')).toBe(true);
    expect(instOnly.some((c) => c.instrument === 'accordion')).toBe(true);

    const noVocals = toggleEnsembleVocals(choir, false);
    expect(noVocals.every((c) => c.instrument !== 'vocal')).toBe(true);

    const withVocals = toggleEnsembleVocals(noVocals, true);
    expect(withVocals.some((c) => c.instrument === 'vocal')).toBe(true);
  });
});
