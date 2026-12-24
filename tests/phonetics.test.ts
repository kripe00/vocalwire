import { describe, expect, it } from 'vitest';
import { Midi } from '@tonejs/midi';
import { VALID_PHONEMES, isVowelPhoneme } from '../src/sequencer/PhonemeTable';
import { getCmuDictionary, getDictionarySize } from '../src/sequencer/cmuDict';
import {
  parseLyricsToSyllables,
  parseTimedLrcLyrics,
  ruleBasedG2P,
  syllabifyWord,
  wordToPhonemes,
} from '../src/sequencer/g2p';
import { compileChoirScore } from '../src/sequencer/ChoirScheduler';
import { DEMO_SONGS } from '../src/sequencer/demoSongs';
import { importMidiToChoirSong, parseImportedLyricsText } from '../src/sequencer/midiImporter';
import { autoFormatLyricsForSong, hyphenateWord } from '../src/sequencer/lyricsFormatter';
import {
  HARMONY_MODE_OPTIONS,
  applyHarmonyMode,
  detectSongDiatonicScale,
  detectSongKey,
  resolveGrooveStyle,
  transposeDiatonicSteps,
} from '../src/sequencer/harmonyModes';
import {
  CHOIR_PRESET_OPTIONS,
  SPACE_PRESET_OPTIONS,
  STYLE_PRESET_OPTIONS,
  SURPRISE_COMBOS,
  buildChoirPresetState,
  getSpacePresetParams,
  getStylePresetParams,
} from '../src/sequencer/choirPresets';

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
    expect(DEMO_SONGS).toHaveLength(27);
    const erikaSong = DEMO_SONGS.find((s) => s.id === 'erika');
    expect(erikaSong).toBeDefined();
    expect(erikaSong!.tracks).toHaveLength(5);
    expect(erikaSong!.tracks[4].notes).toHaveLength(138);
    expect(parseLyricsToSyllables(erikaSong!.lyrics, 'en').syllables).toHaveLength(138);
    expect(parseLyricsToSyllables(erikaSong!.norwegianLyrics!, 'no').syllables).toHaveLength(138);
    expect(DEMO_SONGS.find((s) => s.id === 'silent-night')!.tracks).toHaveLength(5);
    expect(DEMO_SONGS.find((s) => s.id === 'o-come-all-ye-faithful')!.tracks).toHaveLength(5);
    expect(DEMO_SONGS.find((s) => s.id === 'deilig-er-den-himmel-bla')!.tracks).toHaveLength(5);
    expect(DEMO_SONGS.find((s) => s.id === 'deilig-er-den-himmel-bla')!.defaultLanguage).toBe('no');
    expect(DEMO_SONGS.find((s) => s.id === 'state-anthem-ussr')!.tracks).toHaveLength(5);
    expect(DEMO_SONGS.find((s) => s.id === 'star-spangled-banner')!.tracks).toHaveLength(5);
    expect(DEMO_SONGS.find((s) => s.id === 'god-save-the-queen')!.tracks).toHaveLength(5);
    const battleHymn = DEMO_SONGS.find((s) => s.id === 'battle-hymn-of-the-republic');
    expect(battleHymn).toBeDefined();
    expect(battleHymn!.tracks).toHaveLength(5);
    expect(battleHymn!.defaultLanguage).toBe('en');
    expect(battleHymn!.tracks[4].notes).toHaveLength(161);

    const ievan = DEMO_SONGS.find((s) => s.id === 'ievan-polkka');
    expect(ievan).toBeDefined();
    expect(ievan!.tracks).toHaveLength(5);
    expect(ievan!.defaultLanguage).toBe('en');
    expect(ievan!.tracks[4].notes).toHaveLength(256);
    expect(ievan!.tracks.slice(0, 4).map((t) => t.vocalPattern)).toEqual([
      'bom dum',
      'bom dum',
      'ba da',
      'pa da',
    ]);
    const ievanCompiled = compileChoirScore(ievan!);
    for (let i = 0; i < 4; i++) {
      const sylls = new Set(ievanCompiled.tracks[i].spans.map((sp) => sp.syllable).filter(Boolean));
      expect(sylls.size).toBeGreaterThan(0);
      for (const s of sylls) {
        expect(['bom', 'dum', 'ba', 'da', 'pa']).toContain(s);
      }
    }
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
    expect(partingGlass!.defaultLanguage).toBe('ie');

    const leaveHerJohnny = DEMO_SONGS.find((s) => s.id === 'leave-her-johnny');
    expect(leaveHerJohnny).toBeDefined();
    expect(leaveHerJohnny!.tracks).toHaveLength(4);
    expect(leaveHerJohnny!.defaultLanguage).toBe('ie');

    const shenandoah = DEMO_SONGS.find((s) => s.id === 'shenandoah');
    expect(shenandoah).toBeDefined();
    expect(shenandoah!.tracks).toHaveLength(5);
    expect(shenandoah!.defaultLanguage).toBeUndefined();

    const whiskeyJar = DEMO_SONGS.find((s) => s.id === 'whiskey-in-the-jar');
    expect(whiskeyJar).toBeDefined();
    expect(whiskeyJar!.tracks).toHaveLength(4);
    expect(whiskeyJar!.defaultLanguage).toBe('ie');

    expect(DEMO_SONGS.find((s) => s.id === 'wild-rover')!.defaultLanguage).toBe('ie');
    expect(DEMO_SONGS.find((s) => s.id === 'auld-lang-syne')!.defaultLanguage).toBe('sc');
    expect(DEMO_SONGS.find((s) => s.id === 'loch-lomond')!.defaultLanguage).toBe('sc');

    const greensleeves = DEMO_SONGS.find((s) => s.id === 'greensleeves');
    expect(greensleeves).toBeDefined();
    expect(greensleeves!.tracks).toHaveLength(5);
    expect(greensleeves!.defaultLanguage).toBeUndefined();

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

    // Irish ('ie') and Scottish ('sc') pronunciation transforms
    expect(wordToPhonemes('rover', 'ie').phonemes).toEqual(['RR', 'OO', 'V', 'AH', 'RR']);
    expect(wordToPhonemes('wild', 'ie').phonemes).toEqual(['W', 'OY', 'LL', 'D']);
    expect(wordToPhonemes('the', 'ie').phonemes[0]).toBe('D');
    expect(wordToPhonemes('glass', 'ie').phonemes).toEqual(['G', 'LL', 'AE', 'S']);
    expect(wordToPhonemes('day', 'ie').phonemes).toEqual(['D', 'EE']);
    expect(wordToPhonemes('cup', 'ie').phonemes).toEqual(['K', 'UH', 'P']);

    expect(wordToPhonemes('lomond', 'sc').phonemes).toEqual(['LL', 'OO', 'M', 'AH', 'N', 'D']);
    expect(wordToPhonemes('auld', 'sc').phonemes).toEqual(['OA', 'L', 'D']);
    expect(wordToPhonemes('true', 'sc').phonemes).toEqual(['T', 'RR', 'UU']);
    expect(wordToPhonemes('down', 'sc').phonemes).toEqual(['D', 'UU', 'N']);
    expect(wordToPhonemes('lang', 'sc').phonemes).toEqual(['LL', 'AA', 'NG']);
    expect(wordToPhonemes('never', 'sc').phonemes).toEqual(['N', 'EH', 'V', 'EH', 'RR']);

    for (const celticId of ['auld-lang-syne', 'loch-lomond', 'wild-rover', 'parting-glass']) {
      const song = DEMO_SONGS.find((s) => s.id === celticId)!;
      const lang = song.defaultLanguage!;
      const leadTrack = song.tracks[song.tracks.length - 1];
      const expectedSylls = leadTrack.notes.filter((n) => !n.melisma).length;
      expect(parseLyricsToSyllables(song.lyrics, lang).syllables.length).toBe(expectedSylls);
      const compiled = compileChoirScore(song, undefined, song.lyrics, undefined, lang);
      expect(compiled.tracks.length).toBe(song.tracks.length);
    }

    // Scottish word-final RR emits a multi-tap Highland trill (e.g. "dear")
    const auldSong = DEMO_SONGS.find((s) => s.id === 'auld-lang-syne')!;
    const auldCompiled = compileChoirScore(auldSong, undefined, auldSong.lyrics, 48000, 'sc');
    const auldLeadSpans = auldCompiled.tracks[auldCompiled.tracks.length - 1].spans;
    const dearRrSpans = auldLeadSpans.filter((sp) => sp.word === 'dear' && sp.phoneme === 'RR');
    expect(dearRrSpans.length).toBeGreaterThanOrEqual(4);

    // Russian ('ru') Red Army accent transforms + USSR anthem defaultLanguage
    const ussrSong = DEMO_SONGS.find((s) => s.id === 'state-anthem-ussr')!;
    expect(ussrSong.defaultLanguage).toBe('ru');
    expect(wordToPhonemes('we', 'ru').phonemes[0]).toBe('V');
    expect(wordToPhonemes('the', 'ru').phonemes[0]).toBe('Z');
    const withRu = wordToPhonemes('with', 'ru').phonemes;
    expect(withRu.slice(0, 2)).toEqual(['V', 'IY']);
    expect(['S', 'Z']).toContain(withRu[2]);
    expect(wordToPhonemes('land', 'ru').phonemes).toEqual(['L', 'EH', 'N', 'T']);
    expect(wordToPhonemes('strong', 'ru').phonemes.slice(-2)).toEqual(['N', 'K']);
    expect(wordToPhonemes('hail', 'ru').phonemes[0]).toBe('K');
    expect(wordToPhonemes('men', 'ru').phonemes).toEqual(['M', 'Y', 'EH', 'N']);
    expect(wordToPhonemes('forever', 'ru').phonemes).toContain('RR');

    const ussrExpectedSylls = ussrSong.tracks[ussrSong.tracks.length - 1].notes.filter((n) => !n.melisma).length;
    expect(parseLyricsToSyllables(ussrSong.lyrics, 'ru').syllables.length).toBe(ussrExpectedSylls);
    const ussrCompiled = compileChoirScore(ussrSong, undefined, ussrSong.lyrics, 48000, 'ru');
    expect(ussrCompiled.tracks).toHaveLength(5);
    const ussrLeadSpans = ussrCompiled.tracks[4].spans;
    const foreverRrSpans = ussrLeadSpans.filter((sp) => sp.word === 'forever' && sp.phoneme === 'RR');
    expect(foreverRrSpans.length).toBeGreaterThanOrEqual(6);

    for (const song of DEMO_SONGS) {
      const leadTrack =
        song.tracks.find((t) => t.config.role === 'LEAD') ?? song.tracks[song.tracks.length - 1];
      const expectedCount = leadTrack.notes.filter((n) => !n.melisma).length;
      const parsed = parseLyricsToSyllables(song.lyrics);
      expect(parsed.syllables.length).toBe(expectedCount);

      const score = compileChoirScore(song);
      expect(score.tracks.length).toBe(song.tracks.length);
      expect(score.lyricEvents.length).toBeGreaterThan(10);

      for (let tIdx = 0; tIdx < score.tracks.length; tIdx++) {
        const track = score.tracks[tIdx];
        const minTrackCount = song.tracks[tIdx].notes.filter((n) => !n.melisma).length;
        expect(track.spans.length).toBeGreaterThanOrEqual(minTrackCount);
        for (let i = 1; i < track.spans.length; i++) {
          expect(track.spans[i].startSample).toBeGreaterThanOrEqual(track.spans[i - 1].endSample);
          expect(track.spans[i].endSample).toBeGreaterThan(track.spans[i].startSample);
        }
      }

      expect(song.norwegianLyrics).toBeTruthy();
      const noSourceTracks = song.norwegianTracks ?? song.tracks;
      const noLeadTrack =
        noSourceTracks.find((t) => t.config.role === 'LEAD') ?? noSourceTracks[noSourceTracks.length - 1];
      const expectedNoCount = noLeadTrack.notes.filter((n) => !n.melisma).length;
      const parsedNo = parseLyricsToSyllables(song.norwegianLyrics!, 'no');
      expect(parsedNo.syllables.length).toBe(expectedNoCount);

      const scoreNo = compileChoirScore(song, undefined, song.norwegianLyrics, undefined, 'no');
      expect(scoreNo.tracks.length).toBe(noSourceTracks.length);
      for (let tIdx = 0; tIdx < scoreNo.tracks.length; tIdx++) {
        const track = scoreNo.tracks[tIdx];
        const minNoTrackCount = noSourceTracks[tIdx].notes.filter((n) => !n.melisma).length;
        expect(track.spans.length).toBeGreaterThanOrEqual(minNoTrackCount);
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

  it('preserves authentic D Major Meidell Lead melody & bar timing for Deilig er den himmel blå', () => {
    const song = DEMO_SONGS.find((s) => s.id === 'deilig-er-den-himmel-bla')!;
    const lead = song.tracks[4].notes;
    expect(lead).toHaveLength(88);
    expect(lead.filter((n) => !n.melisma)).toHaveLength(88);

    const verseNotes = [
      62, 64, 66, 67, 69, 74, 69,
      71, 69, 67, 66, 69, 69, 64,
      64, 66, 67, 64, 66, 67, 69, 66,
      64, 66, 67, 64, 66, 67, 69, 66,
      69, 74, 69, 66, 67, 64, 66,
      69, 74, 69, 66, 67, 64, 62,
    ];
    expect(lead.map((n) => n.midiNote)).toEqual([...verseNotes, ...verseNotes]);

    const totalBeats = lead.reduce((sum, n) => sum + n.durationBeats, 0);
    expect(totalBeats).toBe(104);

    // Every 4/4 bar boundary sits cleanly on multiples of 4.0 beats (52 beats per verse)
    for (let verseOffset = 0; verseOffset <= 52; verseOffset += 52) {
      let acc = 0;
      const barEnds = new Set<number>();
      for (const n of lead.slice(verseOffset === 0 ? 0 : 44, verseOffset === 0 ? 44 : 88)) {
        acc += n.durationBeats;
        if (Math.abs(acc % 4) < 1e-9) {
          barEnds.add(acc);
        }
      }
      expect(acc).toBe(52);
      expect([...barEnds]).toEqual([4, 8, 12, 16, 20, 24, 28, 32, 36, 40, 44, 48, 52]);
    }
  });

  it('preserves authentic A Major Alexandrov Lead melody & pickup alignment for State Anthem of the USSR', () => {
    const anthem = DEMO_SONGS.find((s) => s.id === 'state-anthem-ussr')!;
    expect(anthem.tracks).toHaveLength(5);
    const lead = anthem.tracks[4].notes;
    expect(lead).toHaveLength(98);
    expect(lead.filter((n) => !n.melisma)).toHaveLength(98);

    const totalBeats = lead.reduce((sum, n) => sum + n.durationBeats, 0);
    expect(totalBeats).toBe(84.5);

    // Pickup (E4) + Bar 1 ("U-ni-ted for-e-ver in")
    expect(lead.slice(0, 7).map((n) => n.midiNote)).toEqual([64, 69, 64, 66, 68, 61, 61]);
    // Chorus entry ("Long live our So-viet Mo-ther-land", index 46..53)
    expect(lead.slice(46, 54).map((n) => n.midiNote)).toEqual([73, 71, 69, 68, 69, 71, 64, 64]);
    // Final cadence ends on tonic A4 (69) for 4 beats
    expect(lead[lead.length - 1].midiNote).toBe(69);
    expect(lead[lead.length - 1].durationBeats).toBe(4);
  });

  it('preserves authentic Lead melodies & 3/4 alignment for The Star-Spangled Banner and God Save the Queen', () => {
    const ssb = DEMO_SONGS.find((s) => s.id === 'star-spangled-banner')!;
    expect(ssb.tracks).toHaveLength(5);
    const ssbLead = ssb.tracks[4].notes;
    expect(ssbLead).toHaveLength(101);
    expect(ssbLead.filter((n) => !n.melisma)).toHaveLength(95);
    expect(ssbLead.reduce((sum, n) => sum + n.durationBeats, 0)).toBe(97);
    // Pickup + "Oh say can you see"
    expect(ssbLead.slice(0, 6).map((n) => n.midiNote)).toEqual([62, 59, 55, 59, 62, 67]);
    // "rock-ets' red glare" hits D5 (74)
    expect(Math.max(...ssbLead.map((n) => n.midiNote))).toBe(74);

    const gstq = DEMO_SONGS.find((s) => s.id === 'god-save-the-queen')!;
    expect(gstq.tracks).toHaveLength(5);
    const gstqLead = gstq.tracks[4].notes;
    expect(gstqLead).toHaveLength(82);
    expect(gstqLead.filter((n) => !n.melisma)).toHaveLength(76);
    expect(gstqLead.reduce((sum, n) => sum + n.durationBeats, 0)).toBe(84);
    // Opening "God save our gra-cious Queen"
    expect(gstqLead.slice(0, 6).map((n) => n.midiNote)).toEqual([65, 65, 67, 64, 65, 67]);
    // Final "God (_) save the Queen" cadence hits D5 (74) -> Bb4 (70) -> A4 (69) -> G4 (67) -> F4 (65)
    expect(gstqLead.slice(-5).map((n) => n.midiNote)).toEqual([74, 70, 69, 67, 65]);

    const silentNight = DEMO_SONGS.find((s) => s.id === 'silent-night')!;
    expect(silentNight.tracks).toHaveLength(5);
    const snLead = silentNight.tracks[4].notes;
    expect(snLead).toHaveLength(92);
    expect(snLead.filter((n) => !n.melisma)).toHaveLength(80);
    expect(snLead.reduce((sum, n) => sum + n.durationBeats, 0)).toBe(72);
    // Bar 1 "Si- (_) lent night" = F4 (65) -> melisma G4 (67) -> F4 (65) -> D4 (62)
    expect(snLead.slice(0, 4).map((n) => n.midiNote)).toEqual([65, 67, 65, 62]);
    expect(snLead[1].melisma).toBe(true);
    expect(snLead[3].melisma).toBeUndefined();
    // Final "peace" holds tonic Bb3 (58) for 3.0 beats
    expect(snLead[snLead.length - 1].midiNote).toBe(58);
    expect(snLead[snLead.length - 1].durationBeats).toBe(3);
    expect(snLead[snLead.length - 1].melisma).toBeUndefined();
    // Norwegian "Glade jul" uses dedicated 90-syllable salmebok track alignment
    expect(silentNight.norwegianTracks).toHaveLength(5);
    const snNoLead = silentNight.norwegianTracks![4].notes;
    expect(snNoLead).toHaveLength(96);
    expect(snNoLead.filter((n) => !n.melisma)).toHaveLength(90);
    expect(snNoLead.reduce((sum, n) => sum + n.durationBeats, 0)).toBe(72);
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

  it('preserves authentic archival Lead melodies for Whiskey in the Jar and Greensleeves', () => {
    const whiskeyJar = DEMO_SONGS.find((s) => s.id === 'whiskey-in-the-jar')!;
    const whiskeyLead = whiskeyJar.tracks[3].notes;
    expect(whiskeyLead.length).toBe(255);
    expect(whiskeyLead.filter((n) => !n.melisma).length).toBe(255);
    expect(whiskeyLead.slice(0, 29).map((n) => n.midiNote)).toEqual([
      57, 57, 57, 57, 59, 57, 54, 57, 59, 59, 59, 61, 59, 54,
      57, 59, 59, 59, 61, 62, 62, 61, 59, 57, 57, 62, 61, 59, 57,
    ]);
    expect(whiskeyLead.slice(58, 85).map((n) => n.midiNote)).toEqual([
      54, 57, 52, 52, 52, 52, 52, 52, 52,
      54, 54, 52, 54, 55, 57,
      59, 59, 57, 59, 61, 62,
      59, 57, 54, 52, 54, 50,
    ]);

    const greensleeves = DEMO_SONGS.find((s) => s.id === 'greensleeves')!;
    const greenLead = greensleeves.tracks[4].notes;
    expect(greenLead.length).toBe(140);
    expect(greenLead.filter((n) => !n.melisma).length).toBe(122);
    expect(greenLead.slice(0, 70).map((n) => n.midiNote)).toEqual([
      55, 58, 60, 62, 63, 62, 60, 57, 53, 55,
      57, 58, 55, 55, 54, 55, 57, 54, 50,
      55, 58, 60, 62, 63, 62, 60, 57, 53, 55,
      57, 58, 57, 55, 54, 52, 54, 55,
      65, 65, 64, 62, 60, 57, 53, 55,
      57, 58, 55, 55, 54, 55, 57, 54, 50,
      65, 65, 64, 62, 60, 57, 53, 55,
      57, 58, 57, 55, 54, 52, 54, 55,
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

  it('preserves authentic A–B–A two-part harmony, Nordnorsk diction, and G Major key for Bruremarsj fra Lødingen', () => {
    const song = DEMO_SONGS.find((s) => s.id === 'bruremarsj-fra-lodingen');
    expect(song).toBeDefined();
    expect(song!.tracks).toHaveLength(5);
    expect(song!.defaultLanguage).toBe('no');
    expect(song!.bpm).toBe(84);

    const [sub, bass, bari, tenor, lead] = song!.tracks.map((t) => t.notes);
    expect(lead).toHaveLength(209);
    expect(lead.filter((n) => !n.melisma)).toHaveLength(203);

    const lastLead = lead[lead.length - 1];
    expect(lastLead.startBeat + lastLead.durationBeats).toBe(120);

    // Exact opening A-part Lead melody (pickup + Bars 2–5, deep cathedral register matching Nearer)
    expect(lead.slice(0, 16).map((n) => n.midiNote)).toEqual([
      47, 47, 50, 55, 55, 54, 55, 57, 57, 57, 59, 60, 59, 55, 52, 52,
    ]);

    // Bar 8–9 "du e sil-ke-fin" Lead pitches
    expect(lead.slice(24, 29).map((n) => n.midiNote)).toEqual([54, 55, 54, 52, 50]);

    // Bar 37–38 "vi e så små" melodic-minor ascent
    expect(lead.slice(75, 79).map((n) => n.midiNote)).toEqual([47, 49, 51, 52]);

    // Exact "Øy-e-blik-kan" E-major Scotch-snap motif (Bar 50)
    expect(lead.slice(119, 123).map((n) => n.midiNote)).toEqual([59, 56, 56, 52]);

    // Reprise pickup "Først sa du" stepwise ascent
    expect(lead.slice(149, 152).map((n) => n.midiNote)).toEqual([50, 52, 54]);

    // Top note matches Nearer, My God, to Thee (E4 = 64)
    expect(Math.max(...lead.map((n) => n.midiNote))).toBe(64);

    // Authentic 2nd-voice Tenor chromatic harmonies (D#3 in E minor B-section, C#3 in A7/A chords)
    const tenorPitches = new Set(tenor.map((n) => n.midiNote));
    expect(tenorPitches.has(51)).toBe(true);
    expect(tenorPitches.has(49)).toBe(true);

    // Clean diatonic A-part Bars 2 and 10 (no jarring D#3 on Tenor)
    expect(tenor.slice(3, 7).map((n) => n.midiNote)).not.toContain(51);
    expect(tenor.slice(34, 39).map((n) => n.midiNote)).not.toContain(51);

    // Strict monotonic voicing across all 209 chord events
    expect(sub).toHaveLength(209);
    expect(bass).toHaveLength(209);
    expect(bari).toHaveLength(209);
    expect(tenor).toHaveLength(209);
    for (let i = 0; i < lead.length; i++) {
      expect(sub[i].midiNote).toBeGreaterThanOrEqual(31);
      expect(sub[i].midiNote).toBeLessThanOrEqual(bass[i].midiNote);
      expect(bass[i].midiNote).toBeLessThanOrEqual(bari[i].midiNote);
      expect(bari[i].midiNote).toBeLessThanOrEqual(tenor[i].midiNote);
      expect(tenor[i].midiNote).toBeLessThanOrEqual(lead[i].midiNote);
      expect(sub[i].midiNote).toBeLessThan(lead[i].midiNote);
    }

    // Nordnorsk dictionary entries and hyphenated syllable counts
    for (const w of [
      'æ',
      'dæ',
      'sæ',
      'førr',
      'vårres',
      'bruremarsjen',
      'øyeblikkan',
      'kjærligheta',
      'staskar',
    ]) {
      const res = wordToPhonemes(w, 'no');
      expect(res.source).toBe('dict');
      for (const ph of res.phonemes) {
        expect(VALID_PHONEMES.has(ph)).toBe(true);
      }
    }
    expect(syllabifyWord('bru-re-marsj-en', 0, 0, 'no')).toHaveLength(4);
    expect(syllabifyWord('øy-e-blik-kan', 0, 0, 'no')).toHaveLength(4);
    expect(syllabifyWord('kjær-lig-he-ta', 0, 0, 'no')).toHaveLength(4);

    expect(resolveGrooveStyle(song!)).toBe('march');
    expect(detectSongKey(song!)).toMatchObject({ tonicPc: 7, isMinor: false });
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

  it('extracts embedded MIDI/KAR lyrics and overrides fallback lyrics', () => {
    const midi = new Midi();
    const track = midi.addTrack();
    track.addNote({ midi: 60, time: 0, duration: 0.5 });
    track.addNote({ midi: 62, time: 0.5, duration: 0.5 });
    midi.header.meta.push(
      { type: 'lyrics', text: 'Al-most ', ticks: 0 },
      { type: 'lyrics', text: 'heav-en, ', ticks: 240 },
      { type: 'lyrics', text: '/West ', ticks: 480 },
      { type: 'lyrics', text: 'Vir-gin-ia', ticks: 720 },
    );

    const bytes = midi.toArray();
    const buf = new Uint8Array(bytes).buffer;
    const imported = importMidiToChoirSong(buf, 'country_roads.kar', 'Fallback text');

    expect(imported.title).toBe('country roads');
    expect(imported.lyrics).toContain('Al-most heav-en,');
    expect(imported.lyrics).toContain('West Vir-gin-ia');
    expect(imported.lyrics).not.toBe('Fallback text');
  });

  it('selects up to 6 voices while preserving named vocal Lead track and folding pitches into choir range', () => {
    const midi = new Midi();
    const trackSpecs = [
      { name: 'Contrabass', midi: 24 },
      { name: 'Bass Guitar', midi: 36 },
      { name: 'Rhythm Guitar', midi: 48 },
      { name: 'Piano', midi: 55 },
      { name: 'Strings', midi: 64 },
      { name: 'Synth High', midi: 88 },
      { name: 'Lead Vocal', midi: 62 },
      { name: 'Flute', midi: 92 },
    ];
    for (const spec of trackSpecs) {
      const t = midi.addTrack();
      t.name = spec.name;
      t.addNote({ midi: spec.midi, time: 3.0, duration: 0.5 });
    }

    const bytes = midi.toArray();
    const buf = new Uint8Array(bytes).buffer;
    const imported = importMidiToChoirSong(buf, 'multi_band.mid', 'Fallback');

    expect(imported.tracks.length).toBe(6);
    const leadTrack = imported.tracks[imported.tracks.length - 1];
    expect(leadTrack.config.role).toBe('DESC');
    expect(leadTrack.notes[0].midiNote).toBe(62);
    // Leading silence > 4 beats (time 3.0s @ 120 BPM = 6 beats) shifted back to beat 0
    expect(leadTrack.notes[0].startBeat).toBe(0);

    for (const tr of imported.tracks) {
      for (const n of tr.notes) {
        expect(n.midiNote).toBeGreaterThanOrEqual(33);
        expect(n.midiNote).toBeLessThanOrEqual(76);
      }
    }
  });

  it('cleans LRC metadata headers and timestamps in parseImportedLyricsText', () => {
    const rawLrc = `[ti:Country Roads]
[ar:John Denver]
[00:12.34]Al-most heav-en,
[00:15.50]<00:16.10>West Vir-gin-ia

[00:19.00]Blue Ridge Moun-tains`;

    const cleaned = parseImportedLyricsText(rawLrc);
    expect(cleaned).toBe('Al-most heav-en,\nWest Vir-gin-ia\n\nBlue Ridge Moun-tains');
  });

  it('strips LRC timestamps in parseLyricsToSyllables and parses timed LRC lines for ChoirScheduler sync', () => {
    const lrcLyrics = `[ti:Test Song]
[00:06.00] Sing the bright song
[00:12.00] Down the green vale
[00:18.00] `;

    const parsed = parseLyricsToSyllables(lrcLyrics, 'en');
    expect(parsed.phrases).toEqual([
      ['Sing', 'the', 'bright', 'song'],
      ['Down', 'the', 'green', 'vale'],
    ]);
    expect(parsed.syllables.every((s) => !/\d/.test(s.word))).toBe(true);

    const timed = parseTimedLrcLyrics(lrcLyrics, 'en');
    expect(timed).not.toBeNull();
    expect(timed!.lines).toHaveLength(3);
    expect(timed!.lines[0].startSec).toBe(6);
    expect(timed!.lines[1].startSec).toBe(12);
    expect(timed!.lines[2].startSec).toBe(18);
    expect(timed!.lines[2].syllables).toEqual([]);

    // At 60 BPM (1 beat = 1 sec):
    // Beats 0, 2 -> intro (before 6s) => hums UW ('oo')
    // Beats 6, 7, 8, 9, 10 -> line 1 (with 1 extra accompaniment note at beat 10)
    // Beats 12, 13 -> line 2 re-syncs cleanly at 12s!
    const testSong = {
      id: 'midi-lrc-test',
      title: 'LRC Test',
      subtitle: '1V · 60 BPM',
      bpm: 60,
      reverbMix: 0.3,
      lyrics: lrcLyrics,
      tracks: [
        {
          config: {
            id: 'lead',
            name: 'Lead',
            role: 'LEAD',
            tractLengthScale: 1.0,
            pan: 0,
            color: '#ff2e93',
            baseTenseness: 0.65,
            gain: 1.0,
            muted: false,
            solo: false,
          },
          notes: [
            { startBeat: 0, durationBeats: 1, midiNote: 60 },
            { startBeat: 2, durationBeats: 1, midiNote: 62 },
            { startBeat: 6, durationBeats: 0.8, midiNote: 64 },
            { startBeat: 7, durationBeats: 0.8, midiNote: 65 },
            { startBeat: 8, durationBeats: 0.8, midiNote: 67 },
            { startBeat: 9, durationBeats: 0.8, midiNote: 67 },
            { startBeat: 10, durationBeats: 0.8, midiNote: 65 },
            { startBeat: 12, durationBeats: 0.8, midiNote: 64 },
            { startBeat: 13, durationBeats: 0.8, midiNote: 62 },
            { startBeat: 18, durationBeats: 1.0, midiNote: 60 },
          ],
        },
      ],
    };

    const score = compileChoirScore(testSong, 60, lrcLyrics, 48000, 'en');
    const vowelSpans = score.tracks[0].spans.filter(
      (s) => !s.isOnset && !s.isCoda && s.phoneme !== 'SIL',
    );
    // Intro notes hum UW
    expect(vowelSpans[0].phoneme).toBe('UW');
    expect(vowelSpans[1].phoneme).toBe('UW');
    // Line 1 words appear starting at 6s
    expect(score.lyricEvents[0].word).toBe('Sing');
    expect(score.lyricEvents[0].startSample).toBe(6 * 48000);
    // Line 2 re-syncs at 12s even though Line 1 had an extra accompaniment note at 10s
    const downEvent = score.lyricEvents.find((e) => e.word === 'Down');
    expect(downEvent).toBeDefined();
    expect(downEvent!.startSample).toBe(12 * 48000);
    expect(downEvent!.phraseIndex).toBe(1);
    // Outro note at 18s hums UW and is excluded from lyricEvents
    expect(vowelSpans[vowelSpans.length - 1].phoneme).toBe('UW');
    expect(score.lyricEvents[score.lyricEvents.length - 1].word).toBe('the');
  });

  it('harmonizes multi-track Band MIDI with Bass + polyphonic Guitar + named Melody into 4 aligned SATB voices', () => {
    const midi = new Midi();
    midi.header.setTempo(100);
    const ppq = midi.header.ppq;

    // Bass track: D2, B1, A1, G1 spanning beats 8..20 (each lasting 3 beats, repeated so >= 8 notes)
    const bassTrack = midi.addTrack();
    bassTrack.name = 'Bass';
    bassTrack.channel = 2;
    const roots = [38, 35, 33, 31];
    for (let bar = 0; bar < 4; bar++) {
      for (let rep = 0; rep < 2; rep++) {
        bassTrack.addNote({
          midi: roots[bar],
          ticks: Math.round((8 + bar * 3 + rep * 1.5) * ppq),
          durationTicks: Math.round(1.4 * ppq),
          velocity: 0.85,
        });
      }
    }

    // Polyphonic Guitar track (polyCount >= 6): D, Bm, A, G triads starting at beat 8
    const guitarTrack = midi.addTrack();
    guitarTrack.name = 'Acoustic Guitar';
    guitarTrack.channel = 4;
    const chords = [
      [50, 54, 57],
      [47, 50, 54],
      [45, 49, 52],
      [43, 47, 50],
    ];
    for (let bar = 0; bar < 4; bar++) {
      for (const pitch of chords[bar]) {
        guitarTrack.addNote({
          midi: pitch,
          ticks: Math.round((8 + bar * 3) * ppq),
          durationTicks: Math.round(2.8 * ppq),
          velocity: 0.7,
        });
      }
    }

    // Named Melody track (12 notes starting at beat 8 -> triggers leading silence trim)
    const melodyTrack = midi.addTrack();
    melodyTrack.name = 'Melody';
    melodyTrack.channel = 7;
    const melodyPitches = [66, 66, 69, 62, 62, 66, 64, 69, 64, 62, 67, 71];
    for (let i = 0; i < melodyPitches.length; i++) {
      melodyTrack.addNote({
        midi: melodyPitches[i],
        ticks: Math.round((8 + i) * ppq),
        durationTicks: Math.round(0.9 * ppq),
        velocity: 0.9,
      });
    }

    const raw = midi.toArray();
    const buf = new ArrayBuffer(raw.byteLength);
    new Uint8Array(buf).set(raw);
    const song = importMidiToChoirSong(buf, 'Band_Arrangement_Test.mid', 'Sing bright high sky');

    expect(song.subtitle).toContain('Harmonized Choir');
    expect(song.tracks).toHaveLength(4);
    expect(song.tracks.map((t) => t.config.name)).toEqual(['Bass', 'Baritone', 'Tenor', 'Lead']);

    // Leading 8 beats of silence trimmed to beat 0 and all 4 voices share identical homophonic timing
    const leadNotes = song.tracks[3].notes;
    expect(leadNotes).toHaveLength(12);
    expect(leadNotes[0].startBeat).toBe(0);

    for (let i = 0; i < leadNotes.length; i++) {
      const bass = song.tracks[0].notes[i];
      const bari = song.tracks[1].notes[i];
      const tenor = song.tracks[2].notes[i];
      const lead = leadNotes[i];
      expect(bass.startBeat).toBeCloseTo(lead.startBeat, 5);
      expect(bari.startBeat).toBeCloseTo(lead.startBeat, 5);
      expect(tenor.startBeat).toBeCloseTo(lead.startBeat, 5);
      expect(bass.durationBeats).toBeCloseTo(lead.durationBeats, 5);
      expect(bass.midiNote).toBeGreaterThanOrEqual(31);
      expect(bass.midiNote).toBeLessThanOrEqual(43);
      expect(bass.midiNote).toBeLessThanOrEqual(bari.midiNote);
      expect(bari.midiNote).toBeLessThanOrEqual(tenor.midiNote);
      expect(tenor.midiNote).toBeLessThanOrEqual(lead.midiNote);
    }

    // Bass pitch classes match D, B, A, G root progression per 3-note group
    expect(song.tracks[0].notes[0].midiNote % 12).toBe(2); // D
    expect(song.tracks[0].notes[3].midiNote % 12).toBe(11); // B
    expect(song.tracks[0].notes[6].midiNote % 12).toBe(9); // A
    expect(song.tracks[0].notes[9].midiNote % 12).toBe(7); // G
  });

  it('linearly time-warps LRC timestamps to absorb intro trim and tempo drift on full-length songs', () => {
    // 5-line LRC starting at +6s with 3% slower spacing (6.18s per line vs 6.00s per line in MIDI)
    const warpedLrc = `[00:06.00] Bright morn-ing shines
[00:12.18] Clear riv-ers flow
[00:18.36] Green val-leys gleam
[00:24.54] Warm breez-es blow
[00:30.72] Home waits for all`;

    const notes = [];
    for (let sec = 0; sec < 30; sec++) {
      notes.push({ startBeat: sec, durationBeats: 0.9, midiNote: 64 + (sec % 4) });
    }

    const song = {
      id: 'midi-warp-test',
      title: 'Time Warp Test',
      subtitle: '1V · 60 BPM',
      bpm: 60,
      reverbMix: 0.3,
      lyrics: warpedLrc,
      tracks: [
        {
          config: {
            id: 'lead',
            name: 'Lead',
            role: 'LEAD',
            tractLengthScale: 0.94,
            pan: 0,
            color: '#ff2e93',
            baseTenseness: 0.65,
            gain: 1.0,
            muted: false,
            solo: false,
          },
          notes,
        },
      ],
    };

    const score = compileChoirScore(song, 60, warpedLrc, 48000, 'en');
    // Line 1 anchors onto Lead start (0s) instead of waiting until 6s
    expect(score.lyricEvents[0].word).toBe('Bright');
    expect(score.lyricEvents[0].startSample).toBe(0);

    // Line 5 ([00:30.72]) warps from >30s back to ~24s in the 30s MIDI!
    const homeEvent = score.lyricEvents.find((e) => e.word === 'Home');
    expect(homeEvent).toBeDefined();
    expect(homeEvent!.startSample / 48000).toBeCloseTo(24.0, 0);
  });

  it('resolves added English diction entries, contractions, and standalone _ melisma hold tokens', () => {
    expect(wordToPhonemes('virginia', 'en').phonemes).toEqual(['V', 'ER', 'JH', 'IH', 'N', 'Y', 'AH']);
    expect(wordToPhonemes('older', 'en').phonemes).toEqual(['OW', 'L', 'D', 'ER']);
    expect(wordToPhonemes('younger', 'en').phonemes).toEqual(['Y', 'AH', 'NG', 'G', 'ER']);
    expect(wordToPhonemes('stranger', 'en').phonemes).toEqual(['S', 'T', 'R', 'EY', 'N', 'JH', 'ER']);
    expect(wordToPhonemes("should've", 'en').phonemes).toEqual(['SH', 'UH', 'D', 'V']);
    expect(syllabifyWord('vir-gin-ia', 0, 0, 'en')).toHaveLength(3);
    expect(syllabifyWord("should've", 0, 0, 'en')).toHaveLength(1);

    const parsed = parseLyricsToSyllables('Moun-tains _ glow', 'en');
    expect(parsed.phrases).toEqual([['Mountains', 'glow']]);
    expect(parsed.syllables).toHaveLength(4);
    expect(parsed.syllables[1].coda).toEqual([]);
    expect(parsed.syllables[2].isMelismaHold).toBe(true);
    expect(parsed.syllables[2].onset).toEqual([]);
    expect(parsed.syllables[2].coda).toEqual(['N', 'Z']);

    const melismaSong = {
      id: 'melisma-hold-test',
      title: 'Melisma Hold Test',
      subtitle: '1V · 60 BPM',
      bpm: 60,
      reverbMix: 0.25,
      lyrics: 'Moun-tains _ glow',
      tracks: [
        {
          config: {
            id: 'lead',
            name: 'Lead',
            role: 'LEAD',
            tractLengthScale: 1.0,
            pan: 0,
            color: '#ff2e93',
            baseTenseness: 0.65,
            gain: 1.0,
            muted: false,
            solo: false,
          },
          notes: [
            { startBeat: 0, durationBeats: 1.0, midiNote: 64 },
            { startBeat: 1, durationBeats: 1.0, midiNote: 66 },
            { startBeat: 2, durationBeats: 1.0, midiNote: 64 },
            { startBeat: 3, durationBeats: 1.0, midiNote: 62 },
          ],
        },
      ],
    };

    const score = compileChoirScore(melismaSong, 60, 'Moun-tains _ glow', 48000, 'en');
    expect(score.lyricEvents.map((e) => e.word)).toEqual(['Mountains', 'glow']);
    expect(score.lyricEvents[0].startSample).toBe(0);
    expect(score.lyricEvents[0].endSample).toBe(3 * 48000);

    // Held note at beat 2..3 (96000..144000) sustains vowel across boundary without re-articulating an onset, then closes N/Z coda
    const atBeat2 = score.tracks[0].spans.find(
      (s) => s.startSample <= 2 * 48000 && s.endSample > 2 * 48000,
    );
    expect(atBeat2).toBeDefined();
    expect(atBeat2!.isOnset).toBe(false);
    expect(score.tracks[0].spans.some((s) => s.isOnset && s.syllable === '_')).toBe(false);
    const beat2Spans = score.tracks[0].spans.filter(
      (s) => s.startSample >= 2 * 48000 && s.endSample <= 3 * 48000 + 2000,
    );
    expect(beat2Spans.some((s) => s.isCoda && s.phoneme === 'Z')).toBe(true);
  });

  it('hyphenateWord inserts readable hyphens idempotently without altering syllable counts', () => {
    expect(hyphenateWord('Virginia', 'en')).toBe('Vir-gin-ia');
    expect(hyphenateWord('almost', 'en')).toBe('al-most');
    expect(hyphenateWord('mountains,', 'en')).toBe('moun-tains,');
    expect(hyphenateWord('radio', 'en')).toBe('ra-di-o');

    for (const [word, lang] of [
      ['blowing', 'en'],
      ['yesterday', 'en'],
      ["miner's", 'en'],
      ['Virginia', 'en'],
      ['stjernelys', 'no'],
      ['kjærlighet', 'no'],
    ] as const) {
      const hyphenated = hyphenateWord(word, lang);
      expect(syllabifyWord(hyphenated, 0, 0, lang).length).toBe(
        syllabifyWord(word, 0, 0, lang).length,
      );
      expect(hyphenateWord(hyphenated, lang)).toBe(hyphenated);
    }
  });

  it('autoFormatLyricsForSong cleans metadata, contracts extra syllables, adds _ melismas, and reports mismatches idempotently', () => {
    const rawLrc = `[ti:Synth Choir]
[ar:Ensemble]
[00:00.00] Bright mountains shine today
[00:06.00] Clear rivers flow far
[00:12.00] That I should have waited long
[00:18.00] Dark valleys bloom bright`;

    const leadNotes = [
      // Line 1 (0..5s): 6 notes
      { startBeat: 0.0, durationBeats: 0.8, midiNote: 64 },
      { startBeat: 1.0, durationBeats: 0.8, midiNote: 66 },
      { startBeat: 2.0, durationBeats: 0.8, midiNote: 64 },
      { startBeat: 3.0, durationBeats: 0.8, midiNote: 62 },
      { startBeat: 4.0, durationBeats: 0.8, midiNote: 64 },
      { startBeat: 5.0, durationBeats: 0.8, midiNote: 66 },
      // Line 2 (6..11s): 6 notes, note 2 long + note 3 short pickup (<0.20 beat)
      { startBeat: 6.0, durationBeats: 0.8, midiNote: 64 },
      { startBeat: 7.0, durationBeats: 0.8, midiNote: 66 },
      { startBeat: 8.0, durationBeats: 0.9, midiNote: 64 },
      { startBeat: 9.0, durationBeats: 0.14, midiNote: 59 },
      { startBeat: 9.5, durationBeats: 0.8, midiNote: 59 },
      { startBeat: 10.5, durationBeats: 1.2, midiNote: 62 },
      // Line 3 (12..17s): 6 notes for "That I should've wait-ed long"
      { startBeat: 12.0, durationBeats: 0.8, midiNote: 62 },
      { startBeat: 13.0, durationBeats: 0.8, midiNote: 64 },
      { startBeat: 14.0, durationBeats: 0.8, midiNote: 66 },
      { startBeat: 15.0, durationBeats: 0.8, midiNote: 64 },
      { startBeat: 16.0, durationBeats: 0.8, midiNote: 62 },
      { startBeat: 17.0, durationBeats: 0.8, midiNote: 64 },
      // Line 4 (18..24s): only 4 notes (note 21 lasts 3 beats so leadEndSec = 24s matches LRC spacing) for 5 syllables -> intentional mismatch
      { startBeat: 18.0, durationBeats: 0.8, midiNote: 62 },
      { startBeat: 19.0, durationBeats: 0.8, midiNote: 64 },
      { startBeat: 20.0, durationBeats: 0.8, midiNote: 62 },
      { startBeat: 21.0, durationBeats: 3.0, midiNote: 60 },
    ];

    const song = {
      id: 'autofit-test',
      title: 'Autofit Test',
      subtitle: '1V · 60 BPM',
      bpm: 60,
      reverbMix: 0.3,
      lyrics: rawLrc,
      tracks: [
        {
          config: {
            id: 'lead',
            name: 'Lead',
            role: 'LEAD',
            tractLengthScale: 1.0,
            pan: 0,
            color: '#ff2e93',
            baseTenseness: 0.65,
            gain: 1.0,
            muted: false,
            solo: false,
          },
          notes: leadNotes,
        },
      ],
    };

    const res = autoFormatLyricsForSong(rawLrc, song, 60, 'en');
    expect(res.changed).toBe(true);
    expect(res.formatted).not.toContain('[ti:');
    expect(res.formatted).toContain('Bright moun-tains shine to-day');
    expect(res.formatted).toContain('Clear ri-vers _ flow far');
    expect(res.formatted).toContain("That I should've wai-ted long");

    expect(res.report.isTimedLrc).toBe(true);
    expect(res.report.totalLines).toBe(4);
    expect(res.report.matchedLines).toBe(3);
    expect(res.report.mismatches).toEqual([{ lineNumber: 4, syllables: 5, notes: 4 }]);

    // Idempotent on second pass
    const second = autoFormatLyricsForSong(res.formatted, song, 60, 'en');
    expect(second.changed).toBe(false);
    expect(second.formatted).toBe(res.formatted);
  });

  it('transforms choir arrangements cleanly into Unison, Diatonic Thirds, Open Fifths, and Multi-Octaves', () => {
    const loch = DEMO_SONGS.find((s) => s.id === 'loch-lomond')!;
    expect(applyHarmonyMode(loch, 'original')).toBe(loch);

    const gMajorScale = detectSongDiatonicScale(loch);
    // G Major pitch classes: G(7), A(9), B(11), C(0), D(2), E(4), F#(6)
    expect(gMajorScale).toEqual([0, 2, 4, 6, 7, 9, 11]);
    expect(transposeDiatonicSteps(67, -2, gMajorScale)).toBe(64); // G4 -> E4 (minor 3rd in G Major)
    expect(transposeDiatonicSteps(64, -2, gMajorScale)).toBe(60); // E4 -> C4 (major 3rd in G Major)

    // Unison: every voice sings identical Lead notes and rhythm
    const unison = applyHarmonyMode(loch, 'unison');
    const leadNotes = unison.tracks[unison.tracks.length - 1].notes;
    for (const tr of unison.tracks) {
      expect(tr.notes).toHaveLength(leadNotes.length);
      for (let i = 0; i < leadNotes.length; i++) {
        expect(tr.notes[i].midiNote).toBe(leadNotes[i].midiNote);
        expect(tr.notes[i].startBeat).toBe(leadNotes[i].startBeat);
      }
    }

    // Thirds: Tenor sings a diatonic 3rd below Lead (3 or 4 semitones) strictly inside G Major
    const thirds = applyHarmonyMode(loch, 'thirds');
    const gMajorSet = new Set(gMajorScale);
    const tIdx = thirds.tracks.length - 2;
    for (let i = 0; i < leadNotes.length; i++) {
      const lMidi = thirds.tracks[thirds.tracks.length - 1].notes[i].midiNote;
      const tMidi = thirds.tracks[tIdx].notes[i].midiNote;
      const bMidi = thirds.tracks[0].notes[i].midiNote;
      expect(lMidi - tMidi).toBeGreaterThanOrEqual(3);
      expect(lMidi - tMidi).toBeLessThanOrEqual(4);
      expect(gMajorSet.has(((tMidi % 12) + 12) % 12)).toBe(true);
      expect(bMidi).toBeGreaterThanOrEqual(31);
      expect(bMidi).toBeLessThanOrEqual(46);
    }

    // Fifths: Tenor sits at Lead - 5 (perfect 5th above lower-octave root), Bass on melody pitch class in 31..46
    const fifths = applyHarmonyMode(loch, 'fifths');
    for (let i = 0; i < leadNotes.length; i++) {
      const lMidi = fifths.tracks[fifths.tracks.length - 1].notes[i].midiNote;
      const tMidi = fifths.tracks[tIdx].notes[i].midiNote;
      const bMidi = fifths.tracks[0].notes[i].midiNote;
      expect(lMidi - tMidi).toBe(5);
      expect(((bMidi % 12) + 12) % 12).toBe(((lMidi % 12) + 12) % 12);
      expect(bMidi).toBeGreaterThanOrEqual(31);
      expect(bMidi).toBeLessThanOrEqual(46);
    }

    // Octaves: every voice matches Lead pitch class, with Bass 1-2 octaves below in 31..46
    const octaves = applyHarmonyMode(loch, 'octaves');
    for (const tr of octaves.tracks) {
      for (let i = 0; i < leadNotes.length; i++) {
        const lMidi = octaves.tracks[octaves.tracks.length - 1].notes[i].midiNote;
        expect(((tr.notes[i].midiNote % 12) + 12) % 12).toBe(((lMidi % 12) + 12) % 12);
      }
    }
    for (const bNote of octaves.tracks[0].notes) {
      expect(bNote.midiNote).toBeGreaterThanOrEqual(31);
      expect(bNote.midiNote).toBeLessThanOrEqual(46);
    }
  });

  it('supports continuous Drone mode, Choir Ensemble Presets, and Vocalise modes (Ooh/Aah/Hmm/Backing Ooh)', () => {
    const loch = DEMO_SONGS.find((s) => s.id === 'loch-lomond')!;
    const keyInfo = detectSongKey(loch);
    expect(keyInfo.tonicPc).toBe(7); // G Major

    // Drone mode: Bass holds unbroken tonic G1 (MIDI 31) drone across the song while Lead keeps original melody
    const droneSong = applyHarmonyMode(loch, 'drone');
    expect(droneSong.tracks[0].drone).toBe(true);
    expect(droneSong.tracks[0].notes.every((n) => n.midiNote === 31)).toBe(true);
    expect(droneSong.tracks[0].notes.slice(1).every((n) => n.melisma === true)).toBe(true);
    expect(droneSong.tracks[droneSong.tracks.length - 1].notes).toEqual(
      loch.tracks[loch.tracks.length - 1].notes,
    );

    const droneScore = compileChoirScore(droneSong, loch.bpm, loch.lyrics, 48000, 'en');
    const bassSpans = droneScore.tracks[0].spans.filter((s) => s.phoneme !== 'SIL');
    expect(bassSpans.length).toBeGreaterThan(0);
    expect(bassSpans.every((s) => s.phoneme === 'UW' && !s.isOnset && !s.isCoda)).toBe(true);

    // Choir Presets: deterministic from baseline across all 5 presets
    const std = buildChoirPresetState(loch, 'standard');
    const male = buildChoirPresetState(loch, 'male');
    const cathedral = buildChoirPresetState(loch, 'cathedral');
    const bright = buildChoirPresetState(loch, 'bright');
    const whisper = buildChoirPresetState(loch, 'whisper');

    expect(std.globalPitchSemitones).toBe(0);
    expect(std.reverbMix).toBe(loch.reverbMix);
    expect(male.globalPitchSemitones).toBe(-3);
    expect(male.genderShift).toBeGreaterThan(0);
    expect(male.voiceConfigs[0].tractLengthScale).toBeGreaterThanOrEqual(1.32);
    expect(cathedral.reverbMix).toBeCloseTo(0.68, 2);
    expect(bright.globalPitchSemitones).toBe(4);
    expect(bright.genderShift).toBeLessThan(0);
    expect(whisper.voiceConfigs.every((v) => v.baseTenseness === 0.22)).toBe(true);
    expect(buildChoirPresetState(loch, 'male')).toEqual(male);

    // Vocalise modes: Ooh, Aah, Hmm, and Backing Ooh
    const oohScore = compileChoirScore(loch, loch.bpm, loch.lyrics, 48000, 'en', 'ooh');
    expect(oohScore.lyricEvents).toHaveLength(0);
    expect(
      oohScore.tracks[oohScore.tracks.length - 1].spans
        .filter((s) => s.phoneme !== 'SIL')
        .every((s) => s.phoneme === 'UW' && !s.isOnset),
    ).toBe(true);

    const aahScore = compileChoirScore(loch, loch.bpm, loch.lyrics, 48000, 'en', 'aah');
    expect(
      aahScore.tracks[0].spans
        .filter((s) => s.phoneme !== 'SIL')
        .every((s) => s.phoneme === 'AA' && !s.isOnset),
    ).toBe(true);

    const hmmScore = compileChoirScore(loch, loch.bpm, loch.lyrics, 48000, 'en', 'hmm');
    expect(
      hmmScore.tracks[0].spans
        .filter((s) => s.phoneme !== 'SIL')
        .every((s) => s.phoneme === 'M' && !s.isOnset),
    ).toBe(true);

    const backingOohScore = compileChoirScore(loch, loch.bpm, loch.lyrics, 48000, 'en', 'backing-ooh');
    expect(
      backingOohScore.tracks[0].spans
        .filter((s) => s.phoneme !== 'SIL')
        .every((s) => s.phoneme === 'UW' && !s.isOnset && !s.isCoda),
    ).toBe(true);
    expect(backingOohScore.lyricEvents.length).toBeGreaterThan(20);
    expect(
      backingOohScore.tracks[backingOohScore.tracks.length - 1].spans.some((s) => s.isOnset),
    ).toBe(true);
  });

  it('keeps UI option labels in English and supports Canon, Key Flip, Spaces, Styles, and Surprise combos', () => {
    const forbiddenNorwegian = ['Mannekor', 'Katedral', 'Lyst kor', 'Hviskende'];
    const allLabels = [
      ...CHOIR_PRESET_OPTIONS.map((o) => o.label),
      ...SPACE_PRESET_OPTIONS.map((o) => o.label),
      ...STYLE_PRESET_OPTIONS.map((o) => o.label),
      ...HARMONY_MODE_OPTIONS.map((o) => o.label),
    ];
    for (const label of allLabels) {
      expect(forbiddenNorwegian).not.toContain(label);
      expect(/[æøåÆØÅ]/.test(label)).toBe(false);
    }

    expect(CHOIR_PRESET_OPTIONS).toHaveLength(9);
    expect(SPACE_PRESET_OPTIONS).toHaveLength(5);
    expect(STYLE_PRESET_OPTIONS).toHaveLength(6);
    expect(HARMONY_MODE_OPTIONS).toHaveLength(9);
    expect(SURPRISE_COMBOS).toHaveLength(8);

    const loch = DEMO_SONGS.find((s) => s.id === 'loch-lomond')!;
    const keyInfo = detectSongKey(loch);
    expect(keyInfo.tonicPc).toBe(7);
    expect(keyInfo.isMinor).toBe(false);

    // Key Flip: G Major -> G Minor (B->Bb, E->Eb, F#->F)
    const flipped = applyHarmonyMode(loch, 'key-flip');
    const origLead = loch.tracks[loch.tracks.length - 1].notes;
    const flippedLead = flipped.tracks[flipped.tracks.length - 1].notes;
    const majorCharacteristicCount = origLead.filter((n) => {
      const rel = (((Math.round(n.midiNote) - 7) % 12) + 12) % 12;
      return rel === 4 || rel === 9 || rel === 11;
    }).length;
    expect(majorCharacteristicCount).toBeGreaterThan(0);
    for (let i = 0; i < origLead.length; i++) {
      const rel = (((Math.round(origLead[i].midiNote) - 7) % 12) + 12) % 12;
      const expectedShift = rel === 4 || rel === 9 || rel === 11 ? -1 : 0;
      expect(flippedLead[i].midiNote).toBe(origLead[i].midiNote + expectedShift);
    }

    // Flipping back Minor -> Major restores original Lead pitches
    expect(detectSongKey(flipped).isMinor).toBe(true);
    const flippedBack = applyHarmonyMode(flipped, 'key-flip');
    for (let i = 0; i < origLead.length; i++) {
      expect(flippedBack.tracks[flippedBack.tracks.length - 1].notes[i].midiNote).toBe(
        origLead[i].midiNote,
      );
    }

    // Canon: Bass drones through lastLead + 4, Lead unshifted, Tenor +2, Baritone +4
    const canon = applyHarmonyMode(loch, 'canon');
    const sortedOrigLead = [...origLead].sort((a, b) => a.startBeat - b.startBeat);
    const lastOrigLead = sortedOrigLead[sortedOrigLead.length - 1];
    const origEndBeat = lastOrigLead.startBeat + Math.max(0.5, lastOrigLead.durationBeats);
    const canonBassLast = canon.tracks[0].notes[canon.tracks[0].notes.length - 1];
    expect(canon.tracks[0].drone).toBe(true);
    expect(canonBassLast.startBeat + canonBassLast.durationBeats).toBeCloseTo(origEndBeat + 4, 1);

    const N = canon.tracks.length;
    expect(canon.tracks[N - 1].canonDelayBeats).toBe(0);
    expect(canon.tracks[N - 2].canonDelayBeats).toBe(2);
    expect(canon.tracks[N - 2].notes[0].startBeat).toBe(origLead[0].startBeat + 2);
    if (N >= 4) {
      expect(canon.tracks[N - 3].canonDelayBeats).toBe(4);
      expect(canon.tracks[N - 3].notes[0].startBeat).toBe(origLead[0].startBeat + 4);
    }

    const canonScore = compileChoirScore(canon, loch.bpm, loch.lyrics, 48000, 'en');
    expect(canonScore.tracks.length).toBe(loch.tracks.length);

    // Groove mode: genre-tailored rhythmic bassing + offbeat accompaniment with Lead untouched
    const daisy = DEMO_SONGS.find((s) => s.id === 'daisy-bell')!;
    expect(resolveGrooveStyle(daisy)).toBe('waltz');
    const daisyGroove = applyHarmonyMode(daisy, 'groove');
    expect(daisyGroove.tracks[0].vocalPattern).toBe('bom');
    expect(daisyGroove.tracks[1].vocalPattern).toBe('ba da');
    expect(daisyGroove.tracks[2].vocalPattern).toBe('pa da');
    expect(daisyGroove.tracks[3].notes).toEqual(daisy.tracks[3].notes);
    const daisyGrooveScore = compileChoirScore(daisyGroove, daisy.bpm, daisy.lyrics, 48000, 'en');
    expect(daisyGrooveScore.tracks).toHaveLength(daisy.tracks.length);

    const battle = DEMO_SONGS.find((s) => s.id === 'battle-hymn-of-the-republic')!;
    expect(resolveGrooveStyle(battle)).toBe('march');
    const battleGroove = applyHarmonyMode(battle, 'groove');
    expect(compileChoirScore(battleGroove).tracks).toHaveLength(battle.tracks.length);

    const silent = DEMO_SONGS.find((s) => s.id === 'silent-night')!;
    expect(resolveGrooveStyle(silent)).toBe('ballad');
    const silentGroove = applyHarmonyMode(silent, 'groove');
    expect(silentGroove.tracks[0].vocalPattern).toBe('dum oom');
    expect(silentGroove.tracks[2].vocalPattern).toBe('oom');
    expect(compileChoirScore(silentGroove).tracks).toHaveLength(silent.tracks.length);

    expect(resolveGrooveStyle(DEMO_SONGS.find((s) => s.id === 'wild-rover')!)).toBe('polka');
    expect(resolveGrooveStyle(DEMO_SONGS.find((s) => s.id === 'leave-her-johnny')!)).toBe('shanty');

    // Every preset & combo resolves deterministically to valid options
    for (const opt of CHOIR_PRESET_OPTIONS) {
      const state = buildChoirPresetState(loch, opt.id);
      expect(state.voiceConfigs).toHaveLength(loch.tracks.length);
      expect(SPACE_PRESET_OPTIONS.some((s) => s.id === state.spacePreset)).toBe(true);
      expect(STYLE_PRESET_OPTIONS.some((s) => s.id === state.stylePreset)).toBe(true);
    }
    const redArmyState = buildChoirPresetState(loch, 'red-army');
    expect(redArmyState.language).toBe('ru');
    expect(redArmyState.outfitTheme).toBe('red-army');
    expect(redArmyState.globalPitchSemitones).toBe(-2);
    for (const opt of SPACE_PRESET_OPTIONS) {
      const p = getSpacePresetParams(opt.id);
      expect(p.reverbMix).toBeGreaterThan(0);
      expect(p.reverbDecay).toBeGreaterThan(0.4);
    }
    for (const opt of STYLE_PRESET_OPTIONS) {
      const p = getStylePresetParams(opt.id);
      expect(p.pitchGlideSpeed).toBeGreaterThanOrEqual(12);
    }
    for (const combo of SURPRISE_COMBOS) {
      expect(CHOIR_PRESET_OPTIONS.some((o) => o.id === combo.preset)).toBe(true);
      expect(HARMONY_MODE_OPTIONS.some((o) => o.id === combo.harmony)).toBe(true);
      expect(SPACE_PRESET_OPTIONS.some((o) => o.id === combo.space)).toBe(true);
      expect(STYLE_PRESET_OPTIONS.some((o) => o.id === combo.style)).toBe(true);
    }
  });

  it('resolves enriched English folk & Country Roads words directly from dictionary', () => {
    const keyWords = [
      'amazing',
      'bonny',
      'banks',
      'kilgary',
      'pistols',
      'tears',
      'shoes',
      'used',
      'sighed',
      "miner's",
    ];
    for (const w of keyWords) {
      const res = wordToPhonemes(w, 'en');
      expect(res.source).toBe('dict');
      expect(res.phonemes.length).toBeGreaterThan(0);
      for (const ph of res.phonemes) {
        expect(VALID_PHONEMES.has(ph)).toBe(true);
      }
    }
  });

  it('preserves authentic G Major Bethany cathedral melody, reharmonization, and Plagal Amen for Nearer, My God, to Thee', () => {
    const song = DEMO_SONGS.find((s) => s.id === 'nearer-my-god-to-thee');
    expect(song).toBeDefined();
    expect(song!.tracks).toHaveLength(5);
    expect(song!.tracks.map((t) => t.config.role)).toEqual(['SUB', 'BASS', 'BARI', 'TENOR', 'LEAD']);
    expect(song!.defaultLanguage).toBe('en');
    expect(song!.bpm).toBe(84);
    expect(song!.reverbMix).toBe(0.56);

    const [sub, bass, bari, tenor, leadTrack] = song!.tracks;
    const lead = leadTrack.notes;
    expect(lead).toHaveLength(90);
    expect(lead.filter((n) => !n.melisma)).toHaveLength(86);

    const melismaIndices = lead
      .map((n, i) => (n.melisma ? i : -1))
      .filter((i) => i >= 0);
    expect(melismaIndices).toEqual([17, 40, 61, 84]);

    const verseLead = [
      59, 57, 55, 55, 52, 52, 50, 55, 59, 57,
      59, 57, 55, 55, 52, 52, 50, 55, 54, 57, 55,
      62, 64, 62, 62, 59, 62, 62, 64, 62, 62, 59, 57,
      59, 57, 55, 55, 52, 52, 50, 55, 54, 57, 55,
    ];
    expect(lead.map((n) => n.midiNote)).toEqual([...verseLead, ...verseLead, 55, 55]);

    const lastLead = lead[lead.length - 1];
    expect(lastLead.startBeat + lastLead.durationBeats).toBe(136);
    expect(Math.min(...lead.map((n) => n.midiNote))).toBe(50);
    expect(Math.max(...lead.map((n) => n.midiNote))).toBe(64);
    expect(Math.min(...sub.notes.map((n) => n.midiNote))).toBe(31);

    // Verse 5 reharmonization preserves identical Lead while enriching lower voices
    let subDiffs = 0;
    let innerDiffs = 0;
    for (let i = 0; i < 44; i++) {
      expect(lead[i].midiNote).toBe(lead[i + 44].midiNote);
      if (sub.notes[i].midiNote !== sub.notes[i + 44].midiNote) subDiffs++;
      if (
        tenor.notes[i].midiNote !== tenor.notes[i + 44].midiNote ||
        bari.notes[i].midiNote !== bari.notes[i + 44].midiNote
      ) {
        innerDiffs++;
      }
    }
    expect(subDiffs).toBeGreaterThanOrEqual(10);
    expect(innerDiffs).toBeGreaterThanOrEqual(10);

    // Strict monotonic 5-voice ordering & 100% diatonic G Major pitch classes
    const gMajorPcs = new Set([7, 9, 11, 0, 2, 4, 6]);
    for (let i = 0; i < lead.length; i++) {
      const chord = [
        sub.notes[i].midiNote,
        bass.notes[i].midiNote,
        bari.notes[i].midiNote,
        tenor.notes[i].midiNote,
        lead[i].midiNote,
      ];
      expect(chord[0]).toBeLessThan(chord[1]);
      expect(chord[1]).toBeLessThan(chord[2]);
      expect(chord[2]).toBeLessThan(chord[3]);
      expect(chord[3]).toBeLessThanOrEqual(chord[4]);
      for (const midi of chord) {
        expect(gMajorPcs.has(midi % 12)).toBe(true);
      }
    }

    // Final Plagal Amen (IV -> I: C -> G, 4.0 + 4.0 beats)
    expect(lead[88].durationBeats).toBe(4);
    expect(lead[89].durationBeats).toBe(4);
    expect(song!.tracks.map((t) => t.notes[88].midiNote)).toEqual([36, 43, 48, 52, 55]);
    expect(song!.tracks.map((t) => t.notes[89].midiNote)).toEqual([31, 43, 47, 50, 55]);

    const keyInfo = detectSongKey(song!);
    expect(keyInfo.tonicPc).toBe(7);
    expect(keyInfo.isMinor).toBe(false);
    expect(resolveGrooveStyle(song!)).toBe('ballad');

    // Hymn diction dictionary coverage (EN & NO)
    expect(wordToPhonemes('nearer', 'en')).toEqual({
      phonemes: ['N', 'IH', 'R', 'ER'],
      source: 'dict',
    });
    expect(wordToPhonemes("e'en", 'en')).toEqual({
      phonemes: ['IY', 'N'],
      source: 'dict',
    });
    expect(wordToPhonemes('raiseth', 'en')).toEqual({
      phonemes: ['R', 'EY', 'Z', 'AH', 'TH'],
      source: 'dict',
    });
    expect(wordToPhonemes('nærmere', 'no')).toEqual({
      phonemes: ['N', 'AE', 'RR', 'M', 'SCH', 'RR', 'SCH'],
      source: 'dict',
    });
    expect(wordToPhonemes('gud', 'no')).toEqual({
      phonemes: ['G', 'UU', 'D'],
      source: 'dict',
    });
    expect(wordToPhonemes('dog', 'no')).toEqual({
      phonemes: ['D', 'AO', 'G'],
      source: 'dict',
    });
    expect(wordToPhonemes('amen', 'no')).toEqual({
      phonemes: ['AA', 'M', 'EH', 'N'],
      source: 'dict',
    });

    // Compiles cleanly in EN, NO, Key Flip, and Groove modes
    expect(compileChoirScore(song!, song!.bpm, song!.lyrics, 48000, 'en').tracks).toHaveLength(5);
    expect(compileChoirScore(song!, song!.bpm, song!.norwegianLyrics, 48000, 'no').tracks).toHaveLength(5);
    expect(compileChoirScore(applyHarmonyMode(song!, 'key-flip')).tracks).toHaveLength(5);
    expect(compileChoirScore(applyHarmonyMode(song!, 'groove')).tracks).toHaveLength(5);
  });

  it('preserves authentic D Major Weyse melody, melismas, and cathedral harmony for Alltid freidig når du går', () => {
    const song = DEMO_SONGS.find((s) => s.id === 'alltid-freidig');
    expect(song).toBeDefined();
    expect(song!.tracks).toHaveLength(5);
    expect(song!.tracks.map((t) => t.config.role)).toEqual(['SUB', 'BASS', 'BARI', 'TENOR', 'LEAD']);
    expect(song!.defaultLanguage).toBe('no');
    expect(song!.bpm).toBe(74);
    expect(song!.reverbMix).toBe(0.56);

    const [sub, bass, bari, tenor, leadTrack] = song!.tracks;
    const lead = leadTrack.notes;
    expect(lead).toHaveLength(90);
    expect(lead.filter((n) => !n.melisma)).toHaveLength(78);

    const melismaIndices = lead
      .map((n, i) => (n.melisma ? i : -1))
      .filter((i) => i >= 0);
    expect(melismaIndices).toEqual([9, 22, 24, 28, 39, 52, 54, 58, 69, 82, 84, 88]);

    const verseLead = [
      57, 57, 55, 54, 52, 55, 54,
      57, 59, 61, 62, 61, 59, 57,
      52, 54, 55, 54, 59, 57, 62,
      62, 61, 59, 57, 57, 55, 54, 52, 50,
    ];
    expect(lead.map((n) => n.midiNote)).toEqual([...verseLead, ...verseLead, ...verseLead]);

    const lastLead = lead[lead.length - 1];
    expect(lastLead.startBeat + lastLead.durationBeats).toBe(98);
    expect(lastLead.durationBeats).toBe(4);
    expect(Math.min(...lead.map((n) => n.midiNote))).toBe(50);
    expect(Math.max(...lead.map((n) => n.midiNote))).toBe(62);
    expect(Math.min(...sub.notes.map((n) => n.midiNote))).toBe(31);

    // Monotonic 5-voice ordering across all 90 chord events
    for (let i = 0; i < lead.length; i++) {
      expect(sub.notes[i].midiNote).toBeGreaterThanOrEqual(31);
      expect(sub.notes[i].midiNote).toBeLessThanOrEqual(bass.notes[i].midiNote);
      expect(bass.notes[i].midiNote).toBeLessThanOrEqual(bari.notes[i].midiNote);
      expect(bari.notes[i].midiNote).toBeLessThanOrEqual(tenor.notes[i].midiNote);
      expect(tenor.notes[i].midiNote).toBeLessThanOrEqual(lead[i].midiNote);
      expect(sub.notes[i].midiNote).toBeLessThan(lead[i].midiNote);
    }

    // Verse 3 reharmonization preserves Lead while enriching lower voices
    let lowerDiffs = 0;
    for (let i = 0; i < 30; i++) {
      expect(lead[i].midiNote).toBe(lead[i + 60].midiNote);
      if (
        sub.notes[i].midiNote !== sub.notes[i + 60].midiNote ||
        bari.notes[i].midiNote !== bari.notes[i + 60].midiNote ||
        tenor.notes[i].midiNote !== tenor.notes[i + 60].midiNote
      ) {
        lowerDiffs++;
      }
    }
    expect(lowerDiffs).toBeGreaterThanOrEqual(6);

    const keyInfo = detectSongKey(song!);
    expect(keyInfo.tonicPc).toBe(2);
    expect(keyInfo.isMinor).toBe(false);
    expect(resolveGrooveStyle(song!)).toBe('ballad');

    // Hymn diction dictionary coverage (NO & EN)
    expect(wordToPhonemes('freidig', 'no')).toEqual({
      phonemes: ['F', 'RR', 'EI', 'D', 'IY'],
      source: 'dict',
    });
    expect(wordToPhonemes('gyse', 'no')).toEqual({
      phonemes: ['G', 'YY', 'S', 'SCH'],
      source: 'dict',
    });
    expect(wordToPhonemes('gjelder', 'no')).toEqual({
      phonemes: ['Y', 'EH', 'LL', 'SCH', 'RR'],
      source: 'dict',
    });
    expect(wordToPhonemes('fadervår', 'no')).toEqual({
      phonemes: ['F', 'AA', 'D', 'SCH', 'RR', 'V', 'OA', 'RR'],
      source: 'dict',
    });
    expect(wordToPhonemes('knoweth', 'en').source).toBe('dict');
    expect(wordToPhonemes('showeth', 'en').source).toBe('dict');

    // Compiles cleanly in NO, EN, Key Flip, and Groove modes
    expect(compileChoirScore(song!, song!.bpm, song!.norwegianLyrics, 48000, 'no').tracks).toHaveLength(5);
    expect(compileChoirScore(song!, song!.bpm, song!.lyrics, 48000, 'en').tracks).toHaveLength(5);
    expect(compileChoirScore(applyHarmonyMode(song!, 'key-flip')).tracks).toHaveLength(5);
    expect(compileChoirScore(applyHarmonyMode(song!, 'groove')).tracks).toHaveLength(5);
  });
});
