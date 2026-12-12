import {
  CompiledChoirScore,
  CompiledVoiceTrack,
  DEFAULT_SAMPLE_RATE,
  LyricWordEvent,
  PhonemeCode,
  PhonemeSpan,
  VoiceConfig,
  clamp,
  createDefaultTarget,
} from '../dsp/types';
import { buildTargetForPhoneme, isStopPhoneme } from './PhonemeTable';
import { Syllable, parseLyricsToSyllables } from './g2p';

export interface NoteEvent {
  startBeat: number;
  durationBeats: number;
  midiNote: number;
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
  lyrics: string;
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

function pushSpanSafe(spans: PhonemeSpan[], span: PhonemeSpan): void {
  if (span.endSample <= span.startSample) return;
  if (spans.length > 0) {
    const prev = spans[spans.length - 1];
    if (span.startSample < prev.endSample) {
      prev.endSample = span.startSample;
      if (prev.endSample <= prev.startSample) {
        spans.pop();
      }
    }
  }
  spans.push(span);
}

export function compileChoirScore(
  song: ChoirSong,
  bpmOverride?: number,
  lyricsOverride?: string,
  sampleRate = DEFAULT_SAMPLE_RATE,
): CompiledChoirScore {
  const bpm = clamp(bpmOverride ?? song.bpm, 40, 220);
  const samplesPerBeat = (60.0 / bpm) * sampleRate;
  const lyricsText = lyricsOverride !== undefined ? lyricsOverride : song.lyrics;
  const { syllables, phrases } = parseLyricsToSyllables(lyricsText);

  const onsetUnitSamples = Math.round(0.052 * sampleRate); // ~52ms per consonant
  const codaUnitSamples = Math.round(0.052 * sampleRate);
  const maxHumanizeSamples = Math.round(0.014 * sampleRate); // +/- 14ms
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

    // Pre-compute humanized start/end sample bounds per note
    const noteBounds = notes.map((note, idx) => {
      const rawStart = Math.round(note.startBeat * samplesPerBeat);
      const rawEnd = Math.round((note.startBeat + Math.max(0.1, note.durationBeats)) * samplesPerBeat);
      const jitter = idx === 0 ? Math.round(rand() * maxHumanizeSamples) : Math.round((rand() * 2 - 1) * maxHumanizeSamples);
      const centsDrift = (rand() * 2 - 1) * 4.0; // +/- 4 cents
      const pitchHz = midiToHz(note.midiNote) * Math.pow(2.0, centsDrift / 1200.0);
      return {
        start: Math.max(0, rawStart + jitter),
        end: Math.max(rawStart + Math.round(0.08 * sampleRate), rawEnd + jitter),
        midiNote: note.midiNote,
        pitchHz,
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

    for (let nIdx = 0; nIdx < noteBounds.length; nIdx++) {
      const nb = noteBounds[nIdx];
      const syll: Syllable = syllables[nIdx % syllables.length];
      const prevEnd = nIdx > 0 ? noteBounds[nIdx - 1].end : 0;
      const nextStart = nIdx + 1 < noteBounds.length ? noteBounds[nIdx + 1].start : nb.end + Math.round(0.4 * sampleRate);
      const gapBefore = nb.start - prevEnd;
      const gapAfter = nextStart - nb.end;

      // Insert SIL breath/pause if gap before note is noticeable
      if (gapBefore > restSilenceThresholdSamples) {
        const silTarget = createDefaultTarget(nb.pitchHz);
        silTarget.voicing = 0;
        const silEnd = Math.max(prevEnd, nb.start - onsetUnitSamples * syll.onset.length);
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

      // Schedule onset consonants immediately preceding note start (or trimmed from gap/tail)
      const noteLen = nb.end - nb.start;
      const onsetCount = syll.onset.length;
      const desiredOnsetDur = onsetCount * onsetUnitSamples;
      const maxAllowedPre = gapBefore > 200 ? Math.min(desiredOnsetDur, gapBefore) : Math.min(desiredOnsetDur, Math.round(noteLen * 0.25));
      const onsetStart = Math.max(prevEnd, nb.start - Math.round(maxAllowedPre * 0.72));
      const onsetTotalDur = onsetCount > 0 ? Math.min(desiredOnsetDur, Math.max(onsetCount * 1200, Math.round(noteLen * 0.32))) : 0;
      let cursor = onsetStart;

      if (onsetCount > 0) {
        const perOnset = Math.floor(onsetTotalDur / onsetCount);
        for (let c = 0; c < onsetCount; c++) {
          const ph = syll.onset[c];
          const dur = isStopPhoneme(ph) ? Math.min(perOnset, Math.round(0.055 * sampleRate)) : perOnset;
          const built = buildTargetForPhoneme(ph, nb.pitchHz, syll.nucleus);
          pushSpanSafe(spans, {
            startSample: cursor,
            endSample: cursor + dur,
            phoneme: ph,
            target: built.target,
            syllable: syll.text,
            word: syll.word,
            midiNote: nb.midiNote,
            isOnset: true,
            isCoda: false,
          });
          cursor += dur;
        }
      }

      // Reserve coda consonant window at release
      const codaCount = syll.coda.length;
      const desiredCodaDur = codaCount * codaUnitSamples;
      const codaInNote = codaCount > 0 ? Math.min(desiredCodaDur, Math.round(noteLen * 0.30)) : 0;
      const codaInGap = gapAfter > 800 ? Math.min(Math.round(codaUnitSamples * 0.4 * codaCount), Math.floor(gapAfter * 0.35)) : 0;
      const codaStart = Math.max(cursor + Math.round(0.04 * sampleRate), nb.end - codaInNote);
      const vowelEnd = Math.min(nb.end, codaStart);

      // Nucleus vowel span
      const vowelBuilt = buildTargetForPhoneme(syll.nucleus, nb.pitchHz);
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
        });
        cursor = vowelEnd;
      }

      // Coda consonants on note release
      if (codaCount > 0) {
        const totalCodaDur = Math.max(codaCount * 1100, (nb.end + codaInGap) - cursor);
        const perCoda = Math.floor(totalCodaDur / codaCount);
        for (let c = 0; c < codaCount; c++) {
          const ph: PhonemeCode = syll.coda[c];
          const built = buildTargetForPhoneme(ph, nb.pitchHz, syll.nucleus);
          pushSpanSafe(spans, {
            startSample: cursor,
            endSample: cursor + perCoda,
            phoneme: ph,
            target: built.target,
            syllable: syll.text,
            word: syll.word,
            midiNote: nb.midiNote,
            isOnset: false,
            isCoda: true,
          });
          cursor += perCoda;
        }
      }

      if (tIdx === leadTrackIndex) {
        // Track word boundaries for Master Karaoke Lyric Bar
        if (syll.isWordStart || lyricEvents.length === 0) {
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
