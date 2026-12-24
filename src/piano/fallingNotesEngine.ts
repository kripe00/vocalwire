import { CompiledChoirScore, PhonemeSpan, clamp } from '../dsp/types';

export type PianoPlayMode = 'free' | 'play-along' | 'wait';
export type PianoTargetTrack = 'lead' | 'all' | number;
export type HitJudgment = 'perfect' | 'good' | 'miss';
export type NoteStatus = 'pending' | 'perfect' | 'good' | 'miss';

export interface FallingNote {
  id: string;
  trackIndex: number;
  trackName: string;
  color: string;
  midiNote: number;
  startSec: number;
  endSec: number;
  velocity: number;
  syllable: string;
  word: string;
  isTarget: boolean;
}

export interface ScoreSummary {
  score: number;
  combo: number;
  maxCombo: number;
  perfect: number;
  good: number;
  miss: number;
  totalTargetNotes: number;
  accuracyPct: number;
  grade: 'S' | 'A' | 'B' | 'C' | 'D';
}

export interface HitEvaluation {
  noteIndex: number;
  judgment: 'perfect' | 'good';
  deltaSec: number;
}

export interface WaitModeGate {
  gateTimeSec: number;
  noteIndices: number[];
  requiredMidis: number[];
}

export const PERFECT_WINDOW_SEC = 0.085;
export const GOOD_WINDOW_SEC = 0.19;
export const MISS_AFTER_SEC = 0.21;
export const WAIT_GATE_LEAD_SEC = 0.025;
export const WAIT_CHORD_CLUSTER_SEC = 0.04;

export function resolveLeadTrackIndex(score: CompiledChoirScore): number {
  if (score.tracks.length === 0) return 0;
  for (let i = score.tracks.length - 1; i >= 0; i--) {
    if (score.tracks[i].config.role === 'LEAD') {
      return i;
    }
  }
  return score.tracks.length - 1;
}

function findSpanTextAtSample(
  spans: ReadonlyArray<PhonemeSpan>,
  startSample: number,
  cursorHint: { idx: number },
): { syllable: string; word: string } {
  if (spans.length === 0) return { syllable: '', word: '' };
  let idx = cursorHint.idx;
  while (idx < spans.length && spans[idx].endSample <= startSample) {
    idx++;
  }
  cursorHint.idx = idx;

  // Prefer the first non-SIL span overlapping or starting right after startSample
  for (let k = idx; k < spans.length && k < idx + 6; k++) {
    const sp = spans[k];
    if (sp.startSample > startSample + 4000) break;
    if (sp.phoneme !== 'SIL' && (sp.syllable || sp.word)) {
      return { syllable: sp.syllable || '', word: sp.word || '' };
    }
  }
  return { syllable: '', word: '' };
}

export function extractFallingNotes(
  score: CompiledChoirScore,
  targetTrack: PianoTargetTrack,
  globalPitchSemitones = 0,
): FallingNote[] {
  const sr = Math.max(1, score.sampleRate);
  const leadIdx = resolveLeadTrackIndex(score);
  const out: FallingNote[] = [];

  for (let tIdx = 0; tIdx < score.tracks.length; tIdx++) {
    const track = score.tracks[tIdx];
    const isTarget =
      targetTrack === 'all'
        ? true
        : targetTrack === 'lead'
          ? tIdx === leadIdx
          : tIdx === targetTrack;

    const pitchShift = Math.round(globalPitchSemitones + (track.config.pitchShiftSemitones ?? 0));
    const cursorHint = { idx: 0 };

    const sourceNotes =
      track.noteEvents && track.noteEvents.length > 0
        ? track.noteEvents
        : track.spans
            .filter((sp) => sp.phoneme !== 'SIL' && sp.midiNote > 0)
            .map((sp) => ({
              startSample: sp.startSample,
              endSample: sp.endSample,
              midiNote: sp.midiNote,
              velocity: 0.85,
            }));

    for (let nIdx = 0; nIdx < sourceNotes.length; nIdx++) {
      const ev = sourceNotes[nIdx];
      if (!ev || ev.midiNote <= 0 || ev.endSample <= ev.startSample) continue;
      const midiNote = clamp(Math.round(ev.midiNote + pitchShift), 21, 108);
      const text = findSpanTextAtSample(track.spans, ev.startSample, cursorHint);
      out.push({
        id: `${tIdx}-${nIdx}-${ev.startSample}`,
        trackIndex: tIdx,
        trackName: track.config.name,
        color: track.config.color || '#6ea8d9',
        midiNote,
        startSec: ev.startSample / sr,
        endSec: ev.endSample / sr,
        velocity: clamp(ev.velocity ?? 0.85, 0.12, 1.0),
        syllable: text.syllable,
        word: text.word,
        isTarget,
      });
    }
  }

  out.sort((a, b) => a.startSec - b.startSec || a.midiNote - b.midiNote || a.trackIndex - b.trackIndex);
  return out;
}

export function evaluateNoteHit(
  notes: ReadonlyArray<FallingNote>,
  statuses: ReadonlyArray<NoteStatus>,
  midiNote: number,
  currentTimeSec: number,
): HitEvaluation | null {
  let bestIdx = -1;
  let bestAbsDelta = Infinity;
  let bestDelta = 0;

  for (let i = 0; i < notes.length; i++) {
    const n = notes[i];
    if (!n.isTarget || statuses[i] !== 'pending') continue;
    const delta = n.startSec - currentTimeSec;
    if (delta > GOOD_WINDOW_SEC) break; // notes are sorted by startSec
    if (delta < -GOOD_WINDOW_SEC) continue;
    if (n.midiNote !== midiNote) continue;

    const absDelta = Math.abs(delta);
    if (absDelta < bestAbsDelta) {
      bestAbsDelta = absDelta;
      bestDelta = delta;
      bestIdx = i;
    }
  }

  if (bestIdx < 0) return null;
  const judgment = bestAbsDelta <= PERFECT_WINDOW_SEC ? 'perfect' : 'good';
  return { noteIndex: bestIdx, judgment, deltaSec: bestDelta };
}

export function sweepMissedNotes(
  notes: ReadonlyArray<FallingNote>,
  statuses: NoteStatus[],
  currentTimeSec: number,
): number[] {
  const missedIndices: number[] = [];
  for (let i = 0; i < notes.length; i++) {
    const n = notes[i];
    if (!n.isTarget || statuses[i] !== 'pending') continue;
    if (n.startSec > currentTimeSec - MISS_AFTER_SEC) break;
    statuses[i] = 'miss';
    missedIndices.push(i);
  }
  return missedIndices;
}

export function findWaitModeGate(
  notes: ReadonlyArray<FallingNote>,
  statuses: ReadonlyArray<NoteStatus>,
  currentTimeSec: number,
): WaitModeGate | null {
  let firstIdx = -1;
  for (let i = 0; i < notes.length; i++) {
    const n = notes[i];
    if (!n.isTarget || statuses[i] !== 'pending') continue;
    if (n.startSec <= currentTimeSec + WAIT_GATE_LEAD_SEC) {
      firstIdx = i;
    }
    break;
  }

  if (firstIdx < 0) return null;
  const gateTimeSec = notes[firstIdx].startSec;
  const noteIndices: number[] = [];
  const midiSet = new Set<number>();

  for (let i = firstIdx; i < notes.length; i++) {
    const n = notes[i];
    if (!n.isTarget || statuses[i] !== 'pending') continue;
    if (n.startSec - gateTimeSec > WAIT_CHORD_CLUSTER_SEC) break;
    noteIndices.push(i);
    midiSet.add(n.midiNote);
  }

  const requiredMidis = Array.from(midiSet).sort((a, b) => a - b);
  return { gateTimeSec, noteIndices, requiredMidis };
}

export function computeScoreSummary(
  notes: ReadonlyArray<FallingNote>,
  statuses: ReadonlyArray<NoteStatus>,
  score: number,
  combo: number,
  maxCombo: number,
): ScoreSummary {
  let totalTargetNotes = 0;
  let perfect = 0;
  let good = 0;
  let miss = 0;

  for (let i = 0; i < notes.length; i++) {
    if (!notes[i].isTarget) continue;
    totalTargetNotes++;
    const st = statuses[i];
    if (st === 'perfect') perfect++;
    else if (st === 'good') good++;
    else if (st === 'miss') miss++;
  }

  const judged = perfect + good + miss;
  const accuracyPct =
    judged > 0 ? Math.round(((perfect + good * 0.7) / judged) * 1000) / 10 : 100;

  let grade: ScoreSummary['grade'] = 'D';
  if (accuracyPct >= 95 && miss === 0) grade = 'S';
  else if (accuracyPct >= 90) grade = 'A';
  else if (accuracyPct >= 78) grade = 'B';
  else if (accuracyPct >= 62) grade = 'C';

  return {
    score,
    combo,
    maxCombo,
    perfect,
    good,
    miss,
    totalTargetNotes,
    accuracyPct,
    grade,
  };
}
