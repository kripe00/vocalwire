import { Midi } from '@tonejs/midi';
import { ChoirSong, NoteEvent, VoiceTrackDefinition } from './ChoirScheduler';
import { VoiceConfig } from '../dsp/types';

interface VoicePreset {
  name: string;
  role: string;
  tractLengthScale: number;
  pan: number;
  color: string;
  baseTenseness: number;
}

const VOICE_PRESETS: VoicePreset[] = [
  { name: 'Bass', role: 'BASS', tractLengthScale: 1.15, pan: -0.7, color: '#00f0ff', baseTenseness: 0.68 },
  { name: 'Baritone', role: 'BARI', tractLengthScale: 1.05, pan: -0.35, color: '#38bdf8', baseTenseness: 0.64 },
  { name: 'Tenor', role: 'TENOR', tractLengthScale: 0.97, pan: 0.0, color: '#00e5a0', baseTenseness: 0.62 },
  { name: 'Alto', role: 'ALTO', tractLengthScale: 0.91, pan: 0.35, color: '#ffb020', baseTenseness: 0.62 },
  { name: 'Lead', role: 'LEAD', tractLengthScale: 0.86, pan: 0.7, color: '#ff2e93', baseTenseness: 0.66 },
  { name: 'Descant', role: 'DESC', tractLengthScale: 0.82, pan: 0.82, color: '#f472b6', baseTenseness: 0.68 },
];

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

export function importMidiToChoirSong(
  arrayBuffer: ArrayBuffer,
  fileName: string,
  fallbackLyrics: string,
): ChoirSong {
  const midi = new Midi(arrayBuffer);
  const ppq = midi.header.ppq || 480;
  const bpm = midi.header.tempos.length > 0 ? Math.round(midi.header.tempos[0].bpm) : 96;

  // Filter non-empty, non-percussion tracks
  const rawTracks = midi.tracks
    .filter((t) => t.notes.length > 0 && t.channel !== 9)
    .map((t) => {
      const notes: NoteEvent[] = t.notes.map((n) => ({
        startBeat: Math.max(0, n.ticks / ppq),
        durationBeats: Math.max(0.12, n.durationTicks / ppq),
        midiNote: n.midi,
      }));
      const avgPitch = notes.reduce((acc, n) => acc + n.midiNote, 0) / notes.length;
      return { name: t.name || 'Voice', notes, avgPitch };
    });

  if (rawTracks.length === 0) {
    throw new Error('MIDI file contains no pitched vocal or melodic tracks.');
  }

  let voiceNoteLists: NoteEvent[][];
  if (rawTracks.length === 1) {
    // Check if single track is polyphonic
    const split = splitPolyphonicNotes(rawTracks[0].notes, 4);
    voiceNoteLists = split.length >= 2 ? split : [sanitizeMonophonic(rawTracks[0].notes)];
  } else {
    // Sort tracks from lowest average pitch (Bass) to highest (Lead), take up to 6
    rawTracks.sort((a, b) => a.avgPitch - b.avgPitch);
    voiceNoteLists = rawTracks.slice(0, 6).map((t) => sanitizeMonophonic(t.notes));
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
    return {
      config: presetToConfig(preset, idx, count),
      notes,
    };
  });

  const cleanTitle = fileName.replace(/\.(mid|midi)$/i, '').replace(/[_-]+/g, ' ').trim() || 'Imported Choir MIDI';

  return {
    id: `midi-${Date.now()}`,
    title: cleanTitle,
    subtitle: `${count}-Voice Imported MIDI · ${bpm} BPM`,
    bpm,
    reverbMix: 0.36,
    lyrics: fallbackLyrics,
    tracks,
  };
}
