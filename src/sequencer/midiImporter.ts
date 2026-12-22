import { Midi } from '@tonejs/midi';
import { ChoirSong, NoteEvent, VoiceTrackDefinition } from './ChoirScheduler';
import { InstrumentType, VoiceConfig } from '../dsp/types';

export function mapGmProgramToInstrument(
  program: number,
  trackName: string,
  forceVocal = false,
): InstrumentType {
  if (forceVocal || VOCAL_TRACK_NAME_RE.test(trackName)) return 'vocal';
  if (program >= 52 && program <= 54) return 'vocal';
  if (program >= 0 && program <= 7) return 'piano';
  if (program >= 8 && program <= 15) return 'bells';
  if (program >= 16 && program <= 20) return 'organ';
  if (program >= 21 && program <= 23) return 'accordion';
  if ((program >= 24 && program <= 31) || program === 46 || (program >= 104 && program <= 107)) {
    return 'plucked';
  }
  if (program >= 32 && program <= 51) return 'strings';
  if (program >= 56 && program <= 63) return 'brass';
  if (program >= 64 && program <= 79) return 'flute';
  if (program >= 80 && program <= 103) return 'synth';
  return 'piano';
}

interface VoicePreset {
  name: string;
  role: string;
  tractLengthScale: number;
  pan: number;
  color: string;
  baseTenseness: number;
}

const VOICE_PRESETS: VoicePreset[] = [
  { name: 'Bass', role: 'BASS', tractLengthScale: 1.26, pan: -0.7, color: '#00f0ff', baseTenseness: 0.72 },
  { name: 'Baritone', role: 'BARI', tractLengthScale: 1.05, pan: -0.35, color: '#38bdf8', baseTenseness: 0.64 },
  { name: 'Tenor', role: 'TENOR', tractLengthScale: 0.97, pan: 0.0, color: '#00e5a0', baseTenseness: 0.62 },
  { name: 'Alto', role: 'ALTO', tractLengthScale: 0.91, pan: 0.35, color: '#ffb020', baseTenseness: 0.62 },
  { name: 'Lead', role: 'LEAD', tractLengthScale: 0.86, pan: 0.7, color: '#ff2e93', baseTenseness: 0.66 },
  { name: 'Descant', role: 'DESC', tractLengthScale: 0.82, pan: 0.82, color: '#f472b6', baseTenseness: 0.68 },
];

const VOCAL_TRACK_NAME_RE = /vocal|voice|melody|lead|sing|choir|soprano|tenor/i;
const LRC_METADATA_LINE_RE = /^\[(ti|ar|al|by|offset|re|ve|length|au):.*\]$/i;
const LRC_TIMESTAMP_RE = /\[(?:\d{1,3}:)?\d{1,2}:\d{2}(?:[.:]\d{1,3})?\]|\[\d{1,3}:\d{2}(?:[.:]\d{1,3})?\]|<\d{1,3}:\d{2}(?:[.:]\d{1,3})?>/g;

function presetToConfig(preset: VoicePreset, idx: number, total: number): VoiceConfig {
  const pan = total > 1 ? -0.72 + (idx / (total - 1)) * 1.44 : 0;
  return {
    id: `midi-voice-${idx}`,
    name: preset.name,
    role: preset.role,
    tractLengthScale: preset.tractLengthScale,
    pan,
    color: preset.color,
    baseTenseness: preset.baseTenseness,
    gain: idx === total - 1 ? 1.05 : 0.96,
    muted: false,
    solo: false,
  };
}

interface ParsedRawNote {
  startBeat: number;
  durationBeats: number;
  midiNote: number;
  rawMidi: number;
  velocity: number;
}

interface ParsedMidiTrack {
  name: string;
  gmProgram: number;
  notes: NoteEvent[];
  rawNotes: ParsedRawNote[];
  avgPitch: number;
  rawAvgPitch: number;
  polyCount: number;
}

function countPolyphonicOverlaps(notes: ParsedRawNote[]): number {
  const sorted = [...notes].sort((a, b) => a.startBeat - b.startBeat || a.rawMidi - b.rawMidi);
  let polyCount = 0;
  let activeEndBeat = -Infinity;
  for (const n of sorted) {
    if (n.startBeat < activeEndBeat - 0.08) {
      polyCount++;
    }
    activeEndBeat = Math.max(activeEndBeat, n.startBeat + n.durationBeats);
  }
  return polyCount;
}

function sanitizeLeadNotes(rawNotes: ParsedRawNote[]): NoteEvent[] {
  const baseNotes: NoteEvent[] = rawNotes.map((n) => ({
    startBeat: n.startBeat,
    durationBeats: n.durationBeats,
    midiNote: n.rawMidi,
    velocity: n.velocity,
  }));
  const mono = sanitizeMonophonic(baseNotes);
  if (mono.length === 0) return mono;

  // Drop tiny grace/double-trigger glitches (< 0.16 beat) immediately before a same-pitch note
  const cleaned: NoteEvent[] = [];
  for (let i = 0; i < mono.length; i++) {
    const cur = mono[i];
    const next = i + 1 < mono.length ? mono[i + 1] : null;
    if (
      next &&
      cur.durationBeats < 0.16 &&
      next.midiNote === cur.midiNote &&
      next.startBeat - cur.startBeat < 0.25
    ) {
      continue;
    }
    cleaned.push({ ...cur });
  }

  let avg = cleaned.reduce((sum, n) => sum + n.midiNote, 0) / cleaned.length;
  let shift = 0;
  while (avg + shift > 72) shift -= 12;
  while (avg + shift < 55) shift += 12;

  return cleaned.map((n) => {
    let midi = n.midiNote + shift;
    while (midi > 76) midi -= 12;
    while (midi < 52) midi += 12;
    return { ...n, midiNote: midi };
  });
}

function harmonizeMelodyFromBandTracks(
  melodyTrack: ParsedMidiTrack,
  accompanimentTracks: ParsedMidiTrack[],
): NoteEvent[][] {
  const leadNotes = sanitizeLeadNotes(melodyTrack.rawNotes);
  if (leadNotes.length === 0) return [leadNotes];

  const bassTracks = accompanimentTracks.filter((t) => t.rawAvgPitch < 50);
  const chordSources = accompanimentTracks;

  const bassVoice: NoteEvent[] = [];
  const baritoneVoice: NoteEvent[] = [];
  const tenorVoice: NoteEvent[] = [];
  const leadVoice: NoteEvent[] = [];

  for (const lead of leadNotes) {
    const t0 = lead.startBeat;
    const leadMidi = lead.midiNote;
    const leadPc = ((leadMidi % 12) + 12) % 12;

    // 1. Extract bass root pitch class in [t0 - 0.1, t0 + 0.6], fallback [-1.5, +0.5]
    let bassPc: number | null = null;
    let bestBassScore = -Infinity;
    const searchBassWindow = (winStart: number, winEnd: number) => {
      const pool = bassTracks.length > 0 ? bassTracks : accompanimentTracks;
      for (const tr of pool) {
        const isBassTrack = tr.rawAvgPitch < 50;
        for (const n of tr.rawNotes) {
          const noteEnd = n.startBeat + n.durationBeats;
          if (noteEnd < winStart || n.startBeat > winEnd) continue;
          const dist = Math.abs(n.startBeat - t0);
          const soundingAtT0 = n.startBeat <= t0 + 0.12 && noteEnd >= t0 - 0.05 ? 2.0 : 0;
          const pitchBias = isBassTrack ? 4.0 : n.rawMidi < 50 ? 2.0 : -2.0;
          const score = pitchBias + soundingAtT0 + Math.min(n.durationBeats, 2.0) - dist * 1.5;
          if (score > bestBassScore) {
            bestBassScore = score;
            bassPc = ((n.rawMidi % 12) + 12) % 12;
          }
        }
      }
    };
    searchBassWindow(t0 - 0.1, t0 + 0.6);
    if (bassPc === null) {
      searchBassWindow(t0 - 1.5, t0 + 0.5);
    }

    // Fold bass pitch class into deep choir bass range 31..43 (G1..G2, 49..98 Hz), at least 9 semitones below Lead
    let bassMidi: number;
    if (bassPc !== null) {
      bassMidi = 31 + ((bassPc - 7 + 12) % 12);
    } else {
      bassMidi = leadMidi - 24;
      while (bassMidi < 31) bassMidi += 12;
      while (bassMidi > 43) bassMidi -= 12;
    }
    while (bassMidi > leadMidi - 9 && bassMidi - 12 >= 28) {
      bassMidi -= 12;
    }
    bassMidi = Math.max(28, Math.min(bassMidi, leadMidi - 7));
    const resolvedBassPc = ((bassMidi % 12) + 12) % 12;

    // 2. Build weighted pitch-class histogram from accompaniment tracks
    const pcWeights = new Float64Array(12);
    const accumulateChordWindow = (winStart: number, winEnd: number) => {
      for (const tr of chordSources) {
        const trackWeight = tr.polyCount >= 6 ? 1.5 : tr.rawAvgPitch >= 48 ? 1.1 : 0.7;
        for (const n of tr.rawNotes) {
          const noteEnd = n.startBeat + n.durationBeats;
          if (noteEnd < winStart || n.startBeat > winEnd) continue;
          const overlapStart = Math.max(n.startBeat, t0 - 0.05);
          const overlapEnd = Math.min(noteEnd, t0 + Math.max(lead.durationBeats, 0.5));
          const overlap = Math.max(0.1, overlapEnd - overlapStart);
          const distPenalty = 1 / (1 + Math.abs(n.startBeat - t0));
          const pc = ((n.rawMidi % 12) + 12) % 12;
          pcWeights[pc] += trackWeight * Math.min(overlap, 2.0) * distPenalty;
        }
      }
    };
    accumulateChordWindow(t0 - 0.1, t0 + 0.6);
    if (pcWeights.every((w) => w === 0)) {
      accumulateChordWindow(t0 - 1.5, t0 + 0.5);
    }
    pcWeights[resolvedBassPc] += 0.4;

    // 3. Pick Tenor (close harmony 3..7 semitones below Lead, non-crossing)
    const tenorMin = Math.max(bassMidi + 4, leadMidi - 7);
    const tenorMax = leadMidi - 2;
    let tenorMidi = Math.max(bassMidi, leadMidi - 4);
    if (tenorMin <= tenorMax) {
      let bestTenorScore = -Infinity;
      for (let m = tenorMin; m <= tenorMax; m++) {
        const pc = ((m % 12) + 12) % 12;
        const gap = leadMidi - m;
        const intervalDist = Math.abs(pc - leadPc);
        const semitoneMin = Math.min(intervalDist, 12 - intervalDist);
        let score = pcWeights[pc] * 2.0;
        if (semitoneMin <= 1) score -= 4.0; // avoid unison / minor-2nd rub against Lead
        else if (gap === 3 || gap === 4 || gap === 5) score += 1.2;
        if (pc !== leadPc && pc !== resolvedBassPc) score += 0.6;
        if (score > bestTenorScore) {
          bestTenorScore = score;
          tenorMidi = m;
        }
      }
    }
    tenorMidi = Math.max(bassMidi, Math.min(tenorMidi, leadMidi));
    const tenorPc = ((tenorMidi % 12) + 12) % 12;

    // 4. Pick Baritone (between Bass and Tenor, strictly non-crossing)
    const bariMin = Math.max(bassMidi + 2, 43);
    const bariMax = Math.max(bariMin, tenorMidi - 2);
    let bariMidi = Math.round((bassMidi + tenorMidi) / 2);
    if (bariMin <= tenorMidi - 1) {
      let bestBariScore = -Infinity;
      for (let m = Math.min(bariMin, tenorMidi - 1); m <= Math.min(bariMax, tenorMidi - 1); m++) {
        const pc = ((m % 12) + 12) % 12;
        const distTenor = Math.min(Math.abs(pc - tenorPc), 12 - Math.abs(pc - tenorPc));
        const distLead = Math.min(Math.abs(pc - leadPc), 12 - Math.abs(pc - leadPc));
        let score = pcWeights[pc] * 2.0;
        if (distTenor <= 1) score -= 3.5;
        if (distLead === 1) score -= 2.5;
        if (pc !== tenorPc && pc !== leadPc) score += 0.7;
        if (pc === resolvedBassPc && m - bassMidi === 12) score += 0.3;
        if (score > bestBariScore) {
          bestBariScore = score;
          bariMidi = m;
        }
      }
    }
    bariMidi = Math.max(bassMidi, Math.min(bariMidi, tenorMidi));

    const span: Pick<NoteEvent, 'startBeat' | 'durationBeats' | 'velocity'> = {
      startBeat: lead.startBeat,
      durationBeats: lead.durationBeats,
      ...(lead.velocity !== undefined ? { velocity: lead.velocity } : {}),
    };
    bassVoice.push({ ...span, midiNote: bassMidi });
    baritoneVoice.push({ ...span, midiNote: bariMidi });
    tenorVoice.push({ ...span, midiNote: tenorMidi });
    leadVoice.push({ ...span, midiNote: leadMidi });
  }

  return [bassVoice, baritoneVoice, tenorVoice, leadVoice];
}

function foldMidiPitchToChoirRange(midi: number): number {
  let folded = Math.round(midi);
  while (folded < 33) folded += 12;
  while (folded > 76) folded -= 12;
  return folded;
}

/**
 * Clean plain `.txt` or timestamped `.lrc` lyrics for the VocalWire lyrics editor.
 */
export function parseImportedLyricsText(
  rawText: string,
  options?: { preserveTimestamps?: boolean },
): string {
  const preserveTimestamps = options?.preserveTimestamps ?? false;
  const lines = rawText.replace(/\r\n?/g, '\n').split('\n');
  const cleanedLines: string[] = [];
  let prevBlank = false;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (LRC_METADATA_LINE_RE.test(trimmed)) {
      continue;
    }
    const stripped = (preserveTimestamps ? trimmed : trimmed.replace(LRC_TIMESTAMP_RE, ''))
      .replace(/[ \t]+/g, ' ')
      .trim();
    if (!stripped) {
      if (cleanedLines.length > 0 && !prevBlank) {
        cleanedLines.push('');
        prevBlank = true;
      }
      continue;
    }
    cleanedLines.push(stripped);
    prevBlank = false;
  }

  return cleanedLines.join('\n').trim();
}

/**
 * Extract embedded Standard MIDI / KAR lyrics from header meta events.
 */
export function extractMidiLyrics(midi: Midi): string | null {
  const meta = midi.header.meta ?? [];
  const lyricEvents = meta
    .filter((m) => m.type === 'lyrics' && m.text.trim().length > 0)
    .sort((a, b) => a.ticks - b.ticks);

  let chosen = lyricEvents;
  if (chosen.length < 4) {
    const textEvents = meta
      .filter((m) => m.type === 'text' && !m.text.trim().startsWith('@') && m.text.trim().length > 0)
      .sort((a, b) => a.ticks - b.ticks);
    if (textEvents.length >= 8) {
      chosen = textEvents;
    }
  }

  if (chosen.length === 0) {
    return null;
  }

  const rawJoined = chosen
    .map((ev) => ev.text.replace(/\r\n?/g, '\n').replace(/^[/\\]+/, '\n'))
    .join('');

  const cleaned = rawJoined
    .split('\n')
    .map((line) =>
      line
        .replace(/[ \t]+/g, ' ')
        .replace(/([a-zA-Z0-9])-\s+/g, '$1 ')
        .replace(/-+$/g, '')
        .trim(),
    )
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return cleaned.length > 0 ? cleaned : null;
}

/**
 * Split a polyphonic note list into up to 4 monophonic SATB lines ordered by pitch.
 */
function splitPolyphonicNotes(notes: NoteEvent[], targetVoices = 4): NoteEvent[][] {
  const sorted = [...notes].sort((a, b) => a.startBeat - b.startBeat || a.midiNote - b.midiNote);
  const buckets: NoteEvent[][] = Array.from({ length: targetVoices }, () => []);
  const bucketEndBeats = new Array<number>(targetVoices).fill(-1);

  // Group near-simultaneous notes (within 0.08 beats) as chords
  let i = 0;
  while (i < sorted.length) {
    const chordStart = sorted[i].startBeat;
    const chord: NoteEvent[] = [];
    while (i < sorted.length && Math.abs(sorted[i].startBeat - chordStart) <= 0.08) {
      chord.push(sorted[i]);
      i++;
    }
    chord.sort((a, b) => a.midiNote - b.midiNote);

    if (chord.length === 1) {
      // Single melody line -> place in Lead (top voice) if high, else match pitch register
      const note = chord[0];
      const idx = note.midiNote >= 60 ? targetVoices - 1 : note.midiNote >= 52 ? Math.min(targetVoices - 2, 2) : 0;
      if (note.startBeat >= bucketEndBeats[idx] - 0.02) {
        buckets[idx].push({ ...note });
        bucketEndBeats[idx] = note.startBeat + note.durationBeats;
      }
    } else {
      for (let c = 0; c < Math.min(chord.length, targetVoices); c++) {
        const vIdx = chord.length >= targetVoices ? c : Math.round((c / Math.max(chord.length - 1, 1)) * (targetVoices - 1));
        const note = chord[c];
        if (note.startBeat >= bucketEndBeats[vIdx] - 0.02) {
          buckets[vIdx].push({ ...note });
          bucketEndBeats[vIdx] = note.startBeat + note.durationBeats;
        }
      }
    }
  }

  return buckets.filter((b) => b.length > 0);
}

/**
 * Make a single track monophonic (preventing overlapping notes within one voice).
 */
function sanitizeMonophonic(notes: NoteEvent[]): NoteEvent[] {
  const sorted = [...notes].sort((a, b) => a.startBeat - b.startBeat || b.midiNote - a.midiNote);
  const out: NoteEvent[] = [];
  for (const n of sorted) {
    if (out.length === 0) {
      out.push({ ...n });
      continue;
    }
    const prev = out[out.length - 1];
    if (Math.abs(n.startBeat - prev.startBeat) < 0.04) {
      continue; // Keep top note if simultaneous on same track
    }
    if (n.startBeat < prev.startBeat + prev.durationBeats) {
      prev.durationBeats = Math.max(0.08, n.startBeat - prev.startBeat);
    }
    out.push({ ...n });
  }
  return out;
}

function selectMultiTracks(rawTracks: ParsedMidiTrack[]): ParsedMidiTrack[] {
  const vocalCandidates = rawTracks
    .map((t, idx) => ({ t, idx }))
    .filter(({ t }) => VOCAL_TRACK_NAME_RE.test(t.name));

  if (rawTracks.length <= 6) {
    if (vocalCandidates.length > 0) {
      vocalCandidates.sort(
        (a, b) => b.t.notes.length - a.t.notes.length || b.t.avgPitch - a.t.avgPitch,
      );
      const leadIdx = vocalCandidates[0].idx;
      const others = rawTracks
        .filter((_, idx) => idx !== leadIdx)
        .sort((a, b) => a.avgPitch - b.avgPitch);
      return [
        ...others.map((t) => ({ ...t, notes: sanitizeMonophonic(t.notes) })),
        { ...rawTracks[leadIdx], notes: sanitizeMonophonic(rawTracks[leadIdx].notes) },
      ];
    }
    const sorted = [...rawTracks].sort((a, b) => a.avgPitch - b.avgPitch);
    return sorted.map((t) => ({ ...t, notes: sanitizeMonophonic(t.notes) }));
  }

  // Preserve the primary vocal/melody track as the top Lead voice
  let leadIdx: number;
  if (vocalCandidates.length > 0) {
    vocalCandidates.sort((a, b) => b.t.notes.length - a.t.notes.length || b.t.avgPitch - a.t.avgPitch);
    leadIdx = vocalCandidates[0].idx;
  } else {
    leadIdx = rawTracks.reduce((bestIdx, t, idx, arr) => (t.avgPitch > arr[bestIdx].avgPitch ? idx : bestIdx), 0);
  }

  const leadTrack = rawTracks[leadIdx];
  const remaining = rawTracks
    .filter((_, idx) => idx !== leadIdx)
    .sort((a, b) => a.avgPitch - b.avgPitch);

  const picked: typeof remaining = [];
  const targetRemaining = Math.min(5, remaining.length);
  if (targetRemaining === remaining.length) {
    picked.push(...remaining);
  } else {
    const used = new Set<number>();
    for (let k = 0; k < targetRemaining; k++) {
      const idx = Math.round((k / Math.max(targetRemaining - 1, 1)) * (remaining.length - 1));
      if (!used.has(idx)) {
        used.add(idx);
        picked.push(remaining[idx]);
      }
    }
    for (let idx = 0; idx < remaining.length && picked.length < targetRemaining; idx++) {
      if (!used.has(idx)) {
        used.add(idx);
        picked.push(remaining[idx]);
      }
    }
    picked.sort((a, b) => a.avgPitch - b.avgPitch);
  }

  return [
    ...picked.map((t) => ({ ...t, notes: sanitizeMonophonic(t.notes) })),
    { ...leadTrack, notes: sanitizeMonophonic(leadTrack.notes) },
  ];
}

export function importMidiToChoirSong(
  arrayBuffer: ArrayBuffer,
  fileName: string,
  fallbackLyrics: string,
): ChoirSong {
  const midi = new Midi(arrayBuffer);
  const ppq = midi.header.ppq || 480;
  const bpm = midi.header.tempos.length > 0 ? Math.round(midi.header.tempos[0].bpm) : 96;

  // Filter non-empty, non-percussion tracks and capture both raw and choir-folded pitches
  const rawTracks: ParsedMidiTrack[] = midi.tracks
    .filter((t) => t.notes.length > 0 && t.channel !== 9)
    .map((t) => {
      const rawNotes: ParsedRawNote[] = t.notes.map((n) => ({
        startBeat: Math.max(0, n.ticks / ppq),
        durationBeats: Math.max(0.12, n.durationTicks / ppq),
        midiNote: foldMidiPitchToChoirRange(n.midi),
        rawMidi: n.midi,
        velocity: Math.min(1.0, Math.max(0.15, n.velocity ?? 0.8)),
      }));
      const notes: NoteEvent[] = rawNotes.map(({ startBeat, durationBeats, midiNote, velocity }) => ({
        startBeat,
        durationBeats,
        midiNote,
        velocity,
      }));
      const avgPitch = notes.reduce((acc, n) => acc + n.midiNote, 0) / notes.length;
      const rawAvgPitch = rawNotes.reduce((acc, n) => acc + n.rawMidi, 0) / rawNotes.length;
      const polyCount = countPolyphonicOverlaps(rawNotes);
      return {
        name: t.name || 'Voice',
        gmProgram: typeof t.instrument?.number === 'number' ? t.instrument.number : 0,
        notes,
        rawNotes,
        avgPitch,
        rawAvgPitch,
        polyCount,
      };
    });

  if (rawTracks.length === 0) {
    throw new Error('MIDI file contains no pitched vocal or melodic tracks.');
  }

  // Detect multi-track band arrangement (monophonic Lead vocal/melody + poly/bass accompaniment)
  let isBandHarmonized = false;
  let voiceNoteLists: NoteEvent[][];
  let trackInstruments: InstrumentType[] = [];
  if (rawTracks.length === 1) {
    // Check if single track is polyphonic
    const split = splitPolyphonicNotes(rawTracks[0].notes, 4);
    voiceNoteLists = split.length >= 2 ? split : [sanitizeMonophonic(rawTracks[0].notes)];
    const mapped = mapGmProgramToInstrument(rawTracks[0].gmProgram, rawTracks[0].name);
    trackInstruments = voiceNoteLists.map(() => mapped);
  } else {
    const vocalLeadCandidates = rawTracks
      .map((t, idx) => ({ t, idx }))
      .filter(
        ({ t }) =>
          VOCAL_TRACK_NAME_RE.test(t.name) &&
          t.notes.length >= 8 &&
          t.polyCount / t.notes.length < 0.15,
      );
    if (vocalLeadCandidates.length > 0) {
      vocalLeadCandidates.sort(
        (a, b) =>
          b.t.notes.length - a.t.notes.length ||
          a.t.polyCount / a.t.notes.length - b.t.polyCount / b.t.notes.length ||
          b.t.avgPitch - a.t.avgPitch,
      );
      const melodyIdx = vocalLeadCandidates[0].idx;
      const accompaniment = rawTracks.filter((_, idx) => idx !== melodyIdx);
      const hasBandAccompaniment = accompaniment.some(
        (t) => t.polyCount >= 6 || (t.notes.length >= 8 && t.rawAvgPitch < 48),
      );
      if (hasBandAccompaniment) {
        isBandHarmonized = true;
        voiceNoteLists = harmonizeMelodyFromBandTracks(rawTracks[melodyIdx], accompaniment);
        const bassCandidate = accompaniment.find((t) => t.rawAvgPitch < 50);
        const chordCandidate = accompaniment.find((t) => t.polyCount >= 6) ?? accompaniment[0];
        const bassInst = bassCandidate
          ? mapGmProgramToInstrument(bassCandidate.gmProgram, bassCandidate.name)
          : 'strings';
        const chordInst = chordCandidate
          ? mapGmProgramToInstrument(chordCandidate.gmProgram, chordCandidate.name)
          : 'piano';
        trackInstruments = voiceNoteLists.map((_, idx) =>
          idx === voiceNoteLists.length - 1
            ? 'vocal'
            : idx === 0
              ? bassInst === 'vocal'
                ? 'strings'
                : bassInst
              : chordInst === 'vocal'
                ? 'piano'
                : chordInst,
        );
      } else {
        const selected = selectMultiTracks(rawTracks);
        voiceNoteLists = selected.map((t) => t.notes);
        trackInstruments = selected.map((t) => mapGmProgramToInstrument(t.gmProgram, t.name));
      }
    } else {
      const selected = selectMultiTracks(rawTracks);
      voiceNoteLists = selected.map((t) => t.notes);
      trackInstruments = selected.map((t) => mapGmProgramToInstrument(t.gmProgram, t.name));
    }
  }

  // Shift out excessive leading silence (> 4 beats) while preserving inter-track alignment
  let earliestBeat = Infinity;
  for (const list of voiceNoteLists) {
    if (list.length > 0 && list[0].startBeat < earliestBeat) {
      earliestBeat = list[0].startBeat;
    }
  }
  if (Number.isFinite(earliestBeat) && earliestBeat > 4.0) {
    voiceNoteLists = voiceNoteLists.map((list) =>
      list.map((n) => ({ ...n, startBeat: Math.max(0, n.startBeat - earliestBeat) })),
    );
  }

  const count = voiceNoteLists.length;
  const tracks: VoiceTrackDefinition[] = voiceNoteLists.map((notes, idx) => {
    const presetIdx =
      count === 1
        ? 4
        : count <= 4
          ? [0, 1, 2, 4][idx] ?? idx
          : Math.min(idx, VOICE_PRESETS.length - 1);
    const preset = VOICE_PRESETS[presetIdx];
    const config = {
      ...presetToConfig(preset, idx, count),
      instrument: trackInstruments[idx] ?? 'vocal',
    };
    if (isBandHarmonized && count === 4) {
      const bandParams = [
        { pan: -0.78, gain: 1.08, tractLengthScale: 1.26 },
        { pan: -0.32, gain: 0.90, tractLengthScale: preset.tractLengthScale },
        { pan: 0.46, gain: 0.88, tractLengthScale: preset.tractLengthScale },
        { pan: 0.12, gain: 1.24, tractLengthScale: 0.94 },
      ][idx];
      return {
        config: { ...config, ...bandParams },
        notes,
      };
    }
    return { config, notes };
  });

  const cleanTitle =
    fileName.replace(/\.(mid|midi|kar)$/i, '').replace(/[_-]+/g, ' ').trim() || 'Imported Choir MIDI';
  const extractedLyrics = extractMidiLyrics(midi);

  return {
    id: `midi-${Date.now()}`,
    title: cleanTitle,
    subtitle: isBandHarmonized
      ? `${count}-Voice Harmonized Choir · ${bpm} BPM`
      : `${count}-Voice Imported MIDI · ${bpm} BPM`,
    bpm,
    reverbMix: 0.36,
    lyrics: extractedLyrics ?? fallbackLyrics,
    tracks,
  };
}
