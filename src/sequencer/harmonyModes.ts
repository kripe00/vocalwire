import { clamp } from '../dsp/types';
import { ChoirSong, NoteEvent } from './ChoirScheduler';

export type HarmonyMode =
  | 'original'
  | 'unison'
  | 'thirds'
  | 'fifths'
  | 'octaves'
  | 'drone'
  | 'canon'
  | 'key-flip';

export const HARMONY_MODE_OPTIONS: ReadonlyArray<{
  id: HarmonyMode;
  label: string;
  description: string;
}> = [
  { id: 'original', label: 'Original', description: 'Original multi-part choir arrangement' },
  { id: 'unison', label: 'Unison', description: 'All voices sing the exact Lead melody pitch' },
  { id: 'thirds', label: 'Thirds', description: 'Diatonic thirds below Lead anchored over deep melody Bass' },
  { id: 'fifths', label: 'Fifths', description: 'Open power-fifth / organum stack rooted on the melody' },
  { id: 'octaves', label: 'Octaves', description: 'Multi-octave choir doubling across Lead, Tenor, Baritone, and Bass' },
  { id: 'drone', label: 'Drone', description: 'Continuous deep tonic drone on Bass while upper voices sing melody & lyrics' },
  { id: 'canon', label: 'Canon', description: 'Polyphonic choral round where upper voices echo Lead 2 and 4 beats later over a tonic bass drone' },
  { id: 'key-flip', label: 'Key Flip', description: 'Flip Major <-> Minor key (flattens or raises 3rd, 6th, and 7th degrees) for an instant dark/bright mood change' },
];

const MAJOR_INTERVALS = [0, 2, 4, 5, 7, 9, 11];
const MINOR_INTERVALS = [0, 2, 3, 5, 7, 8, 10];

function foldIntoRange(midi: number, minMidi: number, maxMidi: number): number {
  let out = Math.round(midi);
  while (out < minMidi) out += 12;
  while (out > maxMidi) out -= 12;
  return clamp(out, minMidi, maxMidi);
}

/**
 * Detects the most probable tonic pitch class (0..11) and 7-note Major or Natural Minor scale
 * using duration-weighted pitch histogram plus final Lead/Bass cadence roots.
 */
export function detectSongKey(song: ChoirSong): {
  tonicPc: number;
  scalePcs: number[];
  isMinor: boolean;
} {
  const weights = new Float64Array(12);
  const trackCount = song.tracks.length;

  for (let tIdx = 0; tIdx < trackCount; tIdx++) {
    const tr = song.tracks[tIdx];
    const role = tr.config.role;
    const trackWeight =
      tIdx === trackCount - 1 || role === 'LEAD' || tIdx === 0 || role === 'BASS' || role === 'SUB'
        ? 1.5
        : 1.0;
    for (const n of tr.notes) {
      const pc = ((Math.round(n.midiNote) % 12) + 12) % 12;
      weights[pc] += Math.max(0.2, n.durationBeats) * trackWeight;
    }
  }

  const leadNotes = song.tracks[trackCount - 1]?.notes ?? [];
  const bassNotes = song.tracks[0]?.notes ?? [];
  const lastLeadPc =
    leadNotes.length > 0 ? ((Math.round(leadNotes[leadNotes.length - 1].midiNote) % 12) + 12) % 12 : -1;
  const lastBassPc =
    bassNotes.length > 0 ? ((Math.round(bassNotes[bassNotes.length - 1].midiNote) % 12) + 12) % 12 : -1;

  let bestScore = -Infinity;
  let bestRoot = 0;
  let bestScale = MAJOR_INTERVALS;
  let bestIsMinor = false;

  for (let root = 0; root < 12; root++) {
    for (const intervals of [MAJOR_INTERVALS, MINOR_INTERVALS]) {
      const pcs = intervals.map((iv) => (root + iv) % 12);
      const pcSet = new Set(pcs);
      let score = 0;
      for (let pc = 0; pc < 12; pc++) {
        score += pcSet.has(pc) ? weights[pc] : -weights[pc] * 1.4;
      }
      const fifth = (root + 7) % 12;
      const totalWeight = weights.reduce((a, b) => a + b, 0);
      if (lastLeadPc === root) score += totalWeight * 0.14;
      else if (lastLeadPc === fifth) score += totalWeight * 0.06;
      if (lastBassPc === root) score += totalWeight * 0.16;

      if (score > bestScore) {
        bestScore = score;
        bestRoot = root;
        bestScale = [...pcs].sort((a, b) => a - b);
        bestIsMinor = intervals === MINOR_INTERVALS;
      }
    }
  }

  return { tonicPc: bestRoot, scalePcs: bestScale, isMinor: bestIsMinor };
}

/**
 * Detects the most probable 7-note Major or Natural Minor pitch-class set for a song.
 */
export function detectSongDiatonicScale(song: ChoirSong): number[] {
  return detectSongKey(song).scalePcs;
}

/**
 * Transposes a MIDI note by `steps` diatonic degrees within `scalePcs`
 * (e.g. steps = -2 gives a diatonic third below).
 */
export function transposeDiatonicSteps(
  midiNote: number,
  steps: number,
  scalePcs: number[],
): number {
  if (scalePcs.length === 0 || steps === 0) return Math.round(midiNote);
  const rounded = Math.round(midiNote);
  const pc = ((rounded % 12) + 12) % 12;
  const baseOctave = Math.floor(rounded / 12) * 12;

  // Locate nearest scale pitch class
  let bestIdx = 0;
  let bestDist = Infinity;
  let bestSignedOffset = 0;
  for (let i = 0; i < scalePcs.length; i++) {
    for (const octOffset of [-12, 0, 12]) {
      const candidateOffset = scalePcs[i] + octOffset - pc;
      const dist = Math.abs(candidateOffset);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
        bestSignedOffset = candidateOffset;
      }
    }
  }

  const snappedMidi = rounded + bestSignedOffset;
  const len = scalePcs.length;
  const targetLinear = bestIdx + steps;
  const octaveShift = Math.floor(targetLinear / len);
  const targetIdx = ((targetLinear % len) + len) % len;

  const snappedOctave = Math.floor(snappedMidi / 12) * 12;
  const result = snappedOctave + octaveShift * 12 + scalePcs[targetIdx];
  void baseOctave;
  return result;
}

function buildVoiceNote(template: NoteEvent, midiNote: number): NoteEvent {
  return {
    startBeat: template.startBeat,
    durationBeats: template.durationBeats,
    midiNote,
    ...(template.melisma !== undefined ? { melisma: template.melisma } : {}),
    ...(template.velocity !== undefined ? { velocity: template.velocity } : {}),
  };
}

function buildDroneNotes(
  startBeat: number,
  endBeat: number,
  midiNote: number,
): NoteEvent[] {
  const chunkBeats = 16;
  const notes: NoteEvent[] = [];
  let cursor = startBeat;
  while (cursor < endBeat - 0.05) {
    const dur = Math.min(chunkBeats, endBeat - cursor);
    notes.push({
      startBeat: cursor,
      durationBeats: Math.max(0.25, dur),
      midiNote,
      ...(notes.length > 0 ? { melisma: true } : {}),
    });
    cursor += dur;
  }
  return notes;
}

/**
 * Generates synchronized Unison, Diatonic Thirds, Open Fifths, Multi-Octave, or Drone choir voicings.
 */
export function applyHarmonyMode(song: ChoirSong, mode: HarmonyMode): ChoirSong {
  if (mode === 'original' || song.tracks.length <= 1) {
    return song;
  }

  const N = song.tracks.length;
  const leadNotes = song.tracks[N - 1].notes;
  if (leadNotes.length === 0) return song;

  const hasSubAtZero = N >= 5 && song.tracks[0].config.role === 'SUB';

  if (mode === 'key-flip') {
    const { tonicPc, isMinor } = detectSongKey(song);
    const updatedTracks = song.tracks.map((track) => ({
      ...track,
      notes: track.notes.map((note) => {
        const rounded = Math.round(note.midiNote);
        const rel = (((rounded - tonicPc) % 12) + 12) % 12;
        let shifted = rounded;
        if (!isMinor) {
          if (rel === 4 || rel === 9 || rel === 11) shifted = rounded - 1;
        } else {
          if (rel === 3 || rel === 8 || rel === 10) shifted = rounded + 1;
        }
        return buildVoiceNote(note, clamp(shifted, 31, 84));
      }),
    }));

    return {
      ...song,
      tracks: updatedTracks,
    };
  }

  if (mode === 'canon') {
    const { tonicPc } = detectSongKey(song);
    const sortedLead = [...leadNotes].sort((a, b) => a.startBeat - b.startBeat);
    const songStartBeat = sortedLead[0].startBeat;
    const lastLead = sortedLead[sortedLead.length - 1];
    const songEndBeat = lastLead.startBeat + Math.max(0.5, lastLead.durationBeats);
    const droneBassMidi = 31 + ((tonicPc - 7 + 12) % 12);
    const doubleSubBass = hasSubAtZero && song.tracks[1].config.role === 'BASS';
    const maxDelay = N >= 4 ? 4 : 2;

    const updatedTracks = song.tracks.map((track, idx) => {
      const role = track.config.role;
      if (idx === 0) {
        return {
          config: track.config,
          notes: buildDroneNotes(songStartBeat, songEndBeat + maxDelay, droneBassMidi),
          drone: true,
        };
      }
      if (doubleSubBass && idx === 1) {
        return {
          config: track.config,
          notes: buildDroneNotes(
            songStartBeat,
            songEndBeat + maxDelay,
            foldIntoRange(droneBassMidi + 7, 38, 50),
          ),
          drone: true,
        };
      }
      if (idx === N - 1) {
        return {
          ...track,
          canonDelayBeats: 0,
        };
      }
      if (idx === N - 2) {
        const delayBeats = 2;
        const notes = leadNotes.map((n) => ({
          ...buildVoiceNote(
            n,
            role === 'ALTO'
              ? clamp(Math.round(n.midiNote), 48, 76)
              : foldIntoRange(n.midiNote - 12, 46, 67),
          ),
          startBeat: n.startBeat + delayBeats,
        }));
        return {
          config: track.config,
          notes,
          canonDelayBeats: delayBeats,
        };
      }
      const delayBeats = 4;
      const notes = leadNotes.map((n) => ({
        ...buildVoiceNote(n, foldIntoRange(n.midiNote - 12, 42, 62)),
        startBeat: n.startBeat + delayBeats,
      }));
      return {
        config: track.config,
        notes,
        canonDelayBeats: delayBeats,
      };
    });

    return {
      ...song,
      tracks: updatedTracks,
    };
  }

  if (mode === 'drone') {
    const { tonicPc } = detectSongKey(song);
    const sortedLead = [...leadNotes].sort((a, b) => a.startBeat - b.startBeat);
    const songStartBeat = sortedLead[0].startBeat;
    const lastLead = sortedLead[sortedLead.length - 1];
    const songEndBeat = lastLead.startBeat + Math.max(0.5, lastLead.durationBeats);
    const droneBassMidi = 31 + ((tonicPc - 7 + 12) % 12);
    const doubleSubBass = hasSubAtZero && song.tracks[1].config.role === 'BASS';

    const updatedTracks = song.tracks.map((track, idx) => {
      if (idx === 0) {
        return {
          config: track.config,
          notes: buildDroneNotes(songStartBeat, songEndBeat, droneBassMidi),
          drone: true,
        };
      }
      if (doubleSubBass && idx === 1) {
        return {
          config: track.config,
          notes: buildDroneNotes(
            songStartBeat,
            songEndBeat,
            foldIntoRange(droneBassMidi + 7, 38, 50),
          ),
          drone: true,
        };
      }
      return track;
    });

    return {
      ...song,
      tracks: updatedTracks,
    };
  }

  const scalePcs = mode === 'thirds' ? detectSongDiatonicScale(song) : MAJOR_INTERVALS;

  const updatedTracks = song.tracks.map((track, idx) => {
    const role = track.config.role;
    const isLead = idx === N - 1;

    const notes: NoteEvent[] = leadNotes.map((leadNote) => {
      const m = leadNote.midiNote;

      if (mode === 'unison') {
        return buildVoiceNote(leadNote, clamp(Math.round(m), 31, 78));
      }

      if (isLead) {
        return buildVoiceNote(leadNote, m);
      }

      if (mode === 'thirds') {
        const thirdBelow = transposeDiatonicSteps(m, -2, scalePcs);
        if (idx === N - 2) {
          // Tenor / Alto sings diatonic 3rd below Lead
          return buildVoiceNote(leadNote, clamp(thirdBelow, 40, 74));
        }
        if (idx === 0 || role === 'SUB') {
          return buildVoiceNote(leadNote, foldIntoRange(m - 24, 31, 46));
        }
        if (hasSubAtZero && role === 'BASS') {
          return buildVoiceNote(leadNote, foldIntoRange(m - 12, 38, 52));
        }
        if (N >= 5 && idx === N - 3) {
          return buildVoiceNote(leadNote, foldIntoRange(m - 12, 44, 62));
        }
        // Lower-octave 3rd for 4-voice Baritone
        return buildVoiceNote(leadNote, foldIntoRange(thirdBelow - 12, 42, 58));
      }

      if (mode === 'fifths') {
        if (idx === N - 2) {
          // Tenor sings m - 5 (perfect 5th above lower-octave melody root)
          return buildVoiceNote(leadNote, clamp(Math.round(m - 5), 40, 72));
        }
        if (idx === 0 || role === 'SUB') {
          return buildVoiceNote(leadNote, foldIntoRange(m - 24, 31, 46));
        }
        if (N >= 5 && idx === 1 && hasSubAtZero) {
          return buildVoiceNote(leadNote, foldIntoRange(m - 17, 36, 52));
        }
        if (idx === N - 3 || role === 'BARI') {
          return buildVoiceNote(leadNote, foldIntoRange(m - 12, 42, 60));
        }
        return buildVoiceNote(leadNote, foldIntoRange(m - 17, 38, 56));
      }

      // mode === 'octaves'
      if (idx === 0 || role === 'SUB') {
        return buildVoiceNote(leadNote, foldIntoRange(m - 24, 31, 46));
      }
      if (N >= 5 && idx === N - 2 && role === 'ALTO') {
        return buildVoiceNote(leadNote, m);
      }
      return buildVoiceNote(leadNote, foldIntoRange(m - 12, 42, 64));
    });

    return {
      config: track.config,
      notes,
    };
  });

  return {
    ...song,
    tracks: updatedTracks,
  };
}
