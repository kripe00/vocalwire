import {
  CompiledChoirScore,
  CompiledNoteEvent,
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
import { Syllable, LrcTimedLine, parseLyricsToSyllables, parseTimedLrcLyrics } from './g2p';

const PAD_SYLLABLE: Syllable = {
  text: 'oo',
  word: '',
  onset: [],
  nucleus: 'UW',
  coda: [],
  isWordStart: true,
  isWordEnd: true,
  phraseIndex: -1,
  wordIndexInPhrase: -1,
  source: 'dict',
};

const OOH_SYLLABLE: Syllable = {
  text: 'ooh',
  word: 'Ooh',
  onset: [],
  nucleus: 'UW',
  coda: [],
  isWordStart: true,
  isWordEnd: true,
  phraseIndex: -1,
  wordIndexInPhrase: -1,
  source: 'dict',
};

const AAH_SYLLABLE: Syllable = {
  text: 'aah',
  word: 'Aah',
  onset: [],
  nucleus: 'AA',
  coda: [],
  isWordStart: true,
  isWordEnd: true,
  phraseIndex: -1,
  wordIndexInPhrase: -1,
  source: 'dict',
};

const HMM_SYLLABLE: Syllable = {
  text: 'hmm',
  word: 'Hmm',
  onset: [],
  nucleus: 'M',
  coda: [],
  isWordStart: true,
  isWordEnd: true,
  phraseIndex: -1,
  wordIndexInPhrase: -1,
  source: 'dict',
};

export type VocaliseMode = 'text' | 'ooh' | 'aah' | 'hmm' | 'backing-ooh';

export const VOCALISE_MODE_OPTIONS: ReadonlyArray<{
  id: VocaliseMode;
  label: string;
  description: string;
}> = [
  { id: 'text', label: 'Text', description: 'All choir voices sing the written lyrics' },
  { id: 'ooh', label: 'Ooh', description: 'Whole choir sings pure warm /ooh/ vowels without lyrics' },
  { id: 'aah', label: 'Aah', description: 'Whole choir sings open resonant /aah/ vowels without lyrics' },
  { id: 'hmm', label: 'Hmm', description: 'Soft closed-lip nasal hum across the choir' },
  { id: 'backing-ooh', label: 'Backing Ooh', description: 'Backing choir sustains /ooh/ while Lead sings the lyrics' },
];

const UNSTRESSED_WORDS = new Set([
  'the', 'a', 'an', 'of', 'in', 'to', 'for', 'and', 'or', 'at', 'by', 'on',
  'og', 'i', 'på', 'til', 'av', 'om', 'en', 'et', 'ei', 'det', 'den', 'de', 'er', 'som', 'med',
]);

export interface NoteEvent {
  startBeat: number;
  durationBeats: number;
  midiNote: number;
  melisma?: boolean;
  velocity?: number;
}

export interface VoiceTrackDefinition {
  config: VoiceConfig;
  notes: NoteEvent[];
  drone?: boolean;
  canonDelayBeats?: number;
  vocalPattern?: string;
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
  norwegianTracks?: VoiceTrackDefinition[];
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
  strongCodaTrill = false,
  heavyRussianTrill = false,
): void {
  const built = buildTargetForPhoneme(ph, pitchHz, coarticulateVowel);
  const cat = PHONEME_TABLE[ph]?.category;

  if (ph === 'RR' && durSamples >= Math.round(0.030 * sampleRate)) {
    const isStrongCoda = strongCodaTrill && isCoda && syll.isWordEnd;
    const phases: Array<[number, number, number]> =
      heavyRussianTrill && isStrongCoda && durSamples >= Math.round(0.124 * sampleRate)
        ? (() => {
            const tap = Math.round(0.016 * sampleRate);
            const open = Math.round(0.016 * sampleRate);
            const open4 = Math.max(1, durSamples - tap * 4 - open * 3);
            return [
              [tap, 0.05, 0.05],
              [open, 0.74, 0.98],
              [tap, 0.05, 0.05],
              [open, 0.76, 0.98],
              [tap, 0.05, 0.05],
              [open, 0.78, 0.98],
              [tap, 0.05, 0.05],
              [open4, 0.80, 0.98],
            ];
          })()
        : ((heavyRussianTrill && isOnset && syll.isWordStart && durSamples >= Math.round(0.088 * sampleRate)) ||
            (isStrongCoda && durSamples >= Math.round(0.092 * sampleRate)))
          ? (() => {
              const tap = Math.round(heavyRussianTrill ? 0.016 * sampleRate : 0.018 * sampleRate);
              const open = Math.round(heavyRussianTrill ? 0.016 * sampleRate : 0.019 * sampleRate);
              const open3 = Math.max(1, durSamples - tap * 3 - open * 2);
              return [
                [tap, 0.06, 0.06],
                [open, 0.74, 0.98],
                [tap, 0.06, 0.06],
                [open, 0.76, 0.98],
                [tap, 0.06, 0.06],
                [open3, 0.80, 0.98],
              ];
            })()
          : ((isOnset && syll.isWordStart) || isStrongCoda) && durSamples >= Math.round(0.058 * sampleRate)
            ? (() => {
                const tap1 = Math.round(0.018 * sampleRate);
                const open1 = Math.round(0.020 * sampleRate);
                const tap2 = Math.round(0.018 * sampleRate);
                const open2 = Math.max(1, durSamples - tap1 - open1 - tap2);
                return [
                  [tap1, 0.07, 0.07],
                  [open1, 0.72, 0.96],
                  [tap2, 0.07, 0.07],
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

export const LRC_LOOKAHEAD_SEC = 0.38;

/**
 * Linearly maps timed LRC line timestamps onto the Lead vocal track's active note span
 * so intro silence trims and studio tempo drift do not desynchronize lyrics over full songs.
 */
export function alignLrcLinesToLeadNotes(
  lines: LrcTimedLine[],
  leadNotes: NoteEvent[],
  bpm: number,
): LrcTimedLine[] {
  if (lines.length === 0 || leadNotes.length === 0) return lines;
  const nonEmptyLines = lines.filter((l) => l.syllables.length > 0);
  if (nonEmptyLines.length < 4) return lines;

  const clampedBpm = clamp(bpm, 40, 220);
  const secPerBeat = 60.0 / clampedBpm;

  const sortedLead = [...leadNotes].sort((a, b) => a.startBeat - b.startBeat);
  const leadFirstSec = sortedLead[0].startBeat * secPerBeat;
  const lastLeadNote = sortedLead[sortedLead.length - 1];
  const leadEndSec =
    (lastLeadNote.startBeat + Math.max(0.1, lastLeadNote.durationBeats)) * secPerBeat;

  const lrcFirst = nonEmptyLines[0].startSec;
  const lrcLastStart = nonEmptyLines[nonEmptyLines.length - 1].startSec;
  const lrcSpan = lrcLastStart - lrcFirst;

  if (lrcSpan < 15.0 || leadEndSec <= leadFirstSec + 15.0) {
    return lines;
  }

  const lineGaps: number[] = [];
  for (let i = 1; i < nonEmptyLines.length; i++) {
    const g = nonEmptyLines[i].startSec - nonEmptyLines[i - 1].startSec;
    if (g > 0.5) lineGaps.push(g);
  }
  lineGaps.sort((a, b) => a - b);
  const rawMedian =
    lineGaps.length > 0 ? lineGaps[Math.floor(lineGaps.length / 2)] : 4.5;
  const medianLineDur = clamp(rawMedian, 2.0, 10.0);
  const lrcEstEnd = lrcLastStart + medianLineDur;
  const rawScale = (leadEndSec - leadFirstSec) / Math.max(lrcEstEnd - lrcFirst, 1.0);
  const scale = clamp(rawScale, 0.75, 1.35);

  return lines.map((line) => ({
    ...line,
    startSec: Math.max(0, leadFirstSec + (line.startSec - lrcFirst) * scale),
  }));
}

export function detectBeatsPerMeasure(song: ChoirSong): number {
  return /(3\/4|6\/8|waltz)/i.test(song.subtitle ?? '') ? 3 : 4;
}

export function compileChoirScore(
  song: ChoirSong,
  bpmOverride?: number,
  lyricsOverride?: string,
  sampleRate = DEFAULT_SAMPLE_RATE,
  language: LanguageCode = 'en',
  vocaliseMode: VocaliseMode = 'text',
): CompiledChoirScore {
  const bpm = clamp(bpmOverride ?? song.bpm, 40, 220);
  const samplesPerBeat = (60.0 / bpm) * sampleRate;
  const lyricsText = lyricsOverride !== undefined ? lyricsOverride : song.lyrics;
  const timedLrc = parseTimedLrcLyrics(lyricsText, language);
  const parsedPlain = timedLrc ? null : parseLyricsToSyllables(lyricsText, language);
  const syllables = parsedPlain ? parsedPlain.syllables : [];
  const phrases = timedLrc ? timedLrc.phrases : parsedPlain!.phrases;

  const restSilenceThresholdSamples = Math.round(0.18 * sampleRate);

  let maxEndSample = 0;
  const compiledTracks: CompiledVoiceTrack[] = [];
  const sourceTracks = language === 'no' && song.norwegianTracks ? song.norwegianTracks : song.tracks;
  const leadTrackIndex = Math.max(0, sourceTracks.length - 1);
  const lyricEvents: LyricWordEvent[] = [];

  // Linearly align timed LRC timestamps to the Lead track span to absorb intro trims and BPM drift
  const effectiveLrcLines = timedLrc
    ? alignLrcLinesToLeadNotes(timedLrc.lines, sourceTracks[leadTrackIndex]?.notes ?? [], bpm)
    : [];

  for (let tIdx = 0; tIdx < sourceTracks.length; tIdx++) {
    const track = sourceTracks[tIdx];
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
        velocity: note.velocity,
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
    let activeLrcLineIdx = -1;
    let syllInLrcLine = -1;
    const isTrackDrone = Boolean(track.drone);
    const canonDelaySec = (track.canonDelayBeats ?? 0) * (60.0 / bpm);
    const trackForcedVocalise: Syllable | null = isTrackDrone
      ? vocaliseMode === 'hmm'
        ? HMM_SYLLABLE
        : vocaliseMode === 'aah'
          ? AAH_SYLLABLE
          : OOH_SYLLABLE
      : vocaliseMode === 'ooh'
        ? OOH_SYLLABLE
        : vocaliseMode === 'aah'
          ? AAH_SYLLABLE
          : vocaliseMode === 'hmm'
            ? HMM_SYLLABLE
            : vocaliseMode === 'backing-ooh' && tIdx !== leadTrackIndex
              ? OOH_SYLLABLE
              : null;

    const trackPatternSylls =
      trackForcedVocalise === null && track.vocalPattern && track.vocalPattern.trim().length > 0
        ? parseLyricsToSyllables(track.vocalPattern, 'en').syllables.map((s) => ({
            ...s,
            phraseIndex: -1,
          }))
        : null;

    const noteMeta = noteBounds.map((nb, nIdx) => {
      let isMelisma = nb.melisma && syllCursor >= 0;
      let syll: Syllable;
      let prevSyll: Syllable | null = null;

      if (trackForcedVocalise !== null) {
        syll = trackForcedVocalise;
        isMelisma = isTrackDrone ? nIdx > 0 : nb.melisma && nIdx > 0;
        prevSyll = null;
      } else if (trackPatternSylls !== null && trackPatternSylls.length > 0) {
        if (!isMelisma) {
          syllCursor++;
        }
        syll = trackPatternSylls[syllCursor % trackPatternSylls.length];
        prevSyll =
          !isMelisma && syllCursor > 0
            ? trackPatternSylls[(syllCursor - 1) % trackPatternSylls.length]
            : null;
      } else if (timedLrc) {
        const noteSec = Math.max(0, nb.start / sampleRate - canonDelaySec);
        let lineIdx = -1;
        for (let i = 0; i < effectiveLrcLines.length; i++) {
          if (effectiveLrcLines[i].startSec <= noteSec + LRC_LOOKAHEAD_SEC) {
            lineIdx = i;
          } else {
            break;
          }
        }

        if (lineIdx < 0 || effectiveLrcLines[lineIdx].syllables.length === 0) {
          if (lineIdx !== activeLrcLineIdx) {
            activeLrcLineIdx = lineIdx;
            syllInLrcLine = -1;
          }
          syll = PAD_SYLLABLE;
          isMelisma = false;
        } else {
          const lineSylls = effectiveLrcLines[lineIdx].syllables;
          if (lineIdx !== activeLrcLineIdx) {
            activeLrcLineIdx = lineIdx;
            syllInLrcLine = 0;
            isMelisma = false;
          } else if (!nb.melisma) {
            syllInLrcLine++;
          }

          if (syllInLrcLine < lineSylls.length) {
            syll = lineSylls[syllInLrcLine];
            isMelisma = Boolean(syll.isMelismaHold) || (nb.melisma && syllInLrcLine > 0);
            prevSyll = !isMelisma && syllInLrcLine > 0 ? lineSylls[syllInLrcLine - 1] : null;
          } else {
            syll = lineSylls[lineSylls.length - 1];
            isMelisma = true;
            prevSyll = null;
          }
        }
      } else {
        if (!isMelisma) {
          syllCursor++;
        }
        syll = syllables[syllCursor % syllables.length];
        if (syll.isMelismaHold) {
          isMelisma = true;
          prevSyll = null;
        } else {
          prevSyll =
            !isMelisma && syllCursor > 0 ? syllables[(syllCursor - 1) % syllables.length] : null;
        }
      }

      const nextSyllIsHold = trackForcedVocalise !== null
        ? isTrackDrone && nIdx + 1 < noteBounds.length
        : trackPatternSylls !== null
          ? false
          : timedLrc
          ? Boolean(
              activeLrcLineIdx >= 0 &&
                activeLrcLineIdx < effectiveLrcLines.length &&
                syllInLrcLine + 1 >= 0 &&
                syllInLrcLine + 1 < effectiveLrcLines[activeLrcLineIdx].syllables.length &&
                effectiveLrcLines[activeLrcLineIdx].syllables[syllInLrcLine + 1].isMelismaHold,
            )
          : Boolean(syllables[(syllCursor + 1) % syllables.length]?.isMelismaHold);
      const nextIsMelisma =
        (nIdx + 1 < noteBounds.length && noteBounds[nIdx + 1].melisma) || nextSyllIsHold;
      const prevEnd = nIdx > 0 ? noteBounds[nIdx - 1].end : 0;
      const gapBefore = nb.start - prevEnd;

      const onsetScale = syll.isWordStart ? 1.0 : 0.88;
      const heavyRussianTrill = language === 'ru';
      const desiredOnsetDurs = isMelisma
        ? []
        : syll.onset.map((ph, c) =>
            syll.isWordStart && c === 0 && ph === 'RR'
              ? Math.round((heavyRussianTrill ? 0.105 : 0.088) * sampleRate)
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
      const baseStress =
        UNSTRESSED_WORDS.has(syll.word.toLowerCase()) || isWeakSuffix ? 0.86 : 1.04;
      const velocityFactor =
        nb.velocity !== undefined ? 0.90 + 0.16 * clamp(nb.velocity, 0.15, 1.0) : 1.0;
      const syllGain = clamp(baseStress * velocityFactor, 0.80, 1.12);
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
            false,
            language === 'ru',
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
      const strongCodaTrill = language === 'sc' || language === 'ie' || language === 'ru';
      const desiredCodaDurs = activeCoda.map((ph) => {
        if (ph === 'RR' && syll.isWordEnd) {
          if (language === 'ru') return Math.round(0.145 * sampleRate);
          if (language === 'sc') return Math.round(0.118 * sampleRate);
          if (language === 'ie') return Math.round(0.086 * sampleRate);
        }
        return Math.round(phonemeDurationSec(ph, false) * codaScale * sampleRate);
      });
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
            strongCodaTrill,
            language === 'ru',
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

      if (tIdx === leadTrackIndex && syll.phraseIndex >= 0) {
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

    const noteEvents: CompiledNoteEvent[] = noteBounds.map((nb) => ({
      startSample: nb.start,
      endSample: nb.end,
      midiNote: nb.midiNote,
      velocity: clamp(nb.velocity ?? 0.85, 0.12, 1.0),
    }));

    compiledTracks.push({
      config: { ...track.config, instrument: track.config.instrument ?? 'vocal' },
      spans,
      noteEvents,
    });
  }

  return {
    songId: song.id,
    title: song.title,
    bpm,
    beatsPerMeasure: detectBeatsPerMeasure(song),
    sampleRate,
    durationSamples: Math.max(sampleRate, maxEndSample + Math.round(0.35 * sampleRate)),
    reverbMix: song.reverbMix,
    tracks: compiledTracks,
    lyricEvents,
    phrases,
  };
}
