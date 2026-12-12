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

  it('preserves whole-word dictionary pronunciation across hyphenated singing syllables', () => {
    const softly = syllabifyWord('Soft-ly');
    expect(softly.map((s) => s.nucleus)).toEqual(['AO', 'IY']);
    expect(softly[1].onset).toEqual(['L']);

    const fading = syllabifyWord('Fad-ing');
    expect(fading.map((s) => s.nucleus)).toEqual(['EY', 'IH']);
    expect(fading[0].onset).toEqual(['F']);
    expect(fading[1].onset).toEqual(['D']);

    const harmony = syllabifyWord('har-mo-ny');
    expect(harmony.map((s) => s.nucleus)).toEqual(['AA', 'AH', 'IY']);

    const eternity = syllabifyWord('e-ter-ni-ty');
    expect(eternity.map((s) => s.nucleus)).toEqual(['IH', 'ER', 'AH', 'IY']);

    const shadows = syllabifyWord('shad-ows');
    expect(shadows.map((s) => s.nucleus)).toEqual(['AE', 'OW']);
    expect(shadows[1].coda).toEqual(['Z']);

    const voices = syllabifyWord('Voi-ces');
    expect(voices.map((s) => s.nucleus)).toEqual(['OY', 'IH']);
    expect(voices[1].onset).toEqual(['S']);
    expect(voices[1].coda).toEqual(['Z']);

    const awaken = syllabifyWord('a-wak-en');
    expect(awaken.map((s) => s.nucleus)).toEqual(['AH', 'EY', 'AH']);

    const ethereal = syllabifyWord('e-ther-e-al');
    expect(ethereal.some((s) => s.onset.includes('TH'))).toBe(true);
    expect(ethereal.map((s) => s.nucleus)).toEqual(['IH', 'IH', 'IY', 'AH']);
  });

  it('handles Standard Østnorsk dictionary, rules, æøå, and hyphenated syllables', () => {
    const stille = syllabifyWord('Stil-le', 0, 0, 'no');
    expect(stille.map((s) => s.nucleus)).toEqual(['IH', 'SCH']);
    expect(stille[1].onset).toEqual(['LL']);

    const stjernelys = syllabifyWord('stjer-ne-lys', 0, 0, 'no');
    expect(stjernelys.map((s) => s.nucleus)).toEqual(['AE', 'SCH', 'YY']);
    expect(stjernelys[0].onset).toEqual(['S', 'T', 'Y']);
    expect(stjernelys[0].coda).toEqual(['RR']);

    const soelvgraa = syllabifyWord('sølv-grå', 0, 0, 'no');
    expect(soelvgraa.map((s) => s.nucleus)).toEqual(['OE', 'OA']);
    expect(soelvgraa[1].onset).toEqual(['G', 'RR']);

    const skygger = syllabifyWord('skyg-ger', 0, 0, 'no');
    expect(skygger[0].onset).toEqual(['SH']);
    expect(skygger.map((s) => s.nucleus)).toEqual(['YY', 'SCH']);

    const kjaerlighet = syllabifyWord('kjær-lig-het', 0, 0, 'no');
    expect(kjaerlighet[0].onset).toEqual(['KJ']);
    expect(kjaerlighet.map((s) => s.nucleus)).toEqual(['AE', 'IY', 'EE']);

    const gull = wordToPhonemes('gull', 'no');
    expect(gull.phonemes).toEqual(['G', 'UU', 'LL']);

    const sol = wordToPhonemes('sol', 'no');
    expect(sol.phonemes).toEqual(['S', 'OO', 'LL']);

    const ruleWord = wordToPhonemes('skjærgårdsvei', 'no');
    expect(ruleWord.phonemes).toContain('SH');
    expect(ruleWord.phonemes).toContain('AE');
    expect(ruleWord.phonemes).toContain('AO');
    expect(ruleWord.phonemes).toContain('EI');
    for (const p of ruleWord.phonemes) {
      expect(VALID_PHONEMES.has(p)).toBe(true);
    }
  });

  it('produces classical choral Østnorsk pronunciations, accurate G2P rules, and compounds', () => {
    expect(wordToPhonemes('jorden', 'no').phonemes).toEqual(['Y', 'OO', 'RR', 'D', 'SCH', 'N']);
    expect(wordToPhonemes('følge', 'no').phonemes).toEqual(['F', 'OE', 'LL', 'SCH']);
    expect(wordToPhonemes('glasset', 'no').phonemes).toEqual(['G', 'LL', 'AA', 'S', 'SCH']);
    expect(wordToPhonemes('deilig', 'no').phonemes).toEqual(['D', 'EI', 'LL', 'IY']);
    expect(wordToPhonemes('høy', 'no').phonemes).toEqual(['HH', 'OEY']);
    expect(wordToPhonemes('se', 'no').phonemes).toEqual(['S', 'EE']);
    expect(wordToPhonemes('går', 'no').phonemes).toEqual(['G', 'OA', 'RR']);
    expect(wordToPhonemes('tom', 'no').phonemes).toEqual(['T', 'AO', 'M']);

    // Rule fixes: k/sk palatalize only before i/y (and skei/skøy), not e/æ/ø generally
    expect(wordToPhonemes('keltisk', 'no').phonemes[0]).toBe('K');
    expect(wordToPhonemes('kirke', 'no').phonemes[0]).toBe('KJ');
    expect(wordToPhonemes('skeptisk', 'no').phonemes.slice(0, 2)).toEqual(['S', 'K']);
    expect(wordToPhonemes('ski', 'no').phonemes[0]).toBe('SH');

    // Compound splitting via dictionary parts
    for (const compound of ['stjernehimmel', 'vinterlys', 'julekveld']) {
      const res = wordToPhonemes(compound, 'no');
      expect(res.source).toBe('dict');
      expect(res.phonemes.some((p) => isVowelPhoneme(p))).toBe(true);
    }

    const deiligSong = DEMO_SONGS.find((s) => s.id === 'deilig-er-jorden')!;
    expect(deiligSong.defaultLanguage).toBe('no');
  });
});

describe('ChoirScheduler & Demo Songs', () => {
  it('compiles all built-in demo songs cleanly with aligned EN & NO lyric syllables', () => {
    const syne = wordToPhonemes('syne', 'en');
    expect(syne.phonemes).toEqual(['S', 'AY', 'N']);
    const auld = wordToPhonemes('auld', 'en');
    expect(auld.phonemes).toEqual(['AO', 'L', 'D']);

    expect(wordToPhonemes('loch', 'en').phonemes).toEqual(['L', 'AA', 'K']);
    expect(wordToPhonemes('lomond', 'en').phonemes).toEqual(['L', 'OW', 'M', 'AH', 'N', 'D']);
    expect(wordToPhonemes("ye'll", 'en').phonemes).toEqual(['Y', 'IY', 'L']);
    expect(wordToPhonemes('braes', 'en').phonemes).toEqual(['B', 'R', 'EY', 'Z']);
    expect(DEMO_SONGS.some((s) => s.id === 'loch-lomond')).toBe(true);
    expect(DEMO_SONGS.some((s) => s.id === 'wild-rover')).toBe(true);
    expect(DEMO_SONGS).toHaveLength(13);
    expect(DEMO_SONGS.some((s) => s.id === 'midnight-barbershop')).toBe(false);
    expect(DEMO_SONGS.some((s) => s.id === 'solaris-awakening')).toBe(false);
    expect(wordToPhonemes('nay', 'en').phonemes).toEqual(['N', 'EY']);
    expect(wordToPhonemes('poteen', 'en').phonemes).toEqual(['P', 'AA', 'T', 'IY', 'N']);
    expect(wordToPhonemes('cratur', 'en').phonemes).toEqual(['K', 'R', 'EY', 'CH', 'ER']);
    expect(wordToPhonemes('thames', 'en').phonemes).toEqual(['T', 'EH', 'M', 'Z']);
    expect(wordToPhonemes('inis', 'en').phonemes).toEqual(['IH', 'N', 'IH', 'SH']);
    expect(wordToPhonemes('eoghain', 'en').phonemes).toEqual(['OW', 'AH', 'N']);
    expect(wordToPhonemes("i'd", 'en').phonemes).toEqual(['AY', 'D']);
    expect(DEMO_SONGS.some((s) => s.id === 'humours-of-whiskey')).toBe(false);

    expect(wordToPhonemes('shenandoah', 'en').phonemes).toEqual(['SH', 'EH', 'N', 'AH', 'N', 'D', 'OW']);
    expect(wordToPhonemes('missouri', 'en').phonemes).toEqual(['M', 'IH', 'Z', 'UH', 'R', 'IY']);
    expect(wordToPhonemes('johnny', 'en').phonemes).toEqual(['JH', 'AA', 'N', 'IY']);
    expect(wordToPhonemes("e'er", 'en').phonemes).toEqual(['EH', 'R']);
    expect(wordToPhonemes('memry', 'en').phonemes).toEqual(['M', 'EH', 'M', 'R', 'IY']);

    const partingGlass = DEMO_SONGS.find((s) => s.id === 'parting-glass');
    expect(partingGlass).toBeDefined();
    expect(partingGlass!.tracks).toHaveLength(5);
    expect(partingGlass!.defaultLanguage).toBeUndefined();

    const leaveHerJohnny = DEMO_SONGS.find((s) => s.id === 'leave-her-johnny');
    expect(leaveHerJohnny).toBeDefined();
    expect(leaveHerJohnny!.tracks).toHaveLength(4);
    expect(leaveHerJohnny!.defaultLanguage).toBeUndefined();

    const shenandoah = DEMO_SONGS.find((s) => s.id === 'shenandoah');
    expect(shenandoah).toBeDefined();
    expect(shenandoah!.tracks).toHaveLength(5);
    expect(shenandoah!.defaultLanguage).toBeUndefined();

    for (const id of ['vem-kan-segla', 'mellom-bakkar-og-berg', 'krakevisa', 'per-spelmann']) {
      const song = DEMO_SONGS.find((s) => s.id === id);
      expect(song).toBeDefined();
      expect(song!.defaultLanguage).toBe('no');
    }
    expect(DEMO_SONGS.find((s) => s.id === 'vem-kan-segla')!.tracks).toHaveLength(5);
    expect(DEMO_SONGS.find((s) => s.id === 'mellom-bakkar-og-berg')!.tracks).toHaveLength(5);
    expect(DEMO_SONGS.find((s) => s.id === 'krakevisa')!.tracks).toHaveLength(4);
    expect(DEMO_SONGS.find((s) => s.id === 'per-spelmann')!.tracks).toHaveLength(4);
    expect(wordToPhonemes('norsemen', 'en').phonemes).toEqual(['N', 'AO', 'R', 'S', 'M', 'AH', 'N']);
    expect(wordToPhonemes('kråka', 'no').phonemes).toEqual(['K', 'RR', 'OA', 'K', 'AA']);
    expect(wordToPhonemes('spelmann', 'no').phonemes).toEqual(['S', 'P', 'EH', 'LL', 'M', 'AA', 'N']);

    for (const song of DEMO_SONGS) {
      const expectedCount = song.tracks[0].notes.filter((n) => !n.melisma).length;
      const parsed = parseLyricsToSyllables(song.lyrics);
      expect(parsed.syllables.length).toBe(expectedCount);

      const score = compileChoirScore(song);
      expect(score.tracks.length).toBe(song.tracks.length);
      expect(score.lyricEvents.length).toBeGreaterThan(10);

      for (const track of score.tracks) {
        expect(track.spans.length).toBeGreaterThanOrEqual(expectedCount);
        for (let i = 1; i < track.spans.length; i++) {
          expect(track.spans[i].startSample).toBeGreaterThanOrEqual(track.spans[i - 1].endSample);
          expect(track.spans[i].endSample).toBeGreaterThan(track.spans[i].startSample);
        }
      }

      expect(song.norwegianLyrics).toBeTruthy();
      const parsedNo = parseLyricsToSyllables(song.norwegianLyrics!, 'no');
      expect(parsedNo.syllables.length).toBe(expectedCount);

      const scoreNo = compileChoirScore(song, undefined, song.norwegianLyrics, undefined, 'no');
      expect(scoreNo.tracks.length).toBe(song.tracks.length);
      for (const track of scoreNo.tracks) {
        expect(track.spans.length).toBeGreaterThanOrEqual(expectedCount);
        for (let i = 1; i < track.spans.length; i++) {
          expect(track.spans[i].startSample).toBeGreaterThanOrEqual(track.spans[i - 1].endSample);
          expect(track.spans[i].endSample).toBeGreaterThan(track.spans[i].startSample);
        }
      }
    }
  });

  it('preserves exact OpenHymnal Lead melodies & melisma alignments for Amazing Grace and Deilig er jorden', () => {
    const amazing = DEMO_SONGS.find((s) => s.id === 'amazing-grace')!;
    const amazingLead = amazing.tracks[3].notes;
    expect(amazingLead.length).toBe(64);
    expect(amazingLead.filter((n) => !n.melisma).length).toBe(56);
    const amazingVerseNotes = [
      52, 57, 61, 57, 61, 59, 57, 54, 52,
      52, 57, 61, 57, 61, 59, 64,
      61, 64, 61, 57, 52, 54, 57, 54, 52,
      52, 57, 61, 57, 61, 59, 57,
    ];
    expect(amazingLead.map((n) => n.midiNote)).toEqual([
      ...amazingVerseNotes,
      ...amazingVerseNotes,
    ]);

    const deilig = DEMO_SONGS.find((s) => s.id === 'deilig-er-jorden')!;
    const deiligLead = deilig.tracks[3].notes;
    expect(deiligLead.length).toBe(84);
    expect(deiligLead.filter((n) => !n.melisma).length).toBe(73);
    const deiligVerseNotes = [
      52, 52, 52, 54, 51, 52,
      56, 56, 56, 56, 57, 54, 56,
      59, 64, 61, 59, 57, 56, 57, 56, 54,
      59, 61, 59, 59, 56, 57,
      57, 59, 57, 57, 54, 56,
      56, 56, 56, 59, 57, 56, 54, 52,
    ];
    expect(deiligLead.map((n) => n.midiNote)).toEqual([
      ...deiligVerseNotes,
      ...deiligVerseNotes,
    ]);

    // Bar 3 in both verses uses four equal quarter notes ("prek-tig er Guds" / "ti-der skal hen-")
    expect(deiligLead.slice(6, 10).map((n) => n.durationBeats)).toEqual([1, 1, 1, 1]);
    expect(deiligLead.slice(48, 52).map((n) => n.durationBeats)).toEqual([1, 1, 1, 1]);

    // Verse 1 line 3 melisma on "er" (C#4 melisma at index 15), none on "nes" (index 18)
    expect(deiligLead[15].melisma).toBe(true);
    expect(deiligLead[18].melisma).toBeUndefined();

    // Verse 2 line 3 melismas on "skal" (index 57) and "ge" (index 60)
    expect(deiligLead[57].melisma).toBe(true);
    expect(deiligLead[60].melisma).toBe(true);

    // Compiled Norwegian Lead vowel spans land each syllable on the exact Norsk Salmebok pitch
    const deiligNoScore = compileChoirScore(deilig, deilig.bpm, deilig.norwegianLyrics, undefined, 'no');
    const vowelSpans = deiligNoScore.tracks[3].spans.filter(
      (s) => !s.isOnset && !s.isCoda && s.phoneme !== 'SIL',
    );
    const bySyll = (syl: string, word?: string) =>
      vowelSpans
        .filter((s) => s.syllable === syl && (word === undefined || s.word === word))
        .map((s) => s.midiNote);

    expect(bySyll('sje', 'sjelenes')).toEqual([59]);
    expect(bySyll('le', 'sjelenes')).toEqual([57]);
    expect(bySyll('nes', 'sjelenes')).toEqual([56]);
    expect(bySyll('føl', 'følge')).toEqual([59]);
    expect(bySyll('ge', 'følge')).toEqual([57, 56]);
    expect(bySyll('slek', 'slekters')).toEqual([57]);
  });

  it('preserves authentic G Major Lead melody & melisma alignment for The Wild Rover', () => {
    const wildRover = DEMO_SONGS.find((s) => s.id === 'wild-rover')!;
    const wildRoverLead = wildRover.tracks[3].notes;
    expect(wildRoverLead.length).toBe(142);
    expect(wildRoverLead.filter((n) => !n.melisma).length).toBe(140);
    expect(wildRoverLead.slice(0, 71).map((n) => n.midiNote)).toEqual([
      50, 55, 57, 55, 52, 50, 59, 59, 57, 59, 60,
      59, 60, 62, 59, 62, 60, 57, 54, 50, 59, 57, 55,
      50, 55, 57, 55, 52, 50, 59, 59, 57, 59, 60,
      59, 60, 62, 59, 62, 60, 57, 54, 50, 59, 57, 55,
      54, 55, 57, 57, 54, 50,
      50, 59, 59, 57, 59, 60,
      59, 60, 62, 59, 55, 54, 52,
      52, 50, 59, 59, 57, 55,
    ]);
  });

  it('preserves authentic archival Lead melodies for The Parting Glass, Leave Her Johnny, and Shenandoah', () => {
    const partingGlass = DEMO_SONGS.find((s) => s.id === 'parting-glass')!;
    const partingLead = partingGlass.tracks[4].notes;
    expect(partingLead.length).toBe(169);
    expect(partingLead.filter((n) => !n.melisma).length).toBe(132);
    expect(partingLead.slice(0, 22).map((n) => n.midiNote)).toEqual([
      59, 57, 55, 52, 52, 52, 50, 52, 55, 55, 57,
      55, 57, 59, 59, 60, 59, 57, 55, 57, 59, 50,
    ]);

    const leaveHerJohnny = DEMO_SONGS.find((s) => s.id === 'leave-her-johnny')!;
    const leaveLead = leaveHerJohnny.tracks[3].notes;
    expect(leaveLead.length).toBe(136);
    expect(leaveLead.filter((n) => !n.melisma).length).toBe(132);
    expect(leaveLead.slice(0, 16).map((n) => n.midiNote)).toEqual([
      53, 55, 57, 57, 57, 53, 55, 57, 55, 53,
      55, 55, 55, 53, 57, 60,
    ]);

    const shenandoah = DEMO_SONGS.find((s) => s.id === 'shenandoah')!;
    const shenLead = shenandoah.tracks[4].notes;
    expect(shenLead.length).toBe(78);
    expect(shenLead.filter((n) => !n.melisma).length).toBe(74);
    expect(shenLead.slice(0, 39).map((n) => n.midiNote)).toEqual([
      50, 55, 55, 55, 57, 59, 60, 64, 62,
      67, 66, 64, 62, 64, 62, 59, 62,
      62, 64, 64, 64, 59, 62, 59, 57, 55,
      55, 57, 59, 57, 59, 64, 62, 55, 57, 59, 57, 57, 55,
    ]);
  });

  it('preserves authentic Wikimedia Commons melodies for Mellom bakkar og berg and Kråkevisa', () => {
    const bakkar = DEMO_SONGS.find((s) => s.id === 'mellom-bakkar-og-berg')!;
    const bakkarLead = bakkar.tracks[4].notes;
    expect(bakkarLead.filter((n) => !n.melisma).length).toBe(114);
    expect(bakkarLead[35].melisma).toBe(true);
    expect(bakkarLead[19].startBeat - (bakkarLead[18].startBeat + bakkarLead[18].durationBeats)).toBe(1.0);
    expect(bakkarLead.slice(0, 39).map((n) => n.midiNote)).toEqual([
      64, 60, 57, 57, 59, 60, 60, 62, 64, 60,
      64, 65, 67, 64, 60, 62, 59, 55, 60,
      64, 65, 62, 62, 64, 60, 60, 62, 59, 64,
      64, 68, 69, 64, 65, 64, 62, 60, 59, 57,
    ]);

    const krake = DEMO_SONGS.find((s) => s.id === 'krakevisa')!;
    const krakeLead = krake.tracks[3].notes;
    expect(krakeLead.filter((n) => !n.melisma).length).toBe(152);
    expect(krakeLead[15].melisma).toBe(true);
    expect(krakeLead.slice(0, 39).map((n) => n.midiNote)).toEqual([
      57, 62, 62, 62, 62, 65, 69, 69, 69, 69,
      71, 73, 69, 69, 67, 65, 67, 69,
      69, 65, 67, 69, 65, 67, 69, 67, 65, 64, 65,
      64, 61, 62, 62, 69, 69, 65, 64, 61, 62,
    ]);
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
