import {
  CompiledChoirScore,
  CompiledVoiceTrack,
  DEFAULT_SAMPLE_RATE,
  LanguageCode,
  LyricWordEvent,
  PhonemeCode,
  PhonemeSpan,
  VoiceConfig,
  clamp,
  cloneTarget,
  createDefaultTarget,
} from '../dsp/types';
import { PHONEME_TABLE, buildTargetForPhoneme } from './PhonemeTable';
import { Syllable, parseLyricsToSyllables } from './g2p';

const UNSTRESSED_WORDS = new Set([
  'the', 'a', 'an', 'of', 'in', 'to', 'for', 'and', 'or', 'at', 'by', 'on',
  'og', 'i', 'på', 'til', 'av', 'om', 'en', 'et', 'ei', 'det', 'den', 'de', 'er', 'som', 'med',
]);

export interface NoteEvent {
  startBeat: number;
  durationBeats: number;
  midiNote: number;
  melisma?: boolean;
}

export interface VoiceTrackDefinition {
  config: VoiceConfig;
  notes: NoteEvent[];
}

export interface ChoirSong {
  id: string;
  title: string;
  subtitle: string;
  bpm: number;
  reverbMix: number;
  defaultLanguage?: LanguageCode;
  lyrics: string;
  norwegianLyrics?: string;
  tracks: VoiceTrackDefinition[];
}

export function midiToHz(midi: number): number {
  return 440.0 * Math.pow(2.0, (midi - 69.0) / 12.0);
}

export function midiToNoteName(midi: number): string {
  if (!midi || midi <= 0) return '—';
  const names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const rounded = Math.round(midi);
  const octave = Math.floor(rounded / 12) - 1;
  return `${names[((rounded % 12) + 12) % 12]}${octave}`;
}

function deterministicRand(seed: number): () => number {
  let state = (seed >>> 0) || 1;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
}

function phonemeDurationSec(ph: PhonemeCode, isOnset: boolean): number {
  const cat = PHONEME_TABLE[ph]?.category;
  if (ph === 'S' || ph === 'SH' || ph === 'KJ') return isOnset ? 0.078 : 0.058;
  if (ph === 'Z' || ph === 'ZH') return isOnset ? 0.056 : 0.048;
  if (ph === 'F' || ph === 'TH') return isOnset ? 0.060 : 0.052;
  if (ph === 'RR') return isOnset ? 0.058 : 0.052;
  if (ph === 'HH') return 0.056;
  if (cat === 'fricative') return isOnset ? 0.052 : 0.048;
  if (cat === 'stop') return isOnset ? 0.060 : 0.050;
  if (cat === 'affricate') return 0.068;
  return isOnset ? 0.058 : 0.054;
}

function emitConsonantSpans(
  spans: PhonemeSpan[],
  startSample: number,
  durSamples: number,
  ph: PhonemeCode,
  pitchHz: number,
  coarticulateVowel: PhonemeCode,
  syll: Syllable,
  midiNote: number,
  isOnset: boolean,
  isCoda: boolean,
  sampleRate: number,
  gainScale = 1.0,
): void {
  const built = buildTargetForPhoneme(ph, pitchHz, coarticulateVowel);
  const cat = PHONEME_TABLE[ph]?.category;

  if (ph === 'RR' && durSamples >= Math.round(0.030 * sampleRate)) {
    const phases: Array<[number, number, number]> =
      isOnset && syll.isWordStart && durSamples >= Math.round(0.068 * sampleRate)
        ? (() => {
            const tap1 = Math.round(0.018 * sampleRate);
            const open1 = Math.round(0.020 * sampleRate);
            const tap2 = Math.round(0.018 * sampleRate);
            const open2 = Math.max(1, durSamples - tap1 - open1 - tap2);
            return [
              [tap1, 0.08, 0.08],
              [open1, 0.72, 0.96],
              [tap2, 0.08, 0.08],
              [open2, 0.78, 0.98],
            ];
          })()
        : (() => {
            const tapDur = Math.round(0.019 * sampleRate);
            const openDur = Math.max(1, durSamples - tapDur);
            return [
              [tapDur, 0.08, 0.08],
              [openDur, 0.75, 0.96],
            ];
          })();

    let rrCursor = startSample;
    for (const [phaseDur, diameter, voicing] of phases) {
      const target = cloneTarget(built.target);
      target.constrictionIndex = 37.5;
      target.constrictionDiameter = diameter;
      target.voicing = voicing;
      target.frication = 0.0;
      target.plosiveBurst = 0.0;

      pushSpanSafe(spans, {
        startSample: rrCursor,
        endSample: rrCursor + phaseDur,
        phoneme: ph,
        target,
        syllable: syll.text,
        word: syll.word,
        midiNote,
        isOnset,
        isCoda,
        isRelease: false,
        gainScale,
      });
      rrCursor += phaseDur;
    }
    return;
  }

  if (cat === 'stop' && durSamples >= Math.round(0.024 * sampleRate)) {
    const isVoiced = ph === 'B' || ph === 'D' || ph === 'G';
    const minRelease = Math.round(0.018 * sampleRate);
    const releaseDur = Math.max(minRelease, Math.round(durSamples * 0.48));
    const closureDur = Math.max(1, durSamples - releaseDur);

    const closureTarget = cloneTarget(built.target);
    closureTarget.constrictionDiameter = 0.03;
    closureTarget.plosiveBurst = 0.0;
    closureTarget.frication = 0.0;
    closureTarget.voicing = isVoiced ? 0.26 : 0.0;

    pushSpanSafe(spans, {
      startSample,
      endSample: startSample + closureDur,
      phoneme: ph,
      target: closureTarget,
      syllable: syll.text,
      word: syll.word,
      midiNote,
      isOnset,
      isCoda,
      isRelease: false,
      gainScale,
    });

    const releaseTarget = cloneTarget(built.target);
    releaseTarget.constrictionDiameter = 0.55;
    if (ph === 'P' || ph === 'B') {
      const vLip = PHONEME_TABLE[coarticulateVowel]?.target.lipAperture ?? 1.1;
      releaseTarget.lipAperture = Math.max(0.75, vLip * 0.72);
    }
    releaseTarget.plosiveBurst = isVoiced ? 0.55 : 0.95;
    if (isVoiced) {
      releaseTarget.voicing = 0.92;
      releaseTarget.frication = 0.08;
    } else {
      releaseTarget.voicing = 0.0;
      releaseTarget.frication = isOnset ? 0.42 : 0.32;
    }

    pushSpanSafe(spans, {
      startSample: startSample + closureDur,
      endSample: startSample + durSamples,
      phoneme: ph,
      target: releaseTarget,
      syllable: syll.text,
      word: syll.word,
      midiNote,
      isOnset,
      isCoda,
      isRelease: true,
      gainScale,
    });
    return;
  }

  if (cat === 'affricate' && durSamples >= Math.round(0.036 * sampleRate)) {
    const isVoiced = ph === 'JH';
    const releaseDur = Math.max(Math.round(0.022 * sampleRate), Math.round(durSamples * 0.66));
    const closureDur = Math.max(1, durSamples - releaseDur);

    const closureTarget = cloneTarget(built.target);
    closureTarget.constrictionIndex = 32.5;
    closureTarget.constrictionDiameter = 0.03;
    closureTarget.plosiveBurst = 0.0;
    closureTarget.frication = 0.0;
    closureTarget.voicing = isVoiced ? 0.22 : 0.0;

    pushSpanSafe(spans, {
      startSample,
      endSample: startSample + closureDur,
      phoneme: ph,
      target: closureTarget,
      syllable: syll.text,
      word: syll.word,
      midiNote,
      isOnset,
      isCoda,
      isRelease: false,
      gainScale,
    });

    const releaseTarget = cloneTarget(built.target);
    releaseTarget.constrictionIndex = 32.5;
    releaseTarget.constrictionDiameter = 0.28;
    releaseTarget.plosiveBurst = 0.65;
    releaseTarget.frication = isVoiced ? 0.78 : 0.95;
    releaseTarget.voicing = isVoiced ? 0.85 : 0.0;

    pushSpanSafe(spans, {
      startSample: startSample + closureDur,
      endSample: startSample + durSamples,
      phoneme: ph,
      target: releaseTarget,
      syllable: syll.text,
      word: syll.word,
      midiNote,
      isOnset,
      isCoda,
      isRelease: true,
      gainScale,
    });
    return;
  }

  pushSpanSafe(spans, {
    startSample,
    endSample: startSample + durSamples,
    phoneme: ph,
    target: built.target,
    syllable: syll.text,
    word: syll.word,
    midiNote,
    isOnset,
    isCoda,
    isRelease: cat === 'stop' || cat === 'affricate',
    gainScale,
  });
}

function pushSpanSafe(spans: PhonemeSpan[], span: PhonemeSpan): void {
  if (span.endSample <= span.startSample) return;
  while (spans.length > 0) {
    const prev = spans[spans.length - 1];
    if (span.startSample < prev.endSample) {
      prev.endSample = span.startSample;
      if (prev.endSample <= prev.startSample) {
        spans.pop();
        continue;
      }
    }
    break;
  }
  spans.push(span);
}

export function compileChoirScore(
  song: ChoirSong,
  bpmOverride?: number,
  lyricsOverride?: string,
  sampleRate = DEFAULT_SAMPLE_RATE,
  language: LanguageCode = 'en',
): CompiledChoirScore {
  const bpm = clamp(bpmOverride ?? song.bpm, 40, 220);
  const samplesPerBeat = (60.0 / bpm) * sampleRate;
  const lyricsText = lyricsOverride !== undefined ? lyricsOverride : song.lyrics;
  const { syllables, phrases } = parseLyricsToSyllables(lyricsText, language);

  const restSilenceThresholdSamples = Math.round(0.18 * sampleRate);

  let maxEndSample = 0;
  const compiledTracks: CompiledVoiceTrack[] = [];
  const leadTrackIndex = Math.max(0, song.tracks.length - 1);
  const lyricEvents: LyricWordEvent[] = [];

  for (let tIdx = 0; tIdx < song.tracks.length; tIdx++) {
    const track = song.tracks[tIdx];
    const rand = deterministicRand(9001 + tIdx * 3571);
    const notes = [...track.notes].sort((a, b) => a.startBeat - b.startBeat);
    const spans: PhonemeSpan[] = [];

    // Zero consonant timing smear across choir; keep subtle pitch drift for choral shimmer
    const noteBounds = notes.map((note) => {
      const rawStart = Math.round(note.startBeat * samplesPerBeat);
      const rawEnd = Math.round((note.startBeat + Math.max(0.1, note.durationBeats)) * samplesPerBeat);
      const centsDrift = (rand() * 2 - 1) * 3.5; // +/- 3.5 cents
      const pitchHz = midiToHz(note.midiNote) * Math.pow(2.0, centsDrift / 1200.0);
      return {
        start: Math.max(0, rawStart),
        end: Math.max(rawStart + Math.round(0.08 * sampleRate), rawEnd),
        midiNote: note.midiNote,
        pitchHz,
        melisma: Boolean(note.melisma),
      };
    });

    // Guarantee non-overlapping note boundaries
    for (let i = 1; i < noteBounds.length; i++) {
      if (noteBounds[i].start < noteBounds[i - 1].end) {
        noteBounds[i].start = noteBounds[i - 1].end;
        if (noteBounds[i].end <= noteBounds[i].start + 400) {
          noteBounds[i].end = noteBounds[i].start + Math.round(0.06 * sampleRate);
        }
      }
    }

    let syllCursor = -1;
    const noteMeta = noteBounds.map((nb, nIdx) => {
      const isMelisma = nb.melisma && syllCursor >= 0;
      if (!isMelisma) {
        syllCursor++;
      }
      const nextIsMelisma = nIdx + 1 < noteBounds.length && noteBounds[nIdx + 1].melisma;
      const syll: Syllable = syllables[syllCursor % syllables.length];
      const prevSyll: Syllable | null =
        !isMelisma && syllCursor > 0 ? syllables[(syllCursor - 1) % syllables.length] : null;
      const prevEnd = nIdx > 0 ? noteBounds[nIdx - 1].end : 0;
      const gapBefore = nb.start - prevEnd;

      const onsetScale = syll.isWordStart ? 1.0 : 0.88;
      const desiredOnsetDurs = isMelisma
        ? []
        : syll.onset.map((ph, c) =>
            syll.isWordStart && c === 0 && ph === 'RR'
              ? Math.round(0.088 * sampleRate)
              : Math.round(phonemeDurationSec(ph, true) * onsetScale * sampleRate),
          );
      const desiredOnsetDur = desiredOnsetDurs.reduce((acc, d) => acc + d, 0);

      const noteLen = nb.end - nb.start;
      const onsetCount = desiredOnsetDurs.length;
      const onsetTotalDur =
        onsetCount > 0
          ? Math.min(desiredOnsetDur, Math.max(onsetCount * 900, Math.round(noteLen * 0.28)))
          : 0;

      let onsetStart = nb.start;
      if (onsetCount > 0) {
        if (nIdx > 0 && gapBefore <= restSilenceThresholdSamples) {
          const prevNoteLen = noteBounds[nIdx - 1].end - noteBounds[nIdx - 1].start;
          const hasPrevCoda = prevSyll !== null && prevSyll.coda.length > 0;
          const preShift = Math.min(
            Math.round(onsetTotalDur * (hasPrevCoda ? 0.42 : 0.58)),
            Math.round((hasPrevCoda ? 0.042 : 0.062) * sampleRate),
            Math.round(prevNoteLen * 0.28),
          );
          onsetStart = Math.max(
            noteBounds[nIdx - 1].start + Math.round(0.05 * sampleRate),
            nb.start - preShift,
          );
        } else if (gapBefore > restSilenceThresholdSamples) {
          onsetStart = Math.max(
            prevEnd,
            nb.start - Math.round(Math.min(onsetTotalDur, gapBefore) * 0.72),
          );
        }
      }

      return {
        syllCursor,
        syll,
        prevSyll,
        isMelisma,
        nextIsMelisma,
        desiredOnsetDurs,
        desiredOnsetDur,
        onsetTotalDur,
        onsetStart,
      };
    });

    for (let nIdx = 0; nIdx < noteBounds.length; nIdx++) {
      const nb = noteBounds[nIdx];
      const meta = noteMeta[nIdx];
      const {
        syll,
        prevSyll,
        isMelisma,
        nextIsMelisma,
        desiredOnsetDurs,
        desiredOnsetDur,
        onsetTotalDur,
        onsetStart,
      } = meta;
      const isFinalNote = nIdx === noteBounds.length - 1;
      const isWeakSuffix =
        !isFinalNote &&
        !syll.isWordStart &&
        syll.isWordEnd &&
        (syll.nucleus === 'AH' ||
          syll.nucleus === 'SCH' ||
          syll.nucleus === 'IH' ||
          syll.nucleus === 'ER' ||
          syll.nucleus === 'IY');
      const syllGain =
        UNSTRESSED_WORDS.has(syll.word.toLowerCase()) || isWeakSuffix ? 0.85 : 1.04;
      const prevEnd = nIdx > 0 ? noteBounds[nIdx - 1].end : 0;
      const nextStart = nIdx + 1 < noteBounds.length ? noteBounds[nIdx + 1].start : nb.end + Math.round(0.4 * sampleRate);
      const nextOnsetStart = nIdx + 1 < noteBounds.length ? noteMeta[nIdx + 1].onsetStart : nb.end + Math.round(0.4 * sampleRate);
      const gapBefore = nb.start - prevEnd;
      const gapAfter = nextStart - nb.end;
      const onsetCount = desiredOnsetDurs.length;

      // Insert SIL breath/pause if gap before note is noticeable
      if (gapBefore > restSilenceThresholdSamples) {
        const silTarget = createDefaultTarget(nb.pitchHz);
        silTarget.voicing = 0;
        const silEnd = Math.max(prevEnd, onsetStart);
        if (silEnd > prevEnd) {
          pushSpanSafe(spans, {
            startSample: prevEnd,
            endSample: silEnd,
            phoneme: 'SIL',
            target: silTarget,
            syllable: '',
            word: '',
            midiNote: 0,
            isOnset: false,
            isCoda: false,
          });
        }
      }

      let cursor = onsetStart;

      if (onsetCount > 0) {
        const scale = desiredOnsetDur > 0 ? onsetTotalDur / desiredOnsetDur : 1;
        for (let c = 0; c < onsetCount; c++) {
          const ph = syll.onset[c];
          const dur = Math.max(1000, Math.round(desiredOnsetDurs[c] * scale));
          emitConsonantSpans(
            spans,
            cursor,
            dur,
            ph,
            nb.pitchHz,
            syll.nucleus,
            syll,
            nb.midiNote,
            true,
            false,
            sampleRate,
            syllGain,
          );
          cursor += dur;
        }
      }

      const nextSyll =
        !nextIsMelisma && nIdx + 1 < noteBounds.length
          ? noteMeta[nIdx + 1].syll
          : null;
      const isPhraseEnd =
        !nextIsMelisma &&
        nextSyll !== null &&
        nextSyll.phraseIndex !== syll.phraseIndex &&
        nb.end - nb.start >= Math.round(1.25 * sampleRate) &&
        gapAfter < Math.round(0.08 * sampleRate);
      const breathSamples = isPhraseEnd ? Math.round(0.065 * sampleRate) : 0;
      const effectiveNoteEnd = Math.max(
        cursor + Math.round(0.055 * sampleRate),
        Math.min(nb.end - breathSamples, nextOnsetStart),
      );
      const effectiveNoteLen = Math.max(0, effectiveNoteEnd - nb.start);

      // Reserve coda consonant window at release before next note's onset (deferred on melisma continuation)
      const activeCoda = nextIsMelisma ? [] : syll.coda;
      const codaCount = activeCoda.length;
      const codaScale = syll.isWordEnd ? 1.0 : 0.78;
      const desiredCodaDurs = activeCoda.map((ph) =>
        Math.round(phonemeDurationSec(ph, false) * codaScale * sampleRate),
      );
      const desiredCodaDur = desiredCodaDurs.reduce((acc, d) => acc + d, 0);
      const codaInNote = codaCount > 0 ? Math.min(desiredCodaDur, Math.round(effectiveNoteLen * 0.34)) : 0;
      const codaInGap =
        !isPhraseEnd && nextOnsetStart > nb.end && gapAfter > 800
          ? Math.min(Math.round(desiredCodaDur * 0.45), Math.floor(gapAfter * 0.35), nextOnsetStart - effectiveNoteEnd)
          : 0;
      const codaStart = Math.max(cursor + Math.round(0.045 * sampleRate), effectiveNoteEnd - codaInNote);
      const vowelEnd = Math.min(effectiveNoteEnd, codaStart);

      // Word-boundary glottal micro-articulation for adjacent vowel-to-vowel words
      const vowelBuilt = buildTargetForPhoneme(syll.nucleus, nb.pitchHz);
      const microDur = Math.round(0.018 * sampleRate);
      const prevSpanIsSil = spans.length > 0 && spans[spans.length - 1].phoneme === 'SIL';
      if (
        !isMelisma &&
        nIdx > 0 &&
        syll.isWordStart &&
        syll.onset.length === 0 &&
        prevSyll !== null &&
        prevSyll.coda.length === 0 &&
        gapBefore < Math.round(0.04 * sampleRate) &&
        !prevSpanIsSil &&
        vowelEnd > cursor + Math.round(0.048 * sampleRate)
      ) {
        const microTarget = cloneTarget(vowelBuilt.target);
        microTarget.voicing = 0.28;
        pushSpanSafe(spans, {
          startSample: cursor,
          endSample: cursor + microDur,
          phoneme: syll.nucleus,
          target: microTarget,
          syllable: syll.text,
          word: syll.word,
          midiNote: nb.midiNote,
          isOnset: false,
          isCoda: false,
          gainScale: syllGain,
          isWordStart: syll.isWordStart,
          isWordEnd: !nextIsMelisma && syll.isWordEnd,
        });
        cursor += microDur;
      }

      // Nucleus vowel span
      if (vowelEnd > cursor) {
        pushSpanSafe(spans, {
          startSample: cursor,
          endSample: vowelEnd,
          phoneme: syll.nucleus,
          target: vowelBuilt.target,
          endTarget: vowelBuilt.endTarget,
          syllable: syll.text,
          word: syll.word,
          midiNote: nb.midiNote,
          isOnset: false,
          isCoda: false,
          gainScale: syllGain,
          isWordStart: !isMelisma && syll.isWordStart,
          isWordEnd: !nextIsMelisma && syll.isWordEnd,
        });
        cursor = vowelEnd;
      }

      // Coda consonants on note release
      const codaTargetEnd = effectiveNoteEnd + codaInGap;
      if (codaCount > 0) {
        const totalCodaDur = Math.max(codaCount * 900, codaTargetEnd - cursor);
        const scale = desiredCodaDur > 0 ? totalCodaDur / desiredCodaDur : 1;
        for (let c = 0; c < codaCount; c++) {
          const ph: PhonemeCode = activeCoda[c];
          const dur =
            c === codaCount - 1
              ? Math.max(700, codaTargetEnd - cursor)
              : Math.max(700, Math.round(desiredCodaDurs[c] * scale));
          emitConsonantSpans(
            spans,
            cursor,
            dur,
            ph,
            nb.pitchHz,
            syll.nucleus,
            syll,
            nb.midiNote,
            false,
            true,
            sampleRate,
            syllGain,
          );
          cursor += dur;
        }
      }

      if (isPhraseEnd && nb.end > cursor) {
        const breathTarget = createDefaultTarget(nb.pitchHz);
        breathTarget.voicing = 0;
        pushSpanSafe(spans, {
          startSample: cursor,
          endSample: nb.end,
          phoneme: 'SIL',
          target: breathTarget,
          syllable: '',
          word: '',
          midiNote: 0,
          isOnset: false,
          isCoda: false,
        });
        cursor = nb.end;
      }

      if (tIdx === leadTrackIndex) {
        // Track word boundaries for Master Karaoke Lyric Bar
        if ((!isMelisma && syll.isWordStart) || lyricEvents.length === 0) {
          lyricEvents.push({
            startSample: nb.start,
            endSample: nb.end,
            word: syll.word,
            phraseIndex: syll.phraseIndex,
            wordIndexInPhrase: syll.wordIndexInPhrase,
          });
        } else {
          lyricEvents[lyricEvents.length - 1].endSample = nb.end;
        }
      }

      if (cursor > maxEndSample) {
        maxEndSample = cursor;
      }
      if (nb.end > maxEndSample) {
        maxEndSample = nb.end;
      }
    }

    // Add brief trailing release silence so tail ends smoothly
    const lastEnd = spans.length > 0 ? spans[spans.length - 1].endSample : maxEndSample;
    const tailEnd = lastEnd + Math.round(0.25 * sampleRate);
    const tailSil = createDefaultTarget(146.83);
    tailSil.voicing = 0;
    pushSpanSafe(spans, {
      startSample: lastEnd,
      endSample: tailEnd,
      phoneme: 'SIL',
      target: tailSil,
      syllable: '',
      word: '',
      midiNote: 0,
      isOnset: false,
      isCoda: false,
    });

    compiledTracks.push({
      config: { ...track.config },
      spans,
    });
  }

  return {
    songId: song.id,
    title: song.title,
    bpm,
    sampleRate,
    durationSamples: Math.max(sampleRate, maxEndSample + Math.round(0.35 * sampleRate)),
    reverbMix: song.reverbMix,
    tracks: compiledTracks,
    lyricEvents,
    phrases,
  };
}
