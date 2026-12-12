import { describe, expect, it } from 'vitest';
import { Midi } from '@tonejs/midi';
import { VALID_PHONEMES, isVowelPhoneme } from '../src/sequencer/PhonemeTable';
import { getCmuDictionary, getDictionarySize } from '../src/sequencer/cmuDict';
import { parseLyricsToSyllables, ruleBasedG2P, syllabifyWord, wordToPhonemes } from '../src/sequencer/g2p';
import { compileChoirScore } from '../src/sequencer/ChoirScheduler';
import { DEMO_SONGS } from '../src/sequencer/demoSongs';
import { importMidiToChoirSong } from '../src/sequencer/midiImporter';

describe('Embedded ARPABET Dictionary & G2P', () => {
  it('contains at least 2,000 English words with 100% valid ARPABET codes', () => {
    const dict = getCmuDictionary();
    expect(getDictionarySize()).toBeGreaterThanOrEqual(2000);

    for (const [, phonemes] of dict.entries()) {
      expect(phonemes.length).toBeGreaterThan(0);
      for (const ph of phonemes) {
        expect(VALID_PHONEMES.has(ph)).toBe(true);
      }
    }
  });

  it('converts unseen English words cleanly using rule-based G2P fallback', () => {
    const words = ['cyberchoral', 'starweaver', 'glimmerwave', 'synthophone'];
    for (const w of words) {
      const ph = ruleBasedG2P(w);
      expect(ph.length).toBeGreaterThanOrEqual(3);
      expect(ph.some((p) => isVowelPhoneme(p))).toBe(true);
      for (const p of ph) {
        expect(VALID_PHONEMES.has(p)).toBe(true);
      }
    }
  });

  it('handles stems, contractions, and automatic/manual syllabification', () => {
    const res1 = wordToPhonemes('voices');
    expect(res1.phonemes.length).toBeGreaterThanOrEqual(3);

    const syllsAuto = syllabifyWord('eternity');
    expect(syllsAuto.length).toBe(4);
    for (const s of syllsAuto) {
      expect(isVowelPhoneme(s.nucleus)).toBe(true);
    }

    const syllsManual = syllabifyWord('hal-le-lu-jah');
    expect(syllsManual.length).toBe(4);
    expect(syllsManual.map((s) => s.text)).toEqual(['hal', 'le', 'lu', 'jah']);
  });
});

describe('ChoirScheduler & Demo Songs', () => {
  it('compiles both built-in demo songs cleanly with 32 aligned lyric syllables', () => {
    for (const song of DEMO_SONGS) {
      const parsed = parseLyricsToSyllables(song.lyrics);
      expect(parsed.syllables.length).toBe(32);

      const score = compileChoirScore(song);
      expect(score.tracks.length).toBe(song.tracks.length);
      expect(score.lyricEvents.length).toBeGreaterThan(10);

      for (const track of score.tracks) {
        expect(track.spans.length).toBeGreaterThan(30);
        for (let i = 1; i < track.spans.length; i++) {
          expect(track.spans[i].startSample).toBeGreaterThanOrEqual(track.spans[i - 1].endSample);
          expect(track.spans[i].endSample).toBeGreaterThan(track.spans[i].startSample);
        }
      }
    }
  });
});

describe('MIDI Importer', () => {
  it('splits a polyphonic MIDI file into SATB choir voice tracks', () => {
    const midi = new Midi();
    const track = midi.addTrack();
    // 2 four-part chords across 2 beats
    [43, 55, 62, 67].forEach((note) => {
      track.addNote({ midi: note, time: 0, duration: 0.5 });
    });
    [48, 55, 64, 72].forEach((note) => {
      track.addNote({ midi: note, time: 0.5, duration: 0.5 });
    });

    const bytes = midi.toArray();
    const buf = new Uint8Array(bytes).buffer;
    const imported = importMidiToChoirSong(buf, 'test_choral.mid', 'Sing to the light');

    expect(imported.tracks.length).toBe(4);
    expect(imported.tracks[0].config.name).toBe('Bass');
    expect(imported.tracks[3].config.name).toBe('Lead');
    expect(imported.tracks[0].notes.length).toBe(2);
    expect(imported.tracks[3].notes.length).toBe(2);
    expect(imported.tracks[0].notes[0].midiNote).toBe(43);
    expect(imported.tracks[3].notes[0].midiNote).toBe(67);
  });
});
